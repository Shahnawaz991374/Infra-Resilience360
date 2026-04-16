/**
 * S3 media streaming: GET /api/media/s3/* → object key = decoded path after /api/media/s3/
 * Examples:
 * - For disaster dashboard/Cold wave/Video.mp4
 * - learn/flood-protection.mp4
 * Requires: S3_MEDIA_BUCKET, AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY
 */
import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3'
import express from 'express'
import { pipeline } from 'node:stream/promises'

const router = express.Router()

const normalize = (v) => String(v ?? '').trim().replace(/^['"]|['"]$/g, '')

function getRequiredConfig() {
  const bucket = normalize(process.env.S3_MEDIA_BUCKET)
  const region = normalize(process.env.AWS_REGION)
  const accessKeyId = normalize(process.env.AWS_ACCESS_KEY_ID)
  const secretAccessKey = normalize(process.env.AWS_SECRET_ACCESS_KEY)
  return { bucket, region, accessKeyId, secretAccessKey }
}

function isConfigComplete(c) {
  return Boolean(c.bucket && c.region && c.accessKeyId && c.secretAccessKey)
}

let s3Client = null
let cachedRegion = ''

function getS3Client(region) {
  if (!s3Client || cachedRegion !== region) {
    cachedRegion = region
    s3Client = new S3Client({
      region,
      credentials: {
        accessKeyId: normalize(process.env.AWS_ACCESS_KEY_ID),
        secretAccessKey: normalize(process.env.AWS_SECRET_ACCESS_KEY),
        ...(normalize(process.env.AWS_SESSION_TOKEN)
          ? { sessionToken: normalize(process.env.AWS_SESSION_TOKEN) }
          : {}),
      },
    })
  }
  return s3Client
}

const isNotFoundError = (err) =>
  err?.name === 'NoSuchKey' ||
  err?.Code === 'NoSuchKey' ||
  err?.$metadata?.httpStatusCode === 404

function guessContentType(key) {
  const lower = String(key).toLowerCase()
  if (lower.endsWith('.mp4')) return 'video/mp4'
  if (lower.endsWith('.m4a')) return 'audio/mp4'
  if (lower.endsWith('.webm')) return 'video/webm'
  return 'application/octet-stream'
}

function isValidS3Key(key) {
  if (!key || typeof key !== 'string') return false
  if (key.includes('..')) return false
  if (key.startsWith('/')) return false
  return true
}

async function streamObject(req, res, key) {
  console.log('Streaming:', key)
  const cfg = getRequiredConfig()
  if (!isConfigComplete(cfg)) {
    console.error('[s3-media] Missing env:', {
      S3_MEDIA_BUCKET: !cfg.bucket,
      AWS_REGION: !cfg.region,
      AWS_ACCESS_KEY_ID: !cfg.accessKeyId,
      AWS_SECRET_ACCESS_KEY: !cfg.secretAccessKey,
    })
    res.status(503).json({
      error: 'S3 media is not configured on the server',
      hint: 'Set S3_MEDIA_BUCKET, AWS_REGION, AWS_ACCESS_KEY_ID, and AWS_SECRET_ACCESS_KEY',
    })
    return
  }

  const rangeHeader = req.headers.range ? String(req.headers.range) : undefined

  const command = new GetObjectCommand({
    Bucket: cfg.bucket,
    Key: key,
    ...(rangeHeader ? { Range: rangeHeader } : {}),
  })

  try {
    const client = getS3Client(cfg.region)
    const out = await client.send(command)

    const status = out.StatusCode === 206 ? 206 : 200
    res.status(status)

    const ct = out.ContentType || guessContentType(key)
    res.setHeader('Content-Type', ct)
    res.setHeader('Accept-Ranges', 'bytes')
    if (out.ContentLength != null) {
      res.setHeader('Content-Length', String(out.ContentLength))
    }
    if (out.ContentRange) {
      res.setHeader('Content-Range', out.ContentRange)
    }
    if (out.ETag) {
      res.setHeader('ETag', out.ETag)
    }
    res.setHeader('Cache-Control', 'public, max-age=120')
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')

    if (!out.Body) {
      console.error('[s3-media] Empty body for key:', key)
      res.status(502).json({ error: 'Empty response from S3' })
      return
    }

    await pipeline(out.Body, res)
  } catch (err) {
    console.error('[s3-media] GetObject failed:', key, err?.name || err?.Code, err?.message || err)

    if (isNotFoundError(err)) {
      if (!res.headersSent) {
        res.status(404).json({ error: 'Media not found', key })
      }
      return
    }

    if (!res.headersSent) {
      res.status(502).json({
        error: 'Failed to stream from S3',
        detail: String(err?.message ?? err),
      })
    }
  }
}

router.get(/.*/, async (req, res) => {
  const raw = String(req.path ?? '').replace(/^\/+/, '')
  let key
  try {
    key = decodeURIComponent(raw)
  } catch {
    res.status(400).json({ error: 'Invalid media path' })
    return
  }
  if (!isValidS3Key(key)) {
    res.status(400).json({ error: 'Invalid media path' })
    return
  }
  await streamObject(req, res, key)
})

export default router
