/**
 * Learn & Train CMS video URLs: stored `url` from Mongo is the single source of truth.
 * Accepts same-origin proxy path `/static/media/s3/...` or direct HTTPS object URLs (e.g. public bucket/CloudFront).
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

function isAwsPresignedUrl(url) {
  const u = String(url ?? '')
  return /[?&]X-Amz-Algorithm=/i.test(u) || /[?&]X-Amz-Signature=/i.test(u) || /[?&]x-amz-signature=/i.test(u)
}

/**
 * Valid stored/proxy URL for a Learn video row (relative or absolute).
 * Accepts optional `?v=` etc. on input — callers should strip before compare when needed.
 */
export function isLearnTrainCmsVideoUrlValid(url) {
  const raw = safeString(url)
  if (isAwsPresignedUrl(raw)) return false
  const base = stripMediaUrlQueryAndHash(url)
  if (!base) return false
  if (base.startsWith('/static/media/s3/')) return true
  if (/^https?:\/\//i.test(base)) {
    try {
      const u = new URL(base)
      if (u.pathname.startsWith('/static/media/s3/')) return true
      if (/amazonaws\.com$/i.test(u.hostname) || u.hostname.includes('cloudfront.net')) return true
    } catch {
      return false
    }
    return false
  }
  return false
}

