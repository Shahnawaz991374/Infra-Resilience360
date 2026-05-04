/**
 * Stable app URL for S3 objects (proxied Range streaming). Prefer this over direct bucket URLs
 * so video/audio work with private buckets and same-site cookies.
 */
import { buildPublicS3MediaUrl } from '../s3CmsHelpers.mjs'

const norm = (v) => String(v ?? '').trim().replace(/\/+$/, '')

/**
 * @param {string} key S3 object key (e.g. disaster-dashboard/cold-wave/video.mp4)
 * @returns {string} Absolute URL when APP_BASE_URL / PUBLIC_APP_URL / BASE_URL is set, else same-origin path `/api/media/s3/...`
 */
export function buildPublicS3Url(key) {
  const path = buildPublicS3MediaUrl(key)
  const base = norm(process.env.APP_BASE_URL) || norm(process.env.PUBLIC_APP_URL) || norm(process.env.BASE_URL)
  if (!base) return path
  return `${base.replace(/\/+$/, '')}${path}`
}
