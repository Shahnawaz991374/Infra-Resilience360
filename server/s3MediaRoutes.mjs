/**
 * S3 media streaming: GET /api/media/s3/* → object key = decoded path after /api/media/s3/
 * Examples:
 * - For disaster dashboard/Cold wave/Video.mp4
 * - learn/flood-protection.mp4
 * Requires: S3_MEDIA_BUCKET, AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY
 */
import { GetObjectCommand } from '@aws-sdk/client-s3'
import express from 'express'
import { pipeline } from 'node:stream/promises'
import { Content } from './models/Content.js'
import { isMongoConnected } from './mongoConnection.mjs'
import { getS3Client, normalizeS3ObjectKey } from './s3CmsHelpers.mjs'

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

const isNotFoundError = (err) =>
  err?.name === 'NoSuchKey' ||
  err?.Code === 'NoSuchKey' ||
  err?.Code === 'NotFound' ||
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

async function resolveCanonicalKeyForStream(rawKey) {
  const normalizedRequest = normalizeS3ObjectKey(rawKey)
  if (!isMongoConnected()) {
    return normalizedRequest
  }
  try {
    const doc = await Content.findOne({
      $or: [{ s3KeyNormalized: normalizedRequest }, { s3Key: normalizedRequest }],
    })
      .select('s3Key')
      .lean()
    if (doc?.s3Key) {
      return normalizeS3ObjectKey(doc.s3Key)
    }
  } catch (err) {
    console.error('[s3-media] MongoDB key lookup failed:', err)
  }
  return normalizedRequest
}

async function streamObject(req, res, key) {
  const safeKey = await resolveCanonicalKeyForStream(key)
  console.log('🔑 Requested Key:', req?.params?.key ?? key)
  console.log('🔑 Normalized Key:', safeKey)
  console.log('Streaming:', safeKey)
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
    Key: safeKey,
    ...(rangeHeader ? { Range: rangeHeader } : {}),
  })

  try {
    console.log('🚀 S3 REQUEST:', {
      key: safeKey,
      bucket: cfg.bucket,
      region: process.env.AWS_REGION,
    })
    const s3 = getS3Client()
    const out = await s3.send(command)

    const status = out.StatusCode === 206 ? 206 : 200
    res.status(status)

    const ct = out.ContentType || guessContentType(safeKey)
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
      console.error('[s3-media] Empty body for key:', safeKey)
      if (!res.headersSent) {
        res.status(502).json({ error: 'Empty response from S3', key: safeKey })
      }
      return
    }

    await pipeline(out.Body, res)
  } catch (err) {
    console.error('❌ S3 STREAM ERROR FULL:', {
      message: err.message,
      name: err.name,
      code: err.code,
      key: safeKey,
      region: process.env.AWS_REGION,
      bucket: process.env.S3_MEDIA_BUCKET,
    })

    if (err.$metadata) {
      console.error('📦 AWS METADATA:', err.$metadata)
    }

    if (isNotFoundError(err)) {
      if (!res.headersSent) {
        res.status(404).json({ error: 'Media not found', key: safeKey })
      }
      return
    }

    const status = err?.$metadata?.httpStatusCode
    const isClientError = status === 403 || status === 400

    if (!res.headersSent) {
      if (isClientError) {
        res.status(status).json({
          error: 'S3 request rejected',
          detail: String(err?.message ?? err),
          key: safeKey,
        })
        return
      }
      res.status(502).json({
        error: 'Failed to stream from S3',
        detail: String(err?.message ?? err),
        key: safeKey,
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
