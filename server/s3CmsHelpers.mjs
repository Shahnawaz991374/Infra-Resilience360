import https from 'node:https'
import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { NodeHttpHandler } from '@smithy/node-http-handler'

const normalize = (v) => String(v ?? '').trim().replace(/^['"]|['"]$/g, '')

/** Shared agent + handler for stable TLS/HTTPS in constrained hosts (e.g. Railway). */
const httpsAgent = new https.Agent({
  keepAlive: true,
})

const s3RequestHandler = new NodeHttpHandler({
  httpsAgent,
})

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
      endpoint: `https://s3.${region}.amazonaws.com`,
      credentials,
      forcePathStyle: true,
      requestHandler: s3RequestHandler,
    })
  }
  return s3Client
}

export function buildPublicS3MediaUrl(key) {
  const segments = String(key ?? '')
    .split('/')
    .filter(Boolean)
    .map((s) => encodeURIComponent(s))
  return `/api/media/s3/${segments.join('/')}`
}

export function extractS3KeyFromPublicUrl(url) {
  const u = String(url ?? '')
  const marker = '/api/media/s3/'
  const i = u.indexOf(marker)
  if (i === -1) return null
  const pathPart = u.slice(i + marker.length).split('?')[0]
  try {
    return decodeURIComponent(pathPart)
  } catch {
    return null
  }
}

export async function uploadBufferToS3({ key, buffer, contentType }) {
  const cfg = getS3CmsConfig()
  if (!isS3CmsConfigured()) {
    throw new Error('S3 is not configured')
  }
  const client = getS3Client()
  await client.send(
    new PutObjectCommand({
      Bucket: cfg.bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType || 'application/octet-stream',
    }),
  )
  return buildPublicS3MediaUrl(key)
}

export async function deleteS3ObjectByKey(key) {
  const cfg = getS3CmsConfig()
  if (!key || !isS3CmsConfigured()) return
  const client = getS3Client()
  await client.send(
    new DeleteObjectCommand({
      Bucket: cfg.bucket,
      Key: key,
    }),
  )
}

export async function deleteS3ObjectByPublicUrl(url) {
  const key = extractS3KeyFromPublicUrl(url)
  if (!key) return
  await deleteS3ObjectByKey(key)
}
