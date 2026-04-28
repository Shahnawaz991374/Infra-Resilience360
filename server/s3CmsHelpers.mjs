import { DeleteObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'

const normalize = (v) => String(v ?? '').trim().replace(/^['"]|['"]$/g, '')
const DEFAULT_S3_PUBLIC_BASE = 'https://pak-population-data.s3.eu-north-1.amazonaws.com'

export function getS3CmsConfig() {
  const bucket = normalize(process.env.S3_MEDIA_BUCKET)
  const region = normalize(process.env.AWS_REGION)
  const accessKeyId = normalize(process.env.AWS_ACCESS_KEY_ID)
  const secretAccessKey = normalize(process.env.AWS_SECRET_ACCESS_KEY)
  return { bucket, region, accessKeyId, secretAccessKey }
}

export function isS3CmsConfigured() {
  const c = getS3CmsConfig()
  return Boolean(c.bucket && c.region && c.accessKeyId && c.secretAccessKey)
}

/** Call after `dotenv.config()` in the process entry so logs reflect loaded env. */
export function logAwsStartupConfig() {
  console.log('AWS CONFIG LOADED:', {
    region: process.env.AWS_REGION,
    bucket: process.env.S3_MEDIA_BUCKET,
  })
}

let s3Client = null
let cachedRegion = ''

/** Reset cached client so each sync uses fresh config (no stale credentials/region). */
export function resetS3ClientCache() {
  s3Client = null
  cachedRegion = ''
}

/**
 * Canonical S3 key form: decode URI, lowercase, spaces → hyphens, collapse repeated hyphens.
 * Use for DB storage, sync matching, and streaming lookups when objects were renamed to this format.
 */
export function normalizeS3ObjectKey(key) {
  try {
    const decoded = decodeURIComponent(String(key ?? '').trim())
    return decoded
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
  } catch {
    return String(key ?? '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
  }
}

export function getS3Client() {
  const cfg = getS3CmsConfig()
  if (!isS3CmsConfigured()) {
    throw new Error('S3 is not configured')
  }
  const region = cfg.region
  if (!s3Client || cachedRegion !== region) {
    cachedRegion = region
    const credentials = {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
      ...(normalize(process.env.AWS_SESSION_TOKEN) ? { sessionToken: normalize(process.env.AWS_SESSION_TOKEN) } : {}),
    }
    s3Client = new S3Client({
      region,
      credentials,
    })
  }
  return s3Client
}

export function buildPublicS3MediaUrl(key) {
  const canonical = normalizeS3ObjectKey(key)
  const segments = canonical
    .split('/')
    .filter(Boolean)
    .map((s) => encodeURIComponent(s))
  return `/api/media/s3/${segments.join('/')}`
}

export function buildApiMediaProxyUrl(key) {
  const rel = buildPublicS3MediaUrl(key)
  const base = normalize(process.env.BASE_URL).replace(/\/+$/, '')
  return base ? `${base}${rel}` : rel
}

/** Canonical direct/public S3 URL for a key (used as Mongo source-of-truth URL). */
export function buildPublicS3HttpUrl(key) {
  const canonical = normalizeS3ObjectKey(key)
  const base = normalize(process.env.S3_PUBLIC_BASE_URL) || DEFAULT_S3_PUBLIC_BASE
  const trimmed = base.replace(/\/+$/, '')
  const encodedKey = canonical
    .split('/')
    .filter(Boolean)
    .map((s) => encodeURIComponent(s))
    .join('/')
  return `${trimmed}/${encodedKey}`
}

export function extractS3KeyFromPublicUrl(url) {
  const u = String(url ?? '')
  const marker = '/api/media/s3/'
  const i = u.indexOf(marker)
  if (i !== -1) {
    const pathPart = u.slice(i + marker.length).split('?')[0]
    try {
      return normalizeS3ObjectKey(decodeURIComponent(pathPart))
    } catch {
      return null
    }
  }

  const directBase = (normalize(process.env.S3_PUBLIC_BASE_URL) || DEFAULT_S3_PUBLIC_BASE).replace(/\/+$/, '')
  if (u.startsWith(`${directBase}/`)) {
    const pathPart = u.slice(directBase.length + 1).split('?')[0]
    try {
      return normalizeS3ObjectKey(decodeURIComponent(pathPart))
    } catch {
      return null
    }
  }

  try {
    const parsed = new URL(u)
    const bucket = normalize(process.env.S3_MEDIA_BUCKET).toLowerCase()
    const host = parsed.host.toLowerCase()
    const isS3Host = host.includes('amazonaws.com')
    const referencesConfiguredBucket = bucket ? host.includes(bucket) : true
    if (isS3Host && referencesConfiguredBucket) {
      const pathPart = parsed.pathname.replace(/^\/+/, '')
      if (!pathPart) return null
      return normalizeS3ObjectKey(decodeURIComponent(pathPart))
    }
  } catch {
    /* ignore non-URL */
  }
  return null
}

export async function uploadBufferToS3({ key, buffer, contentType }) {
  const cfg = getS3CmsConfig()
  if (!isS3CmsConfigured()) {
    throw new Error('S3 is not configured')
  }
  const canonical = normalizeS3ObjectKey(key)
  const client = getS3Client()
  await client.send(
    new PutObjectCommand({
      Bucket: cfg.bucket,
      Key: canonical,
      Body: buffer,
      ContentType: contentType || 'application/octet-stream',
    }),
  )
  const url = buildApiMediaProxyUrl(canonical)
  try {
    const { upsertS3MediaFromKey } = await import('./s3MongoSync.mjs')
    await upsertS3MediaFromKey(canonical)
  } catch (e) {
    console.error('[s3-upload] structured sync upsert failed:', e?.message || e)
  }
  return url
}

export async function deleteS3ObjectByKey(key) {
  const cfg = getS3CmsConfig()
  if (!key || !isS3CmsConfigured()) return
  const canonical = normalizeS3ObjectKey(key)
  const client = getS3Client()
  await client.send(
    new DeleteObjectCommand({
      Bucket: cfg.bucket,
      Key: canonical,
    }),
  )
}

export async function deleteS3ObjectByPublicUrl(url) {
  const key = extractS3KeyFromPublicUrl(url)
  if (!key) return
  await deleteS3ObjectByKey(key)
}

/** Paginated list of object keys under a prefix (for CMS ↔ Mongo sync). */
export async function listAllObjectKeysUnderPrefix(prefix) {
  const cfg = getS3CmsConfig()
  if (!isS3CmsConfigured()) {
    throw new Error('S3 is not configured')
  }
  const base = normalizeS3ObjectKey(prefix).replace(/\/$/, '')
  if (!base) {
    throw new Error('S3 list prefix is required')
  }
  const client = getS3Client()
  const keys = []
  let continuationToken
  do {
    const res = await client.send(
      new ListObjectsV2Command({
        Bucket: cfg.bucket,
        Prefix: `${base}/`,
        ContinuationToken: continuationToken,
      }),
    )
    for (const o of res.Contents ?? []) {
      if (o.Key) keys.push(o.Key)
    }
    continuationToken = res.IsTruncated ? res.NextContinuationToken : undefined
  } while (continuationToken)
  return keys
}
