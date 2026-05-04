/**
 * Canonical public S3 base for disaster-dashboard hazard media (per hazard folder).
 * Objects are expected at: `{base}/{hazardId}/video.mp4|audio.m4a|image.png`
 */
export const DISASTER_DASHBOARD_S3_MEDIA_BASE =
  'https://pak-population-data.s3.eu-north-1.amazonaws.com/resilience360/disaster-dashboard'

const safeString = (v) => String(v ?? '').trim()

/** Public template URLs for a hazard folder (used when CMS fields are empty). */
export function defaultS3MediaForHazardId(hazardId) {
  const id = safeString(hazardId).toLowerCase()
  if (!id || id === 'portal') {
    return { video: '', audio: '', image: '' }
  }
  const basePath = `${DISASTER_DASHBOARD_S3_MEDIA_BASE}/${id}`
  return {
    video: `${basePath}/video.mp4`,
    audio: `${basePath}/audio.m4a`,
    image: `${basePath}/image.png`,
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
export function resolveHazardMediaUrls(hazardId, content) {
  const c = content && typeof content === 'object' ? content : {}
  const explicit =
    c.media && typeof c.media === 'object' && !Array.isArray(c.media) ? c.media : {}
  const gm =
    c.guidanceMedia && typeof c.guidanceMedia === 'object' && !Array.isArray(c.guidanceMedia)
      ? c.guidanceMedia
      : {}
  const defs = defaultS3MediaForHazardId(hazardId)

  const video = firstUrl(explicit.video, gm.video, c.videos, c.backgroundVideo, defs.video)
  const audio = firstUrl(explicit.audio, gm.audio, c.audios, defs.audio)
  const image = firstUrl(explicit.image, gm.image, c.images, c.backgroundImage, defs.image)

  return {
    video: video || defs.video,
    audio: audio || defs.audio,
    image: image || defs.image,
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
    `[CMS] disaster-dashboard hazard "${hazardId}" has no CMS media fields; using S3 template URLs under ${DISASTER_DASHBOARD_S3_MEDIA_BASE}/`,
  )
}
