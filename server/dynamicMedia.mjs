import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { ListObjectsV2Command } from '@aws-sdk/client-s3'
import {
  buildPublicS3MediaUrl,
  extractS3KeyFromPublicUrl,
  getS3Client,
  getS3CmsConfig,
  isS3CmsConfigured,
} from './s3CmsHelpers.mjs'

const MEDIA_COLLECTION = 'media'

/** @param {import('mongodb').Db} db */
export async function ensureMediaIndexes(db) {
  const col = db.collection(MEDIA_COLLECTION)
  await col.createIndex({ s3Key: 1 }, { unique: true, sparse: true })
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
 */
export function inferSectionFolderFromKey(key) {
  const k = String(key ?? '').replace(/^\/+/, '')
  const parts = k.split('/').filter(Boolean)
  if (parts.length === 0) return null

  const fileName = parts[parts.length - 1]
  const title = fileName

  if (parts[0] === 'learn') {
    const folder = parts.length > 2 ? folderSlugFromSegment(parts[1]) : ''
    return {
      section: 'learn',
      folder,
      title,
      playbackId: learnPlaybackIdFromFileName(fileName),
    }
  }

  if (parts[0] === 'For disaster dashboard' && parts.length >= 2) {
    const folder = folderSlugFromSegment(parts[1])
    return { section: 'disasterdashboard', folder, title }
  }

  if (parts[0] === 'infra-models' || parts[0] === 'inframodels') {
    const folder = parts.length > 2 ? folderSlugFromSegment(parts[1]) : 'default'
    return { section: 'inframodels', folder, title }
  }

  if (parts[0] === 'pgbc') {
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

/**
 * Build GET /api/content/:section payload from media documents.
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
      payload[folder][slot] = d.url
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
      url: d.url,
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
 * Scan S3 bucket and upsert media collection.
 */
export async function syncS3BucketToMedia(db) {
  if (!isS3CmsConfigured()) {
    throw new Error('S3 is not configured.')
  }
  console.log('S3 CONFIG:', {
    bucket: process.env.S3_MEDIA_BUCKET,
    region: process.env.AWS_REGION,
  })
  const cfg = getS3CmsConfig()
  const client = getS3Client()
  const prefix = String(process.env.S3_SYNC_PREFIX ?? '').trim()
  let continuationToken
  let upserted = 0
  const col = db.collection(MEDIA_COLLECTION)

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
        stack: error.stack,
        region: process.env.AWS_REGION,
        bucket: process.env.S3_MEDIA_BUCKET,
      })

      if (error.$metadata) {
        console.error('📦 AWS METADATA:', error.$metadata)
      }

      if (error.Code || error.code) {
        console.error('⚠️ AWS ERROR CODE:', error.Code || error.code)
      }

      throw error
    }
    const contents = out.Contents || []
    for (const obj of contents) {
      const key = obj.Key
      if (!key || key.endsWith('/')) continue
      const inferred = inferSectionFolderFromKey(key)
      if (!inferred) continue
      const fileName = path.basename(key)
      const type = detectMediaTypeFromFileName(fileName)
      const url = buildPublicS3MediaUrl(key)
      const assetId = randomUUID()
      const doc = {
        assetId,
        section: inferred.section,
        type,
        title: inferred.title || fileName,
        url,
        folder: inferred.folder ?? '',
        s3Key: key,
        fileName,
        updatedAt: new Date(),
      }
      if (inferred.section === 'learn' && inferred.playbackId) {
        doc.id = inferred.playbackId
      } else if (inferred.section === 'disasterdashboard') {
        doc.id = `${inferred.folder}-${type}`
      } else {
        doc.id = folderSlugFromSegment(fileName.replace(/\.[^.]+$/, '')) || assetId
      }

      await col.updateOne(
        { s3Key: key },
        {
          $set: {
            ...doc,
          },
        },
        { upsert: true },
      )
      upserted += 1
    }
    continuationToken = out.IsTruncated ? out.NextContinuationToken : undefined
  } while (continuationToken)

  return { ok: true, upserted, bucket: cfg.bucket, prefix: prefix || '(entire bucket)' }
}

export { MEDIA_COLLECTION }
