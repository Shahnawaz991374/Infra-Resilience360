import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { ListObjectsV2Command } from '@aws-sdk/client-s3'
import { Content } from './models/Content.js'
import { isMongoConnected } from './mongoConnection.mjs'
import {
  buildPublicS3HttpUrl,
  extractS3KeyFromPublicUrl,
  getS3Client,
  getS3CmsConfig,
  isS3CmsConfigured,
  normalizeS3ObjectKey,
  resetS3ClientCache,
} from './s3CmsHelpers.mjs'

const MEDIA_COLLECTION = 'media'

/** @param {import('mongodb').Db} db */
export async function ensureMediaIndexes(db) {
  const col = db.collection(MEDIA_COLLECTION)
  await col.createIndex({ s3Key: 1 }, { unique: true, sparse: true })
  await col.createIndex({ s3KeyNormalized: 1 }, { sparse: true })
  await col.createIndex({ section: 1, folder: 1, type: 1 })
  await col.createIndex({ section: 1, id: 1 })
  await col.createIndex({ assetId: 1 })
}

export function detectMediaTypeFromFileName(fileName) {
  const lower = String(fileName ?? '').toLowerCase()
  const ext = path.extname(lower) || lower
  if (['.mp4', '.webm', '.mov', '.m4v'].some((e) => lower.endsWith(e))) return 'video'
  if (['.m4a', '.mp3', '.aac', '.wav', '.ogg', '.flac'].some((e) => lower.endsWith(e))) return 'audio'
  if (['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'].some((e) => lower.endsWith(e))) return 'image'
  if (lower.endsWith('.pdf')) return 'pdf'
  return 'document'
}

export function folderSlugFromSegment(segment) {
  return String(segment ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'default'
}

export function learnPlaybackIdFromFileName(fileName) {
  const base = path.basename(String(fileName ?? ''), path.extname(String(fileName ?? '')))
  return base
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || randomUUID().slice(0, 8)
}

/**
 * Infer section, folder slug, and human title from S3 object key.
 * Keys may be legacy mixed-case paths or normalized lowercase + hyphen paths.
 */
export function inferSectionFolderFromKey(key) {
  const k = normalizeS3ObjectKey(String(key ?? '').replace(/^\/+/, ''))
  const parts = k.split('/').filter(Boolean)
  if (parts.length === 0) return null

  const fileName = parts[parts.length - 1]
  const title = fileName

  const root = parts[0]

  if (root === 'learn') {
    const folder = parts.length > 2 ? folderSlugFromSegment(parts[1]) : ''
    return {
      section: 'learn',
      folder,
      title,
      playbackId: learnPlaybackIdFromFileName(fileName),
    }
  }

  if (
    (root === 'for-disaster-dashboard' ||
      root === 'disasterdashboard' ||
      root === 'disaster-dashboard') &&
    parts.length >= 2
  ) {
    const folder = folderSlugFromSegment(parts[1])
    return { section: 'disasterdashboard', folder, title }
  }

  if (root === 'infra-models' || root === 'inframodels') {
    const folder = parts.length > 2 ? folderSlugFromSegment(parts[1]) : 'default'
    return { section: 'inframodels', folder, title }
  }

  if (root === 'pgbc') {
    return { section: 'pgbc', folder: parts.slice(1, -1).join('/') || 'root', title }
  }

  const section = folderSlugFromSegment(parts[0]) || 'misc'
  const folder = parts.length > 2 ? parts.slice(1, -1).map(folderSlugFromSegment).join('/') : ''
  return { section, folder, title }
}

function mapTypeToManifestKind(type) {
  if (type === 'video') return 'video'
  if (type === 'image') return 'image'
  if (type === 'audio') return 'document'
  return 'document'
}

function inferS3KeyFromDoc(sectionNorm, doc) {
  const direct = normalizeS3ObjectKey(String(doc?.s3Key || '').trim())
  if (direct) return direct

  const fromUrl = extractS3KeyFromPublicUrl(doc?.url)
  if (fromUrl) return normalizeS3ObjectKey(fromUrl)

  const section = String(sectionNorm || doc?.section || '').toLowerCase()
  const folder = folderSlugFromSegment(doc?.folder || doc?.id || 'default')
  const fileBase = String(doc?.fileName || doc?.title || doc?.id || 'file').trim() || 'file'
  const ext =
    /\.(mp4|webm|mov|m4a|mp3|wav|png|jpg|jpeg|webp|gif|pdf)$/i.exec(fileBase)?.[0]?.toLowerCase() ||
    (doc?.type === 'video' ? '.mp4'
    : doc?.type === 'audio' ? '.m4a'
    : doc?.type === 'image' ? '.jpeg'
    : doc?.type === 'pdf' ? '.pdf'
    : '.bin')
  const stem = fileBase
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'file'

  if (section === 'inframodels') {
    if (doc?.type === 'image') return `resilient-infra-models/${folder}/image${ext === '.bin' ? '.jpeg' : ext}`
    if (doc?.type === 'video') return `resilient-infra-models/${folder}/video${ext === '.bin' ? '.mp4' : ext}`
    if (doc?.type === 'pdf') return `resilient-infra-models/${folder}/model.pdf`
  }
  if (section === 'disasterdashboard') {
    if (doc?.type === 'video') return `disaster-dashboard/${folder}/video.mp4`
    if (doc?.type === 'audio') return `disaster-dashboard/${folder}/audio.m4a`
    if (doc?.type === 'image') return `disaster-dashboard/${folder}/image${ext === '.bin' ? '.jpeg' : ext}`
  }
  if (section === 'learn') return `learn-and-train/${stem}${ext === '.bin' ? '.mp4' : ext}`
  if (section === 'homepage') {
    if (doc?.type === 'video') return 'homepage/background-video.mp4'
    if (doc?.type === 'image') return 'homepage/background-image.png'
  }
  if (section === 'pgbc') return `PGBC/${stem}${ext === '.bin' ? '.pdf' : ext}`
  return ''
}

function resolveDocUrlWithFallback(sectionNorm, doc) {
  const existing = String(doc?.url || '').trim()
  if (existing) return existing
  const key = inferS3KeyFromDoc(sectionNorm, doc)
  if (!key) return ''
  return buildPublicS3HttpUrl(key)
}

/**
 * Build GET /static/content/:section payload from media documents.
 */
export function buildContentPayloadFromMediaDocs(sectionNorm, docs) {
  const updatedAt = docs.reduce((max, d) => {
    const t = d.updatedAt ? new Date(d.updatedAt).toISOString() : ''
    return t > max ? t : max
  }, '')

  if (sectionNorm === 'disasterdashboard') {
    const payload = {
      section: sectionNorm,
      updatedAt: updatedAt || new Date().toISOString(),
    }
    for (const d of docs) {
      const folder = String(d.folder || 'default').toLowerCase() || 'default'
      if (!payload[folder]) payload[folder] = {}
      const slot =
        d.type === 'video'
          ? 'video'
          : d.type === 'audio'
            ? 'audio'
            : d.type === 'image'
              ? 'image'
              : d.type === 'pdf'
                ? 'pdf'
                : 'document'
      payload[folder][slot] = resolveDocUrlWithFallback(sectionNorm, d)
    }
    return payload
  }

  const videos = []
  const images = []
  const documents = []

  for (const d of docs) {
    const item = {
      id: String(d.id || d.playbackId || d.assetId),
      assetId: d.assetId,
      url: resolveDocUrlWithFallback(sectionNorm, d),
      kind: mapTypeToManifestKind(d.type),
      title: d.title || d.fileName || '',
      fileName: d.fileName || '',
    }
    if (d.type === 'video') {
      videos.push(item)
    } else if (d.type === 'audio') {
      documents.push(item)
    } else if (d.type === 'image') {
      images.push(item)
    } else {
      documents.push(item)
    }
  }

  return {
    section: sectionNorm,
    updatedAt: updatedAt || new Date().toISOString(),
    videos,
    images,
    documents,
  }
}

/**
 * Legacy manifest rows → media docs (migration helper).
 */
export function legacyManifestItemsToMediaDocs(sectionNorm, manifest) {
  const out = []
  const ts = new Date()
  for (const bucket of ['videos', 'images', 'documents']) {
    const list = manifest[bucket] || []
    for (const entry of list) {
      const url = String(entry?.url || '')
      const type =
        bucket === 'videos' ? 'video' : bucket === 'images' ? 'image' : entry?.kind === 'pdf' ? 'pdf' : 'document'
      out.push({
        assetId: String(entry.assetId || entry.id || randomUUID()),
        section: sectionNorm,
        type,
        title: String(entry.title || entry.fileName || ''),
        url,
        folder: String(entry.folder || ''),
        s3Key: extractS3KeyFromPublicUrl(url),
        id: String(entry.id || entry.assetId),
        fileName: String(entry.fileName || ''),
        updatedAt: ts,
      })
    }
  }
  return out
}

/**
 * Match a media row by canonical key, raw listing key, normalized field, or legacy key that normalizes the same.
 */
async function findExistingMediaDoc(col, cleanKey, rawKey, inferred) {
  const direct = await col.findOne({
    $or: [{ s3Key: cleanKey }, { s3Key: rawKey }, { s3KeyNormalized: cleanKey }],
  })
  if (direct) return direct

  const q = { section: inferred.section }
  if (inferred.folder !== undefined && inferred.folder !== '') {
    q.folder = inferred.folder
  }
  const candidates = await col.find(q).limit(500).toArray()
  return candidates.find((d) => normalizeS3ObjectKey(d.s3Key) === cleanKey) ?? null
}

/**
 * Find CMS Content doc by normalized S3 key (single source of truth for sync matching).
 */
async function findExistingContentDoc(cleanKey, rawKey, inferred) {
  let doc = await Content.findOne({ s3KeyNormalized: cleanKey }).exec()
  if (doc) return doc
  doc = await Content.findOne({ s3Key: cleanKey }).exec()
  if (doc) return doc
  doc = await Content.findOne({ s3Key: rawKey }).exec()
  if (doc) return doc
  const candidates = await Content.find({ section: inferred.section }).limit(800).lean().exec()
  return candidates.find((d) => normalizeS3ObjectKey(d.s3Key) === cleanKey) ?? null
}

/**
 * Scan entire S3 bucket (optional S3_SYNC_PREFIX) and upsert mongoose Content docs.
 * Never deletes objects in S3 — only updates MongoDB to match bucket listing.
 */
export async function syncS3BucketToContent() {
  if (!isS3CmsConfigured()) {
    throw new Error('S3 is not configured.')
  }
  if (!isMongoConnected()) {
    throw new Error('MongoDB is not connected.')
  }
  resetS3ClientCache()
  console.log('[sync-s3] S3 CONFIG:', {
    bucket: process.env.S3_MEDIA_BUCKET,
    region: process.env.AWS_REGION,
  })
  const cfg = getS3CmsConfig()
  const client = getS3Client()
  const prefix = String(process.env.S3_SYNC_PREFIX ?? '').trim()
  let continuationToken
  const stats = {
    added: 0,
    updated: 0,
    skipped: 0,
    bucket: cfg.bucket,
    prefix: prefix || '(entire bucket)',
  }

  do {
    let out
    try {
      out = await client.send(
        new ListObjectsV2Command({
          Bucket: cfg.bucket,
          Prefix: prefix || undefined,
          ContinuationToken: continuationToken,
        }),
      )
    } catch (error) {
      console.error('❌ S3 SYNC ERROR FULL:', {
        message: error.message,
        name: error.name,
        code: error.code,
        region: process.env.AWS_REGION,
        bucket: process.env.S3_MEDIA_BUCKET,
      })
      throw error
    }
    const contents = out.Contents || []
    for (const obj of contents) {
      const rawKey = obj.Key
      if (!rawKey || rawKey.endsWith('/')) {
        stats.skipped += 1
        continue
      }

      let decodedRaw
      try {
        decodedRaw = decodeURIComponent(rawKey)
      } catch {
        decodedRaw = rawKey
      }
      const cleanKey = normalizeS3ObjectKey(decodedRaw)

      const inferred = inferSectionFolderFromKey(cleanKey)
      if (!inferred) {
        stats.skipped += 1
        console.log('[sync-s3] skipped (no section mapping):', cleanKey)
        continue
      }

      const fileName = path.basename(cleanKey)
      const type = detectMediaTypeFromFileName(fileName)
      const url = buildPublicS3HttpUrl(cleanKey)

      const existing = await findExistingContentDoc(cleanKey, rawKey, inferred)

      let externalKey = ''
      if (inferred.section === 'learn' && inferred.playbackId) {
        externalKey = String(inferred.playbackId)
      } else if (inferred.section === 'disasterdashboard') {
        externalKey = `${inferred.folder}-${type}`
      } else {
        externalKey = folderSlugFromSegment(fileName.replace(/\.[^.]+$/, '')) || ''
      }

      const docPayload = {
        section: inferred.section,
        type,
        title: inferred.title || fileName,
        url,
        ...(type === 'image' ? { image: url } : {}),
        ...(type === 'video' ? { video: url } : {}),
        ...(type === 'pdf' ? { pdf: url } : {}),
        ...(type === 'audio' ? { audio: url } : {}),
        folder: inferred.folder ?? 'general',
        s3Key: cleanKey,
        s3KeyNormalized: cleanKey,
        externalKey,
      }

      if (existing) {
        if (normalizeS3ObjectKey(existing.s3Key) !== cleanKey && existing.s3Key) {
          console.warn('[sync-s3] key mismatch normalized vs stored:', { listing: cleanKey, stored: existing.s3Key })
        }
        await Content.updateOne({ _id: existing._id }, { $set: docPayload })
        stats.updated += 1
      } else {
        try {
          await Content.create(docPayload)
          stats.added += 1
        } catch (err) {
          if (err?.code === 11000) {
            const again = await findExistingContentDoc(cleanKey, rawKey, inferred)
            if (again) {
              await Content.updateOne({ _id: again._id }, { $set: docPayload })
              stats.updated += 1
            } else {
              console.error('[sync-s3] duplicate key resolution failed:', cleanKey, err)
              throw err
            }
          } else {
            throw err
          }
        }
      }
    }
    continuationToken = out.IsTruncated ? out.NextContinuationToken : undefined
  } while (continuationToken)

  console.log('[sync-s3] complete (MongoDB Content only; S3 objects unchanged):', stats)
  return {
    ok: true,
    ...stats,
    message: 'Synced S3 listing into MongoDB Content collection. No objects were deleted from S3.',
  }
}

/**
 * Legacy entry: sync now targets mongoose Content (same as GET /static/content). `db` is ignored.
 */
export async function syncS3BucketToMedia(db) {
  void db
  return syncS3BucketToContent()
}

export { MEDIA_COLLECTION }

