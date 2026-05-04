/**
 * Learn & Train CMS video URLs must resolve to the S3 proxy path `/api/media/s3/...`
 * (Mongo `url` is the single source of truth for playback).
 */

const safeString = (v) => String(v ?? '').trim()

export function stripMediaUrlQueryAndHash(url) {
  return safeString(url).split('#')[0].split('?')[0]
}

/** True when `section` is Learn & Train in `cms_media_library`. */
export function isLearnTrainMediaSection(section) {
  const s = safeString(section).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '')
  return s === 'learn-and-train' || s === 'learn' || s === 'learnandtrain' || s === 'learntrain'
}

/**
 * Valid stored/proxy URL for a Learn video row (relative or absolute).
 * Accepts optional `?v=` etc. on input — callers should strip before compare when needed.
 */
export function isLearnTrainCmsVideoUrlValid(url) {
  const base = stripMediaUrlQueryAndHash(url)
  if (!base) return false
  if (base.startsWith('/api/media/s3/')) return true
  try {
    const u = new URL(base)
    return u.pathname.startsWith('/api/media/s3/')
  } catch {
    return false
  }
}
