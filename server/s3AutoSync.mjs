/**
 * S3 → `cms_media_library` (Mongo) — single index of CMS-visible objects.
 * Scans learn, universal-cms, and homepage prefixes; repairs missing `url` from `s3Key`.
 */
import { ListObjectsV2Command } from '@aws-sdk/client-s3'
import { CmsMediaLibrary } from './models/CmsMediaLibrary.js'
import { isMongoConnected } from './mongoConnection.mjs'
import { getS3Client, getS3CmsConfig, isS3CmsConfigured, normalizeS3ObjectKey, buildPublicS3MediaUrl } from './s3CmsHelpers.mjs'
import { inferMediaTypeFromFilename, syncUniversalCmsPrefixFromS3 } from './cmsMediaLibraryHelpers.mjs'

const VIDEO_EXT = /\.(mp4|webm|mov|m4v)$/i
const IMAGE_EXT = /\.(png|jpe?g|webp|gif|svg)$/i
const AUDIO_EXT = /\.(mp3|wav|ogg|aac|m4a)$/i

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
 * Upsert Mongo rows for each `.mp4` under `learn-and-train/` and `learn/` when missing by `s3Key`.
 */
export async function autoSyncLearnVideos() {
  if (!isS3CmsConfigured()) {
    console.warn('[s3-auto-sync] skipped — S3 not configured (AWS_REGION / S3_MEDIA_BUCKET)')
    return { inserted: 0, scanned: 0, skipped: true }
  }
  if (!isMongoConnected()) {
    console.warn('[s3-auto-sync] skipped — Mongo not connected')
    return { inserted: 0, scanned: 0, skipped: true }
  }

  const cfg = getS3CmsConfig()
  const bucket = String(cfg.bucket || '').trim()
  const region = String(cfg.region || '').trim()
  if (!bucket || !region) {
    console.error('[s3-auto-sync] missing bucket or region', { bucket: Boolean(bucket), region: Boolean(region) })
    return { inserted: 0, scanned: 0, error: 'config' }
  }

  let client
  try {
    client = getS3Client()
  } catch (e) {
    console.error('[s3-auto-sync] S3 client error:', e?.message || e)
    return { inserted: 0, scanned: 0, error: String(e?.message || e) }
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
    return { inserted: 0, scanned: 0, error: String(e?.message || e) }
  }

  let inserted = 0
  for (const rawKey of allKeys) {
    try {
      const s3Key = normalizeS3ObjectKey(rawKey)
      if (!s3Key) continue
      const exists = await CmsMediaLibrary.findOne({ s3Key }).select('_id').lean().exec()
      if (exists) continue

      const url = buildPublicS3MediaUrl(s3Key)
      const { fileName, folder, matchedId } = inferLearnRowFields(s3Key)
      await CmsMediaLibrary.create({
        s3Key,
        url,
        section: 'learn',
        type: 'video',
        source: 'auto-sync',
        contentType: 'video/mp4',
        fileName: fileName || s3Key.split('/').pop() || '',
        folder,
        matchedId,
        isActive: true,
      })
      inserted += 1
      console.log('[s3-auto-sync] Mongo insert (learn video):', s3Key)
    } catch (e) {
      console.error('[s3-auto-sync] row failed:', rawKey, e?.message || e)
    }
  }

  console.log('[s3-auto-sync] autoSyncLearnVideos complete', { scanned: allKeys.length, inserted })
  return { inserted, scanned: allKeys.length }
}

/**
 * `homepage/*` media → `cms_media_library` with section `homepage`.
 */
export async function autoSyncHomepageMedia() {
  if (!isS3CmsConfigured() || !isMongoConnected()) {
    console.warn('[s3-auto-sync] autoSyncHomepageMedia skipped')
    return { inserted: 0, scanned: 0, skipped: true }
  }
  const cfg = getS3CmsConfig()
  const bucket = String(cfg.bucket || '').trim()
  let client
  try {
    client = getS3Client()
  } catch {
    return { inserted: 0, scanned: 0, error: 's3-client' }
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
    return { inserted: 0, scanned: 0, error: String(e?.message || e) }
  }

  let inserted = 0
  for (const rawKey of keys) {
    try {
      const s3Key = normalizeS3ObjectKey(rawKey)
      if (!s3Key) continue
      const exists = await CmsMediaLibrary.findOne({ s3Key }).select('_id').lean().exec()
      if (exists) continue
      const url = buildPublicS3MediaUrl(s3Key)
      const type = inferMediaTypeFromFilename(s3Key)
      const parts = s3Key.split('/').filter(Boolean)
      const folder = parts.length > 1 ? parts.slice(1, -1).join('/') : ''
      await CmsMediaLibrary.create({
        s3Key,
        url,
        section: 'homepage',
        type,
        source: 'auto-sync',
        fileName: parts[parts.length - 1] || '',
        folder,
        matchedId: '',
        isActive: true,
      })
      inserted += 1
      console.log('[s3-auto-sync] Mongo insert (homepage):', s3Key)
    } catch (e) {
      console.error('[s3-auto-sync] homepage row failed:', rawKey, e?.message || e)
    }
  }
  console.log('[s3-auto-sync] autoSyncHomepageMedia complete', { scanned: keys.length, inserted })
  return { inserted, scanned: keys.length }
}

/**
 * Full pipeline: learn videos, universal-cms/*, homepage/*, then repair `url` from `s3Key`.
 */
export async function runCmsMediaLibraryAutoSync() {
  console.log('[s3-auto-sync] runCmsMediaLibraryAutoSync starting')
  const learn = await autoSyncLearnVideos()
  const universal = await syncUniversalCmsPrefixFromS3()
  const homepage = await autoSyncHomepageMedia()
  const repaired = await fixMissingUrls()
  const out = { learn, universal, homepage, repaired }
  console.log('[s3-auto-sync] runCmsMediaLibraryAutoSync complete', out)
  return out
}

/**
 * Repair `url` from `s3Key` when `url` is missing or empty.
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
      $or: [{ url: { $exists: false } }, { url: null }, { url: '' }],
    })
      .select('_id s3Key')
      .lean()
      .exec()

    for (const doc of rows) {
      try {
        const k = normalizeS3ObjectKey(doc.s3Key || '')
        if (!k) continue
        const url = buildPublicS3MediaUrl(k)
        await CmsMediaLibrary.updateOne({ _id: doc._id }, { $set: { url, updatedAt: new Date() } }).exec()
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
