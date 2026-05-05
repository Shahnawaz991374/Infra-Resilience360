/**
 * Normalizes `DisasterDashboardPage.content.backgroundMedia` as `{ video, image }`
 * using the same resolution order as hazard strip media (Mongo + deterministic S3 templates).
 */
import { resolveHazardMediaUrls } from './disasterDashboardHazardMedia.mjs'

const safeString = (v) => String(v ?? '').trim()

/**
 * @param {string} hazardId
 * @param {Record<string, unknown>} [content]
 * @returns {Record<string, unknown>}
 */
export function enrichDisasterDashboardContentWithBackgroundMedia(hazardId, content) {
  const c = content && typeof content === 'object' && !Array.isArray(content) ? { ...content } : {}
  const hid = safeString(hazardId).toLowerCase()
  const media =
    hid && hid !== 'portal' ? resolveHazardMediaUrls(hid, c) : { video: '', audio: '', image: '' }
  const bm = c.backgroundMedia && typeof c.backgroundMedia === 'object' && !Array.isArray(c.backgroundMedia) ? c.backgroundMedia : {}
  c.backgroundMedia = {
    video: safeString(bm.video) || safeString(media.video),
    image: safeString(bm.image) || safeString(media.image),
  }
  return c
}
