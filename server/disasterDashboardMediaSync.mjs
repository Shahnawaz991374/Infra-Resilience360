/**
 * Lists S3 under both `disaster-dashboard/{folder}/` and `resilience360/disaster-dashboard/{folder}/`,
 * merges + dedupes by key, then writes guidance URLs onto Mongo `DisasterDashboardPage`
 * (content.guidanceMedia + content.media). URLs use /static/media/s3/ proxy (via buildPublicS3Url → media.url).
 */
import { ListObjectsV2Command } from '@aws-sdk/client-s3'
import { DisasterDashboardPage } from './models/DisasterDashboardPage.js'
import { ensureDisasterDashboardPagesSeeded } from './disasterDashboardPageDefaults.mjs'
import { getS3CmsConfig, getS3Client, isS3CmsConfigured, normalizeS3ObjectKey } from './s3CmsHelpers.mjs'
import { isMongoConnected } from './mongoConnection.mjs'
import { buildPublicS3Url } from './utils/buildPublicS3Url.mjs'
import { enrichDisasterDashboardContentWithBackgroundMedia } from './disasterDashboardBackgroundMedia.mjs'

const DEFAULT_BUCKET = 'pak-population-data'

function detectMediaTypeFromKey(key) {
  const lower = String(key).toLowerCase()
  if (lower.endsWith('.mp4') || lower.endsWith('.webm') || lower.endsWith('.mov') || lower.endsWith('.m4v')) return 'video'
  if (lower.endsWith('.m4a') || lower.endsWith('.mp3') || lower.endsWith('.wav') || lower.endsWith('.ogg')) return 'audio'
  if (lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.webp') || lower.endsWith('.gif'))
    return 'image'
  return 'unknown'
}

/** @param {string[]} parts normalized key segments */
function parseDisasterDashboardFolderFromParts(parts) {
  if (parts.length < 3) return ''
  const [a, b] = parts
  if (a === 'resilience360' && b === 'disaster-dashboard') {
    return parts.length >= 4 ? String(parts[2] || '') : ''
  }
  if (a === 'disaster-dashboard' || a === 'for-disaster-dashboard') {
    return String(b || '')
  }
  return ''
}

/** True if key is under a supported disaster-dashboard tree in S3. */
function isSupportedDisasterDashboardKey(parts) {
  if (parts.length < 3) return false
  const [a, b] = parts
  if (a === 'resilience360' && b === 'disaster-dashboard') return parts.length >= 4
  return a === 'disaster-dashboard' || a === 'for-disaster-dashboard'
}

async function listAllS3ObjectsForPrefix(client, bucket, prefix) {
  const out = []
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
      if (obj.Key && !obj.Key.endsWith('/')) out.push(obj)
    }
    continuationToken = res.IsTruncated ? res.NextContinuationToken : undefined
  } while (continuationToken)
  return out
}

/** Map S3 second-segment folder name → canonical `hazardId` on DisasterDashboardPage. */
export function s3FolderToHazardId(folderRaw) {
  const slug = String(folderRaw ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
  if (!slug || slug === 'portal') return ''
  const aliases = {
    loadshedding: 'load-shedding',
    loadscheduling: 'load-shedding',
    cyclone: 'storm-cyclone',
    stormcyclone: 'storm-cyclone',
  }
  return aliases[slug] || slug
}

/**
 * Scan S3 under `resilience360/disaster-dashboard/**` and `disaster-dashboard/**` (merged, deduped by key),
 * then upsert `content.guidanceMedia` (+ `content.media`) per hazard on `DisasterDashboardPage`.
 * @returns {Promise<{ ok: boolean, reason?: string, hazardsUpdated: number, objectsSeen: number }>}
 */
export async function syncDisasterDashboardGuidanceMediaFromS3() {
  if (!isS3CmsConfigured()) {
    return { ok: false, reason: 's3_not_configured', hazardsUpdated: 0, objectsSeen: 0 }
  }
  if (!isMongoConnected()) {
    return { ok: false, reason: 'mongo_not_connected', hazardsUpdated: 0, objectsSeen: 0 }
  }

  const cfg = getS3CmsConfig()
  const bucket = String(cfg.bucket || DEFAULT_BUCKET).trim() || DEFAULT_BUCKET
  const client = getS3Client()

  await ensureDisasterDashboardPagesSeeded(DisasterDashboardPage)

  /** @type {Map<string, { image?: string, video?: string, audio?: string, items: { s3Key: string, url: string, type: string }[] }>} */
  const byHazard = new Map()

  const prefixes = ['resilience360/disaster-dashboard/', 'disaster-dashboard/']
  const allObjects = []
  for (const prefix of prefixes) {
    const batch = await listAllS3ObjectsForPrefix(client, bucket, prefix)
    allObjects.push(...batch)
  }

  const unique = Array.from(new Map(allObjects.map((o) => [o.Key, o])).values())
  const objectsSeen = unique.length

  /** @type {{ s3Key: string, url: string, type: string }[]} */
  const flatMedia = []

  for (const obj of unique) {
    const key = obj.Key
    if (!key) continue
    const canon = normalizeS3ObjectKey(key)
    const parts = canon.split('/').filter(Boolean)
    if (!isSupportedDisasterDashboardKey(parts)) continue
    const folderSeg = parseDisasterDashboardFolderFromParts(parts)
    const hazardId = s3FolderToHazardId(folderSeg)
    if (!hazardId) continue
    const kind = detectMediaTypeFromKey(canon)
    if (kind === 'unknown') continue
    const url = buildPublicS3Url(canon)
    flatMedia.push({ s3Key: canon, url, type: kind })
    let row = byHazard.get(hazardId)
    if (!row) {
      row = { items: [] }
      byHazard.set(hazardId, row)
    }
    row.items.push({ s3Key: canon, url, type: kind })
    if (kind === 'video' && !row.video) row.video = url
    else if (kind === 'audio' && !row.audio) row.audio = url
    else if (kind === 'image' && !row.image) row.image = url
  }

  console.log('[disaster-dashboard S3 sync] Loaded media keys:', flatMedia.map((m) => m.s3Key))

  let hazardsUpdated = 0
  for (const [hazardId, media] of byHazard.entries()) {
    const page = await DisasterDashboardPage.findOne({ section: 'disasterdashboard', hazardId }).lean().exec()
    if (!page) continue
    const prev = page.content && typeof page.content === 'object' ? page.content : {}
    const prevGm = typeof prev.guidanceMedia === 'object' && prev.guidanceMedia && !Array.isArray(prev.guidanceMedia) ? prev.guidanceMedia : {}
    const guidanceMedia = {
      ...prevGm,
      ...(media.image ? { image: media.image } : {}),
      ...(media.video ? { video: media.video } : {}),
      ...(media.audio ? { audio: media.audio } : {}),
    }
    const prevMedia =
      typeof prev.media === 'object' && prev.media !== null && !Array.isArray(prev.media) ? prev.media : {}
    const mergedMedia = {
      ...prevMedia,
      ...(media.image ? { image: media.image } : {}),
      ...(media.video ? { video: media.video } : {}),
      ...(media.audio ? { audio: media.audio } : {}),
    }
    const mergedContentRaw = {
      ...prev,
      guidanceMedia,
      media: mergedMedia,
    }
    const mergedContent = enrichDisasterDashboardContentWithBackgroundMedia(hazardId, mergedContentRaw)
    await DisasterDashboardPage.updateOne(
      { section: 'disasterdashboard', hazardId },
      { $set: { content: mergedContent } },
    ).exec()
    hazardsUpdated += 1
  }

  return { ok: true, hazardsUpdated, objectsSeen }
}

