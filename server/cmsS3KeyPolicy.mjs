import { normalizeS3ObjectKey } from './s3CmsHelpers.mjs'

const ALLOWED_PREFIX = /^(resilience360\/|universal-cms\/|learn-and-train\/|learn\/)/i

/** CMS media rows must reference only these S3 key trees. */
export function isAllowedCmsS3Key(raw) {
  const k = normalizeS3ObjectKey(String(raw || ''))
  return Boolean(k && ALLOWED_PREFIX.test(k))
}
