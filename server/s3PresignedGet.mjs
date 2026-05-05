import { GetObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { getS3Client, getS3CmsConfig, isS3CmsConfigured, normalizeS3ObjectKey } from './s3CmsHelpers.mjs'

const clampExpiry = (sec) => {
  const n = Number(sec)
  if (!Number.isFinite(n)) return 900
  return Math.min(Math.max(Math.floor(n), 300), 900)
}

/** Override response Content-Type so browsers pick the right decoder (object metadata may be wrong). */
function inferResponseContentTypeForKey(key) {
  const k = String(key ?? '').toLowerCase()
  if (k.endsWith('.mp4') || k.endsWith('.m4v')) return 'video/mp4'
  if (k.endsWith('.webm')) return 'video/webm'
  if (k.endsWith('.mov')) return 'video/quicktime'
  return undefined
}

/**
 * Presigned GET for a private object (browser loads S3 directly; Range requests still work).
 * @param {string} rawKey
 * @param {number} [expiresInSec] default 900 (15m), min 300 (5m)
 */
export async function presignGetObjectUrl(rawKey, expiresInSec = 900) {
  if (!isS3CmsConfigured()) {
    throw new Error('S3 is not configured')
  }
  const { bucket } = getS3CmsConfig()
  const key = normalizeS3ObjectKey(String(rawKey ?? '').trim())
  if (!key) {
    throw new Error('Missing S3 object key')
  }
  const responseContentType = inferResponseContentTypeForKey(key)
  const client = getS3Client()
  const cmd = new GetObjectCommand({
    Bucket: bucket,
    Key: key,
    ...(responseContentType ? { ResponseContentType: responseContentType } : {}),
  })
  return getSignedUrl(client, cmd, { expiresIn: clampExpiry(expiresInSec) })
}
