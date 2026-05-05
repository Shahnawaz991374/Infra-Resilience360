/**
 * Public HTTPS URL for an S3 object key (same as {@link buildPublicS3MediaUrl}).
 * When `APP_BASE_URL` / `PUBLIC_APP_URL` / `BASE_URL` is set and the path is still relative, prefix it.
 */
import { buildPublicS3MediaUrl } from '../s3CmsHelpers.mjs'

const norm = (value) => String(value ?? '').trim().replace(/\/+$/, '')

export function buildPublicS3Url(key) {
  const path = buildPublicS3MediaUrl(key)
  if (/^https?:\/\//i.test(path)) return path
  const base = norm(process.env.APP_BASE_URL) || norm(process.env.PUBLIC_APP_URL) || norm(process.env.BASE_URL)
  if (!base) return path
  return `${base.replace(/\/+$/, '')}${path.startsWith('/') ? path : `/${path}`}`
}
