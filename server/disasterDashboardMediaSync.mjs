/**
 * Lists S3 under disaster-dashboard/{folder}/ and writes guidance URLs onto Mongo
 * `DisasterDashboardPage` (content.guidanceMedia + content.media). URLs use /api/media/s3/ proxy.
 */
import { ListObjectsV2Command } from '@aws-sdk/client-s3'
import { DisasterDashboardPage } from './models/DisasterDashboardPage.js'
import { ensureDisasterDashboardPagesSeeded } from './disasterDashboardPageDefaults.mjs'
import { getS3CmsConfig, getS3Client, isS3CmsConfigured, normalizeS3ObjectKey } from './s3CmsHelpers.mjs'
import { isMongoConnected } from './mongoConnection.mjs'
import { buildPublicS3Url } from './utils/buildPublicS3Url.mjs'

const DEFAULT_BUCKET = 'pak-population-data'

function detectMediaTypeFromKey(key) {
  const lower = String(key).toLowerCase()
  if (lower.endsWith('.mp4') || lower.endsWith('.webm') || lower.endsWith('.mov') || lower.endsWith('.m4v')) return 'video'
  if (lower.endsWith('.m4a') || lower.endsWith('.mp3') || lower.endsWith('.wav') || lower.endsWith('.ogg')) return 'audio'
  if (lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.webp') || lower.endsWith('.gif'))
    return 'image'
  return 'unknown'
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
 * Scan `disaster-dashboard/**` in S3 and upsert `content.guidanceMedia` (+ `content.media`) per hazard.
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

  let continuationToken
  let objectsSeen = 0
  do {
    const out = await client.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: 'disaster-dashboard/',
        ContinuationToken: continuationToken,
      }),
    )
    for (const obj of out.Contents ?? []) {
      const key = obj.Key
      if (!key || key.endsWith('/')) continue
      objectsSeen += 1
      const canon = normalizeS3ObjectKey(key)
      const parts = canon.split('/').filter(Boolean)
      if (parts.length < 3) continue
      const root = parts[0]
      if (root !== 'disaster-dashboard' && root !== 'for-disaster-dashboard') continue
      const folderSeg = parts[1]
      const hazardId = s3FolderToHazardId(folderSeg)
      if (!hazardId) continue
      const kind = detectMediaTypeFromKey(canon)
      if (kind === 'unknown') continue
      const url = buildPublicS3Url(canon)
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
    continuationToken = out.IsTruncated ? out.NextContinuationToken : undefined
  } while (continuationToken)

  let hazardsUpdated = 0
  for (const [hazardId, media] of byHazard.entries()) {
    const page = await DisasterDashboardPage.findOne({ section: 'disasterdashboard', hazardId }).lean().exec()
    if (!page) continue
    const prev = page.content && typeof page.content === 'object' ? page.content : {}
    const guidanceMedia = {
      ...(typeof prev.guidanceMedia === 'object' && prev.guidanceMedia ? prev.guidanceMedia : {}),
      image: media.image || '',
      video: media.video || '',
      audio: media.audio || '',
    }
    const mergedContent = {
      ...prev,
      guidanceMedia,
      media: Array.isArray(media.items) ? media.items : [],
    }
    await DisasterDashboardPage.updateOne(
      { section: 'disasterdashboard', hazardId },
      { $set: { content: mergedContent } },
    ).exec()
    hazardsUpdated += 1
  }

  return { ok: true, hazardsUpdated, objectsSeen }
}
