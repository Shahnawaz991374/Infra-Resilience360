import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3'
import { NodeHttpHandler } from '@smithy/node-http-handler'
import { Agent as HttpsAgent } from 'node:https'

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
    const maxSockets = Math.max(64, Number.parseInt(String(process.env.S3_MAX_SOCKETS ?? '320'), 10) || 320)
    const maxFreeSockets = Math.max(16, Number.parseInt(String(process.env.S3_MAX_FREE_SOCKETS ?? '96'), 10) || 96)
    const socketAcquisitionWarningTimeout = Math.max(
      1000,
      Number.parseInt(String(process.env.S3_SOCKET_ACQUIRE_WARN_MS ?? '20000'), 10) || 20000,
    )
    const httpsAgent = new HttpsAgent({
      keepAlive: true,
      maxSockets,
      maxFreeSockets,
    })
    const requestTimeout = Math.max(
      5000,
      Number.parseInt(String(process.env.S3_REQUEST_TIMEOUT_MS ?? '60000'), 10) || 60000,
    )
    s3Client = new S3Client({
      region,
      credentials,
      requestHandler: new NodeHttpHandler({
        httpsAgent,
        socketAcquisitionWarningTimeout,
        requestTimeout,
      }),
    })
  }
  return s3Client
}

/** Direct bucket HTTPS URL (internal diagnostics only — never send to browsers on a private bucket). */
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

/** Relative EC2 proxy path for an S3 key. */
export function buildProxyMediaPathForKey(key) {
  const raw = String(key ?? '').trim().replace(/^\/+/, '')
  if (!raw) return ''
  const encoded = raw
    .split('/')
    .filter(Boolean)
    .map((seg) => encodeURIComponent(seg))
    .join('/')
  return encoded ? `/static/media/s3/${encoded}` : ''
}

export function resolvePublicApiBase(apiBaseHint) {
  return normalize(process.env.PUBLIC_API_BASE_URL || apiBaseHint || '').replace(/\/+$/, '')
}

/**
 * Client-facing media URL — always `/static/media/s3/...` (optionally absolute with PUBLIC_API_BASE_URL).
 * Private bucket objects must be read through the EC2 proxy, never direct amazonaws.com links.
 */
export function buildPublicS3MediaUrl(key, apiBaseHint) {
  const rel = buildProxyMediaPathForKey(key)
  if (!rel) return ''
  const base = resolvePublicApiBase(apiBaseHint)
  return base ? `${base}${rel}` : rel
}

/**
 * Normalize any stored media reference to a proxy URL for API/SPA clients.
 * @param {unknown} keyOrUrl
 * @param {string} [apiBaseHint]
 * @returns {string | null}
 */
export function buildS3Url(keyOrUrl, apiBaseHint) {
  const raw = String(keyOrUrl ?? '').trim()
  if (!raw) return null

  if (raw.startsWith('/static/media/s3/')) {
    const base = resolvePublicApiBase(apiBaseHint)
    const pathOnly = raw.split('?')[0]
    return base ? `${base}${pathOnly}` : pathOnly
  }

  if (/^https?:\/\//i.test(raw)) {
    const extracted = extractS3KeyFromPublicUrl(raw)
    if (extracted) return buildPublicS3MediaUrl(extracted, apiBaseHint)
    if (raw.includes('/static/media/s3/')) {
      try {
        const p = new URL(raw)
        const base = resolvePublicApiBase(apiBaseHint)
        const pathOnly = `${p.pathname}${p.search || ''}`.split('?')[0]
        return base ? `${base}${pathOnly}` : pathOnly
      } catch {
        return null
      }
    }
    return null
  }

  const canonical = normalizeS3ObjectKey(raw)
  return canonical ? buildPublicS3MediaUrl(canonical, apiBaseHint) : null
}

const CMS_OUTBOUND_MEDIA_KEYS = new Set([
  'url',
  'video',
  'image',
  'audio',
  'src',
  'href',
  'backgroundVideo',
  'backgroundImage',
  'pdf',
  'document',
  'thumbnail',
  'poster',
])

/** Deep-clone-ish rewrite: known media string fields and any string containing `/static/media/s3/`. */
export function rewriteCmsOutboundMediaUrls(input) {
  if (input === null || input === undefined) return input
  if (Array.isArray(input)) return input.map((entry) => rewriteCmsOutboundMediaUrls(entry))
  if (typeof input !== 'object') return input
  const out = {}
  for (const [k, v] of Object.entries(input)) {
    if (typeof v === 'string') {
      const t = v.trim()
      if (t && (CMS_OUTBOUND_MEDIA_KEYS.has(k) || t.includes('/static/media/s3/'))) {
        const base = t.split('?')[0]
        const rewritten = buildS3Url(base) || buildS3Url(t)
        out[k] = rewritten || v
        continue
      }
    }
    out[k] = rewriteCmsOutboundMediaUrls(v)
  }
  return out
}

/** @deprecated Prefer {@link buildPublicS3MediaUrl}. */
export function buildApiMediaProxyUrl(key, apiBaseHint) {
  return buildPublicS3MediaUrl(key, apiBaseHint)
}

export function extractS3KeyFromPublicUrl(url) {
  const u = String(url ?? '')
  const marker = '/static/media/s3/'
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

function guessContentTypeFromKey(key) {
  const lower = String(key ?? '').toLowerCase()
  if (lower.endsWith('.mp4') || lower.endsWith('.m4v')) return 'video/mp4'
  if (lower.endsWith('.webm')) return 'video/webm'
  if (lower.endsWith('.mov')) return 'video/quicktime'
  if (lower.endsWith('.m4a')) return 'audio/mp4'
  if (lower.endsWith('.mp3')) return 'audio/mpeg'
  if (lower.endsWith('.wav')) return 'audio/wav'
  if (lower.endsWith('.ogg')) return 'audio/ogg'
  if (lower.endsWith('.pdf')) return 'application/pdf'
  if (lower.endsWith('.png')) return 'image/png'
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg'
  if (lower.endsWith('.webp')) return 'image/webp'
  if (lower.endsWith('.gif')) return 'image/gif'
  if (lower.endsWith('.svg')) return 'image/svg+xml'
  return 'application/octet-stream'
}

/**
 * @param {string | undefined} rangeHeader
 * @param {number} size
 * @returns {{ start: number, end: number } | null | 'invalid'}
 */
function parseByteRangeHeader(rangeHeader, size) {
  if (!rangeHeader || !Number.isFinite(size) || size < 1) return null
  const m = /^bytes=(\d*)-(\d*)$/i.exec(String(rangeHeader).trim())
  if (!m) return null
  let start
  let end
  if (m[1] === '' && m[2] !== '') {
    const suffix = Number.parseInt(m[2], 10)
    if (!Number.isFinite(suffix) || suffix < 1) return 'invalid'
    start = Math.max(0, size - suffix)
    end = size - 1
  } else {
    start = m[1] !== '' ? Number.parseInt(m[1], 10) : 0
    end = m[2] !== '' ? Number.parseInt(m[2], 10) : size - 1
    if (!Number.isFinite(start)) start = 0
    if (!Number.isFinite(end)) end = size - 1
  }
  if (start < 0 || end < start || start >= size) return 'invalid'
  end = Math.min(end, size - 1)
  return { start, end }
}

/**
 * Stream one S3 object to an Express response (same-origin / CORS when direct bucket GET is blocked).
 * Supports HTTP Range (206) for video/audio seeking.
 * @param {import('express').Response} res
 * @param {string} key
 * @param {{ cacheControl?: string, req?: import('express').Request }} [opts]
 * @returns {Promise<{ ok: true } | { ok: false, status: number, code?: string }>}
 */
export async function streamS3ObjectToResponse(res, key, opts = {}) {
  const cacheControl = opts.cacheControl ?? 'public, max-age=86400'
  const rangeHeader = opts.req?.headers?.range
  const isHead = String(opts.req?.method || 'GET').toUpperCase() === 'HEAD'
  if (!isS3CmsConfigured()) {
    return { ok: false, status: 503, code: 's3_unconfigured' }
  }
  const cfg = getS3CmsConfig()
  const client = getS3Client()
  const raw = String(key ?? '').trim().replace(/^\/+/, '')
  const candidates = [...new Set([raw, normalizeS3ObjectKey(raw)].filter(Boolean))]
  let lastErr = null
  for (const candidate of candidates) {
    try {
      if (isHead) {
        // eslint-disable-next-line no-await-in-loop
        const head = await client.send(
          new HeadObjectCommand({
            Bucket: cfg.bucket,
            Key: candidate,
          }),
        )
        const objectSize = Number(head.ContentLength ?? 0)
        const contentType = String(head.ContentType || guessContentTypeFromKey(candidate))
        const parsedRange = parseByteRangeHeader(rangeHeader, objectSize)
        if (parsedRange === 'invalid') {
          res.status(416)
          res.setHeader('Content-Range', `bytes */${objectSize}`)
          res.end()
          return { ok: false, status: 416, code: 'invalid_range' }
        }
        res.status(parsedRange ? 206 : 200)
        res.setHeader('Content-Type', contentType)
        res.setHeader('Accept-Ranges', 'bytes')
        res.setHeader('Cache-Control', cacheControl)
        if (parsedRange) {
          const chunkLen = parsedRange.end - parsedRange.start + 1
          res.setHeader('Content-Range', `bytes ${parsedRange.start}-${parsedRange.end}/${objectSize}`)
          res.setHeader('Content-Length', String(chunkLen))
        } else if (objectSize > 0) {
          res.setHeader('Content-Length', String(objectSize))
        }
        res.end()
        return { ok: true }
      }

      const getInput = {
        Bucket: cfg.bucket,
        Key: candidate,
      }

      let objectSize = 0
      let contentType = guessContentTypeFromKey(candidate)
      let parsedRange = null

      if (rangeHeader) {
        // eslint-disable-next-line no-await-in-loop
        const head = await client.send(new HeadObjectCommand({ Bucket: cfg.bucket, Key: candidate }))
        objectSize = Number(head.ContentLength ?? 0)
        contentType = String(head.ContentType || contentType)
        parsedRange = parseByteRangeHeader(rangeHeader, objectSize)
        if (parsedRange === 'invalid') {
          res.status(416)
          res.setHeader('Content-Range', `bytes */${objectSize}`)
          return { ok: false, status: 416, code: 'invalid_range' }
        }
        if (parsedRange) {
          getInput.Range = `bytes=${parsedRange.start}-${parsedRange.end}`
        }
      }

      // eslint-disable-next-line no-await-in-loop
      const out = await client.send(new GetObjectCommand(getInput))
      contentType = String(out.ContentType || contentType)
      if (!objectSize && out.ContentLength != null) objectSize = Number(out.ContentLength)
      const totalFromRange = String(out.ContentRange || '').match(/\/(\d+)$/)
      if (totalFromRange) objectSize = Number(totalFromRange[1])

      res.setHeader('Content-Type', contentType)
      res.setHeader('Accept-Ranges', 'bytes')
      res.setHeader('Cache-Control', cacheControl)
      if (parsedRange) {
        const chunkLen = parsedRange.end - parsedRange.start + 1
        res.status(206)
        res.setHeader('Content-Range', `bytes ${parsedRange.start}-${parsedRange.end}/${objectSize || chunkLen}`)
        res.setHeader('Content-Length', String(chunkLen))
      } else {
        res.status(200)
        const len = out.ContentLength != null ? Number(out.ContentLength) : objectSize
        if (len > 0) res.setHeader('Content-Length', String(len))
      }
      const body = out.Body
      if (body && typeof body.pipe === 'function') {
        body.pipe(res)
        return { ok: true }
      }
      return { ok: false, status: 500, code: 'empty_body' }
    } catch (e) {
      lastErr = e
      const status = e?.$metadata?.httpStatusCode
      if (status === 404 || e?.name === 'NoSuchKey' || e?.name === 'NotFound') {
        continue
      }
      console.error('[s3] streamS3ObjectToResponse failed:', e?.message || e)
      return { ok: false, status: 500, code: 's3_error' }
    }
  }
  const status = lastErr?.$metadata?.httpStatusCode
  if (status === 404 || lastErr?.name === 'NoSuchKey' || lastErr?.name === 'NotFound') {
    return { ok: false, status: 404, code: 'not_found' }
  }
  return { ok: false, status: 404, code: 'not_found' }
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
  const base = String(prefix ?? '')
    .trim()
    .replace(/^\/+/, '')
    .replace(/\/$/, '')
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

