/**
 * S3 → `cms_media_library` (Mongo) — single index of CMS-visible objects.
 * Primary sync: only `resilience360/` + `resilience360-static/` (see `s3MongoAutoSync.mjs`).
 */
import { ListObjectsV2Command } from '@aws-sdk/client-s3'
import { CmsMediaLibrary } from './models/CmsMediaLibrary.js'
import { isMongoConnected } from './mongoConnection.mjs'
import { getS3Client, getS3CmsConfig, isS3CmsConfigured, normalizeS3ObjectKey, buildPublicS3MediaUrl, extractS3KeyFromPublicUrl } from './s3CmsHelpers.mjs'
import { inferMediaTypeFromFilename, syncUniversalCmsPrefixFromS3 } from './cmsMediaLibraryHelpers.mjs'
import { runStrictS3MongoAutoSync } from './s3MongoAutoSync.mjs'
import { isAllowedCmsS3Key } from './cmsS3KeyPolicy.mjs'

const VIDEO_EXT = /\.(mp4|webm|mov|m4v)$/i
const IMAGE_EXT = /\.(png|jpe?g|webp|gif|svg)$/i
const AUDIO_EXT = /\.(mp3|wav|ogg|aac|m4a)$/i

/** Readable title when Mongo `title` is empty (auto-sync only fills if missing). */
function humanTitleFromLearnSync({ fileName, matchedId, folder }) {
  const slug = String(matchedId || folder || '')
    .trim()
    .replace(/\.(mp4|webm|mov|m4v)$/i, '')
  if (slug) {
    return slug
      .split(/[-_/]+/)
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ')
  }
  const stem = String(fileName || '')
    .replace(/\.(mp4|webm|mov|m4v)$/i, '')
    .trim()
  if (stem) {
    return stem
      .split(/[-_.]+/)
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ')
  }
  return 'Training video'
}

function inferLearnRowFields(canonKey) {
  const parts = canonKey.split('/').filter(Boolean)
  const fileName = parts.length ? parts[parts.length - 1] : ''
  let folder = ''
  let matchedId = ''
  if (parts[0] === 'learn-and-train' && parts.length >= 3) {
    folder = parts[1]
    matchedId = parts[1]
  }
  if (parts[0] === 'learn' && parts.length >= 2) {
    folder = parts[1] || ''
    matchedId = parts[1] || ''
  }
  return { fileName, folder, matchedId }
}

async function listKeysByPrefix(client, bucket, prefix, testExt) {
  const keys = []
  let continuationToken
  do {
    const res = await client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: prefix,
        ContinuationToken: continuationToken,
      }),
    )
    for (const obj of res.Contents ?? []) {
      const k = obj.Key
      if (!k || k.endsWith('/')) continue
      if (testExt(k)) keys.push(k)
    }
    continuationToken = res.IsTruncated ? res.NextContinuationToken : undefined
  } while (continuationToken)
  return keys
}

/**
 * Upsert Mongo rows for videos under `learn-and-train/` and top-level `learn/` → section `learn`.
 */
export async function autoSyncLearnVideos() {
  if (!isS3CmsConfigured()) {
    console.warn('[s3-auto-sync] skipped — S3 not configured (AWS_REGION / S3_MEDIA_BUCKET)')
    return { upserted: 0, scanned: 0, skipped: true }
  }
  if (!isMongoConnected()) {
    console.warn('[s3-auto-sync] skipped — Mongo not connected')
    return { upserted: 0, scanned: 0, skipped: true }
  }

  const cfg = getS3CmsConfig()
  const bucket = String(cfg.bucket || '').trim()
  const region = String(cfg.region || '').trim()
  if (!bucket || !region) {
    console.error('[s3-auto-sync] missing bucket or region', { bucket: Boolean(bucket), region: Boolean(region) })
    return { upserted: 0, scanned: 0, error: 'config' }
  }

  let client
  try {
    client = getS3Client()
  } catch (e) {
    console.error('[s3-auto-sync] S3 client error:', e?.message || e)
    return { upserted: 0, scanned: 0, error: String(e?.message || e) }
  }

  let allKeys = []
  try {
    const prefixes = ['learn-and-train/', 'learn/']
    for (const p of prefixes) {
      const keys = await listKeysByPrefix(client, bucket, p, (k) => VIDEO_EXT.test(k))
      allKeys = allKeys.concat(keys)
    }
  } catch (e) {
    console.error('[s3-auto-sync] ListObjectsV2 failed:', e?.message || e)
    return { upserted: 0, scanned: 0, error: String(e?.message || e) }
  }

  let upserted = 0
  for (const rawKey of allKeys) {
    try {
      const s3Key = normalizeS3ObjectKey(rawKey)
      if (!s3Key) continue
      const url = buildPublicS3MediaUrl(s3Key)
      const { fileName, folder, matchedId } = inferLearnRowFields(s3Key)
      const fn = fileName || s3Key.split('/').pop() || ''
      const existing = await CmsMediaLibrary.findOne({ s3Key }).select('title').lean().exec()
      const nextTitle =
        String(existing?.title || '').trim() || humanTitleFromLearnSync({ fileName: fn, matchedId, folder })
      await CmsMediaLibrary.updateOne(
        { s3Key },
        {
          $set: {
            url,
            section: 'learn',
            type: 'video',
            source: 'auto-sync',
            contentType: 'video/mp4',
            fileName: fn,
            folder,
            matchedId,
            title: nextTitle,
            isActive: true,
          },
        },
        { upsert: true },
      ).exec()
      upserted += 1
      console.log('[s3-auto-sync] Mongo upsert (learn video):', s3Key)
    } catch (e) {
      console.error('[s3-auto-sync] row failed:', rawKey, e?.message || e)
    }
  }

  console.log('[s3-auto-sync] autoSyncLearnVideos complete', { scanned: allKeys.length, upserted })
  return { upserted, scanned: allKeys.length }
}

/**
 * `homepage/*` media → `cms_media_library` with section `homepage`.
 */
export async function autoSyncHomepageMedia() {
  if (!isS3CmsConfigured() || !isMongoConnected()) {
    console.warn('[s3-auto-sync] autoSyncHomepageMedia skipped')
    return { upserted: 0, scanned: 0, skipped: true }
  }
  const cfg = getS3CmsConfig()
  const bucket = String(cfg.bucket || '').trim()
  let client
  try {
    client = getS3Client()
  } catch {
    return { upserted: 0, scanned: 0, error: 's3-client' }
  }

  let keys = []
  try {
    keys = await listKeysByPrefix(
      client,
      bucket,
      'homepage/',
      (k) => VIDEO_EXT.test(k) || IMAGE_EXT.test(k) || /\.pdf$/i.test(k) || AUDIO_EXT.test(k),
    )
  } catch (e) {
    console.error('[s3-auto-sync] homepage list failed:', e?.message || e)
    return { upserted: 0, scanned: 0, error: String(e?.message || e) }
  }

  let upserted = 0
  for (const rawKey of keys) {
    try {
      const s3Key = normalizeS3ObjectKey(rawKey)
      if (!s3Key) continue
      const url = buildPublicS3MediaUrl(s3Key)
      const type = inferMediaTypeFromFilename(s3Key)
      const parts = s3Key.split('/').filter(Boolean)
      const folder = parts.length > 1 ? parts.slice(1, -1).join('/') : ''
      await CmsMediaLibrary.updateOne(
        { s3Key },
        {
          $set: {
            url,
            section: 'homepage',
            type,
            source: 'auto-sync',
            fileName: parts[parts.length - 1] || '',
            folder,
            isActive: true,
          },
        },
        { upsert: true },
      ).exec()
      upserted += 1
      console.log('[s3-auto-sync] Mongo upsert (homepage):', s3Key)
    } catch (e) {
      console.error('[s3-auto-sync] homepage row failed:', rawKey, e?.message || e)
    }
  }
  console.log('[s3-auto-sync] autoSyncHomepageMedia complete', { scanned: keys.length, upserted })
  return { upserted, scanned: keys.length }
}

/**
 * Full pipeline: strict prefix sync (`resilience360/`, `resilience360-static/`), then canonicalize `url` from `s3Key`.
 */
export async function runCmsMediaLibraryAutoSync() {
  console.log('[s3-auto-sync] runCmsMediaLibraryAutoSync starting')
  const strict = await runStrictS3MongoAutoSync()
  const learnLegacy = await autoSyncLearnVideos()
  const repaired = await fixMissingUrls()
  const added = Number(strict?.resilience360?.upserted ?? 0) + Number(strict?.universal?.upserted ?? 0)
  const scanned = Number(strict?.resilience360?.scanned ?? 0) + Number(strict?.universal?.scanned ?? 0)
  const out = {
    strict,
    learnLegacy,
    repaired,
    added: added + Number(learnLegacy?.upserted ?? 0),
    scanned: scanned + Number(learnLegacy?.scanned ?? 0),
  }
  console.log('[s3-auto-sync] runCmsMediaLibraryAutoSync complete', out)
  return out
}

/**
 * Set `url` from `s3Key` when missing, empty, or not matching the canonical proxy path for this key.
 */
export async function fixMissingUrls() {
  if (!isMongoConnected()) {
    console.warn('[s3-auto-sync] fixMissingUrls skipped — Mongo not connected')
    return { fixed: 0, skipped: true }
  }

  let fixed = 0
  try {
    const rows = await CmsMediaLibrary.find({
      s3Key: { $exists: true, $nin: [null, ''] },
    })
      .select('_id s3Key url')
      .lean()
      .exec()

    for (const doc of rows) {
      try {
        const k = normalizeS3ObjectKey(doc.s3Key || '')
        if (!k || !isAllowedCmsS3Key(k)) continue
        const expected = buildPublicS3MediaUrl(k)
        const baseRaw = typeof doc.url === 'string' ? doc.url.trim() : ''
        const base = baseRaw.split('?')[0].trim()
        const presigned = /[?&]X-Amz-Algorithm=/i.test(baseRaw) || /[?&]X-Amz-Signature=/i.test(baseRaw)
        const keyFromUrl = base ? extractS3KeyFromPublicUrl(base) : null
        const urlKey = keyFromUrl ? normalizeS3ObjectKey(keyFromUrl) : ''
        const needsFix = presigned || !base || base !== expected || urlKey !== k
        if (!needsFix) continue
        await CmsMediaLibrary.updateOne({ _id: doc._id }, { $set: { url: expected, updatedAt: new Date() } }).exec()
        fixed += 1
        console.log('[s3-auto-sync] repaired url from s3Key:', k)
      } catch (e) {
        console.error('[s3-auto-sync] fixMissingUrls row error:', doc?._id, e?.message || e)
      }
    }
  } catch (e) {
    console.error('[s3-auto-sync] fixMissingUrls query failed:', e?.message || e)
    return { fixed: 0, error: String(e?.message || e) }
  }

  console.log('[s3-auto-sync] fixMissingUrls complete', { fixed })
  return { fixed }
}

