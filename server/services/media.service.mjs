import { presignGetObjectUrl } from '../s3PresignedGet.mjs'

/** Time-limited S3 GET URL for an object key (same behavior as direct `presignGetObjectUrl`). */
export async function getPresignedUrl(key, ttlSeconds) {
  return presignGetObjectUrl(key, ttlSeconds)
}

/** Same clamp logic as legacy disaster presign route. */
export function computeDisasterPresignTtlSeconds() {
  const ttlRaw = Number(process.env.S3_DISASTER_MEDIA_PRESIGN_SECONDS ?? 900)
  return Math.min(900, Math.max(300, Number.isFinite(ttlRaw) ? ttlRaw : 900))
}

export {
  buildPublicS3MediaUrl,
  buildPublicS3MediaUrl as buildPublicUrl,
  extractS3KeyFromPublicUrl,
  extractS3KeyFromPublicUrl as resolveMediaUrl,
  normalizeS3ObjectKey,
  normalizeS3ObjectKey as normalizeMediaKey,
  isS3CmsConfigured,
  uploadBufferToS3,
  rewriteCmsOutboundMediaUrls,
} from '../s3CmsHelpers.mjs'
