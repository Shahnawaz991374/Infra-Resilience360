import { extractS3KeyFromPublicUrl, buildS3Url } from './s3CmsHelpers.mjs'
import { buildPublicS3Url } from './utils/buildPublicS3Url.mjs'

/**
 * Canonical S3 key prefix for disaster-dashboard hazard media (per hazard folder).
 * Objects are expected at: `resilience360/disaster-dashboard/{hazardId}/video.mp4|audio.m4a|image.png`
 * Public URLs are direct HTTPS object URLs (same bucket as CMS media).
 */
export const DISASTER_DASHBOARD_S3_MEDIA_BASE =
  'https://pak-population-data.s3.eu-north-1.amazonaws.com/resilience360/disaster-dashboard'

const safeString = (v) => String(v ?? '').trim()

/** Normalize stored URL to a direct S3 HTTPS URL (never `/static/media/s3/...`). */
function preferDisasterDashboardProxyUrl(url) {
  const s = safeString(url)
  if (!s) return ''
  if (s.includes('/static/media/s3/')) {
    const key = extractS3KeyFromPublicUrl(s)
    if (key) return buildS3Url(key) || buildPublicS3Url(key) || s
  }
  const key = extractS3KeyFromPublicUrl(s)
  if (!key) return buildS3Url(s) || s
  const k = key.toLowerCase()
  if (
    k.startsWith('resilience360/disaster-dashboard/') ||
    k.startsWith('disaster-dashboard/') ||
    k.startsWith('for-disaster-dashboard/')
  ) {
    return buildS3Url(key) || buildPublicS3Url(key) || s
  }
  return buildS3Url(s) || s
}

/** Template media URLs for a hazard (direct S3 HTTPS). */
export function defaultS3MediaForHazardId(hazardId) {
  const id = safeString(hazardId).toLowerCase()
  if (!id || id === 'portal') {
    return { video: '', audio: '', image: '' }
  }
  const baseKey = `resilience360/disaster-dashboard/${id}`
  return {
    video: buildPublicS3Url(`${baseKey}/video.mp4`),
    audio: buildPublicS3Url(`${baseKey}/audio.m4a`),
    image: buildPublicS3Url(`${baseKey}/image.png`),
  }
}

function firstUrl(...candidates) {
  for (const c of candidates) {
    if (typeof c === 'string' && safeString(c)) return safeString(c)
    if (c && typeof c === 'object' && !Array.isArray(c) && typeof c.url === 'string' && safeString(c.url)) {
      return safeString(c.url)
    }
    if (Array.isArray(c)) {
      for (const el of c) {
        if (typeof el === 'string' && safeString(el)) return safeString(el)
        if (el && typeof el === 'object' && typeof el.url === 'string' && safeString(el.url)) return safeString(el.url)
      }
    }
  }
  return ''
}

/**
 * Resolve `{ video, audio, image }` for a hazard: `content.media` → `content.guidanceMedia` →
 * first URL in legacy arrays → S3 template URLs (never renames fields on stored docs).
 */
export function resolveHazardMediaUrls(_hazardId, content) {
  const c = content && typeof content === 'object' ? content : {}
  const explicit =
    c.media && typeof c.media === 'object' && !Array.isArray(c.media) ? c.media : {}
  const gm =
    c.guidanceMedia && typeof c.guidanceMedia === 'object' && !Array.isArray(c.guidanceMedia)
      ? c.guidanceMedia
      : {}

  const video = firstUrl(explicit.video, gm.video, c.videos, c.backgroundVideo)
  const audio = firstUrl(explicit.audio, gm.audio, c.audios)
  const image = firstUrl(explicit.image, gm.image, c.images, c.backgroundImage)

  return {
    video: preferDisasterDashboardProxyUrl(video),
    audio: preferDisasterDashboardProxyUrl(audio),
    image: preferDisasterDashboardProxyUrl(image),
  }
}

export function hadCmsHazardMediaFields(content) {
  const c = content && typeof content === 'object' ? content : {}
  const explicit =
    c.media && typeof c.media === 'object' && !Array.isArray(c.media) ? c.media : {}
  const gm =
    c.guidanceMedia && typeof c.guidanceMedia === 'object' && !Array.isArray(c.guidanceMedia)
      ? c.guidanceMedia
      : {}
  return [explicit.video, explicit.audio, explicit.image, gm.video, gm.audio, gm.image].some((x) => safeString(x))
}

let loggedDisasterDashboardMediaLoaded = false

export function logDisasterDashboardMediaLoadedOnce(extra = {}) {
  if (loggedDisasterDashboardMediaLoaded) return
  loggedDisasterDashboardMediaLoaded = true
  console.info('[CMS] Loaded disaster-dashboard with media URLs', extra)
}

export function warnDisasterHazardMediaFallback(hazardId, content) {
  if (!hazardId || String(hazardId).toLowerCase() === 'portal') return
  if (hadCmsHazardMediaFields(content)) return
  console.warn(
    `[CMS] disaster-dashboard hazard "${hazardId}" has no CMS media fields in stored content; returning empty until Mongo is populated.`,
  )
}

