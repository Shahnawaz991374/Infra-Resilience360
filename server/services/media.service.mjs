import { presignGetObjectUrl } from '../s3PresignedGet.mjs'
import { HeadObjectCommand } from '@aws-sdk/client-s3'
import { getS3Client, getS3CmsConfig, isS3CmsConfigured, normalizeS3ObjectKey } from '../s3CmsHelpers.mjs'

/** Time-limited S3 GET URL for an object key (same behavior as direct `presignGetObjectUrl`). */
export async function getPresignedUrl(key, ttlSeconds) {
  return presignGetObjectUrl(key, ttlSeconds)
}

/** Same clamp logic as legacy disaster presign route. */
export function computeDisasterPresignTtlSeconds() {
  const ttlRaw = Number(process.env.S3_DISASTER_MEDIA_PRESIGN_SECONDS ?? 900)
  return Math.min(900, Math.max(300, Number.isFinite(ttlRaw) ? ttlRaw : 900))
}

/** Fast existence probe for a canonical S3 object key. */
export async function doesS3ObjectExist(key) {
  if (!isS3CmsConfigured()) return false
  const cfg = getS3CmsConfig()
  const raw = String(key ?? '').trim().replace(/^\/+/, '')
  const candidates = [...new Set([raw, normalizeS3ObjectKey(raw)].filter(Boolean))]
  if (candidates.length === 0) return false
  try {
    const client = getS3Client()
    for (const candidate of candidates) {
      try {
        // eslint-disable-next-line no-await-in-loop
        await client.send(
          new HeadObjectCommand({
            Bucket: cfg.bucket,
            Key: candidate,
          }),
        )
        return true
      } catch (e) {
        const status = Number(e?.$metadata?.httpStatusCode || 0)
        if (status === 404 || e?.name === 'NotFound' || e?.name === 'NoSuchKey') continue
        console.error('[media] S3 HEAD failed:', e?.message || e)
        return false
      }
    }
    return false
  } catch (e) {
    const status = Number(e?.$metadata?.httpStatusCode || 0)
    if (status === 404 || e?.name === 'NotFound' || e?.name === 'NoSuchKey') return false
    console.error('[media] S3 HEAD failed:', e?.message || e)
    return false
  }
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
