/**
 * S3 media delivery: GET /api/media/s3/* → object key = decoded path after /api/media/s3/
 * Examples:
 * - For disaster dashboard/Cold wave/Video.mp4
 * - learn/flood-protection.mp4
 * Requires: S3_MEDIA_BUCKET, AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY
 *
 * Supports HTTP Range (206 + Content-Range), HEAD, OPTIONS, and CORS for <video> playback.
 */
import { GetObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3'
import express from 'express'
import { Readable, Writable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { Content } from './models/Content.js'
import { isMongoConnected } from './mongoConnection.mjs'
import { getS3Client, normalizeS3ObjectKey } from './s3CmsHelpers.mjs'

const router = express.Router()
console.log('✅ S3 media route: Range-capable streaming (no full-file buffer)')

const normalize = (v) => String(v ?? '').trim().replace(/^['"]|['"]$/g, '')

function setS3MediaCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Origin, X-Requested-With, Content-Type, Accept, Range',
  )
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS')
}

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

function isRangeNotSatisfiable(err) {
  return err?.$metadata?.httpStatusCode === 416
}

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

/** Parse `bytes=start-end` for logs only; S3 receives the raw Range header. */
function parseRangeForLog(rangeHeader) {
  const raw = String(rangeHeader ?? '').trim()
  if (!raw || !/^bytes=/i.test(raw)) return { raw: raw || null, start: null, end: null, suffix: null }
  const spec = raw.replace(/^bytes=/i, '').trim()
  const [first] = spec.split(',', 1)
  if (first.startsWith('-')) {
    const n = parseInt(first.slice(1), 10)
    return { raw, start: null, end: null, suffix: Number.isFinite(n) ? n : null }
  }
  const [a, b] = first.split('-', 2)
  const start = a === '' ? null : parseInt(a, 10)
  const end = b === '' ? null : parseInt(b, 10)
  return {
    raw,
    start: start !== null && Number.isFinite(start) ? start : null,
    end: end !== null && Number.isFinite(end) ? end : null,
    suffix: null,
  }
}

/**
 * Normalize S3 GetObject Body to a Node.js Readable for piping.
 * @param {import('@aws-sdk/client-s3').GetObjectCommandOutput['Body']} body
 */
function asNodeReadable(body) {
  if (!body) return null
  if (typeof body.pipe === 'function') return body
  if (typeof body.transformToWebStream === 'function') {
    try {
      return Readable.fromWeb(body.transformToWebStream())
    } catch {
      /* fall through */
    }
  }
  if (typeof body[Symbol.asyncIterator] === 'function') {
    return Readable.from(body)
  }
  return null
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
  setS3MediaCorsHeaders(res)

  const safeKey = await resolveCanonicalKeyForStream(key)
  const cfg = getRequiredConfig()
  if (!isConfigComplete(cfg)) {
    console.error('❌ S3 ERROR:', {
      message: 'S3 media is not configured on the server',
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

  const range = req.headers.range ? String(req.headers.range).trim() : undefined
  const rangeParsed = range ? parseRangeForLog(range) : null
  const isHead = req.method === 'HEAD'
  const s3 = getS3Client()

  /** HEAD without Range: metadata only, no object body transfer. */
  if (isHead && !range) {
    try {
      const headResp = await s3.send(
        new HeadObjectCommand({
          Bucket: cfg.bucket,
          Key: safeKey,
        }),
      )
      res.status(200)
      res.setHeader('Content-Type', headResp.ContentType || guessContentType(safeKey))
      res.setHeader('Accept-Ranges', 'bytes')
      if (headResp.ETag) {
        res.setHeader('ETag', headResp.ETag)
      }
      if (headResp.CacheControl) {
        res.setHeader('Cache-Control', headResp.CacheControl)
      } else {
        res.setHeader('Cache-Control', 'public, max-age=31536000')
      }
      if (Number.isFinite(headResp.ContentLength)) {
        res.setHeader('Content-Length', String(headResp.ContentLength))
      }
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')
      console.info('[s3-media] HEAD (metadata only)', { key: safeKey })
      return res.end()
    } catch (err) {
      console.error('❌ S3 HEAD ERROR:', err)
      if (isNotFoundError(err)) {
        if (!res.headersSent) {
          res.status(404).json({ error: 'Media not found', key: safeKey })
        }
        return
      }
      if (!res.headersSent) {
        res.status(500).json({
          error: 'Failed to head object in S3',
          detail: String(err?.message ?? err),
          key: safeKey,
        })
      }
      return
    }
  }

  const command = new GetObjectCommand({
    Bucket: cfg.bucket,
    Key: safeKey,
    ...(range ? { Range: range } : {}),
  })

  try {
    const response = await s3.send(command)

    if (!response.Body) {
      console.error('❌ S3 ERROR:', { message: 'Empty response from S3', key: safeKey })
      if (!res.headersSent) {
        res.status(502).json({ error: 'Empty response from S3', key: safeKey })
      }
      return
    }

    const bodyStream = asNodeReadable(response.Body)
    if (!bodyStream) {
      console.error('❌ S3 ERROR:', { message: 'S3 Body is not a readable stream', key: safeKey })
      if (!res.headersSent) {
        res.status(502).json({ error: 'Unsupported S3 body type', key: safeKey })
      }
      return
    }

    if (range) {
      res.status(206)
    } else {
      res.status(200)
    }

    res.setHeader('Content-Type', response.ContentType || guessContentType(safeKey))
    res.setHeader('Accept-Ranges', 'bytes')
    if (response.ETag) {
      res.setHeader('ETag', response.ETag)
    }
    if (response.CacheControl) {
      res.setHeader('Cache-Control', response.CacheControl)
    } else {
      res.setHeader('Cache-Control', 'public, max-age=31536000')
    }
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')

    if (range) {
      if (response.ContentRange) {
        res.setHeader('Content-Range', response.ContentRange)
      } else {
        console.warn('[s3-media] Range requested but S3 did not return Content-Range', { key: safeKey })
      }
      if (Number.isFinite(response.ContentLength)) {
        res.setHeader('Content-Length', String(response.ContentLength))
      }
    } else {
      if (Number.isFinite(response.ContentLength)) {
        res.setHeader('Content-Length', String(response.ContentLength))
      }
    }

    const statusSent = range ? 206 : 200
    console.info('[s3-media] stream start', {
      key: safeKey,
      method: req.method,
      requestedRange: range || '(none — full object)',
      rangeParsed,
      status: statusSent,
      chunkBytes: response.ContentLength,
      contentRange: response.ContentRange || null,
    })

    if (isHead) {
      const discard = new Writable({
        write(_chunk, _encoding, callback) {
          callback()
        },
      })
      try {
        await pipeline(bodyStream, discard)
      } catch (pipeErr) {
        if (res.headersSent && (pipeErr?.code === 'ERR_STREAM_PREMATURE_CLOSE' || pipeErr?.code === 'ECONNRESET')) {
          console.warn('[s3-media] client closed connection (HEAD)', { key: safeKey })
          return
        }
        throw pipeErr
      }
      if (!res.writableEnded) {
        res.end()
      }
      console.info('[s3-media] HEAD done', { key: safeKey, status: statusSent })
      return
    }

    try {
      await pipeline(bodyStream, res)
    } catch (pipeErr) {
      if (res.headersSent && (pipeErr?.code === 'ERR_STREAM_PREMATURE_CLOSE' || pipeErr?.code === 'ECONNRESET')) {
        console.warn('[s3-media] client closed connection', { key: safeKey })
        return
      }
      console.error('[s3-media] pipeline error', { key: safeKey, err: pipeErr })
      throw pipeErr
    }

    console.info('[s3-media] stream done', {
      key: safeKey,
      requestedRange: range || '(full object)',
      status: statusSent,
    })
  } catch (err) {
    console.error('❌ S3 ERROR:', err)

    if (isNotFoundError(err)) {
      if (!res.headersSent) {
        res.status(404).json({ error: 'Media not found', key: safeKey })
      }
      return
    }

    if (isRangeNotSatisfiable(err)) {
      if (!res.headersSent) {
        res.status(416)
        res.end()
      }
      return
    }

    if (!res.headersSent) {
      res.status(500).json({
        error: 'Failed to stream from S3',
        detail: String(err?.message ?? err),
        key: safeKey,
      })
    }
  }
}

router.all(/^\/(.+)$/, async (req, res) => {
  setS3MediaCorsHeaders(res)

  if (req.method === 'OPTIONS') {
    return res.status(200).end()
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return res.status(405).setHeader('Allow', 'GET, HEAD, OPTIONS').end()
  }

  const rawPath = String(req.params?.[0] ?? '')
  console.log('[s3-media] requested path param:', rawPath)

  const cleanPath = rawPath.split('?')[0].split('#')[0]
  if (!cleanPath) {
    res.status(400).json({ error: 'Invalid media path' })
    return
  }

  let key
  try {
    key = decodeURIComponent(cleanPath)
  } catch {
    res.status(400).json({ error: 'Invalid media path' })
    return
  }

  /** Collapse accidental repeated `learn-and-train/` prefix (never prepend another). */
  key = String(key).replace(/^(learn-and-train\/)+/i, 'learn-and-train/')

  console.log('[s3-media] cleaned S3 key:', key)

  if (!isValidS3Key(key)) {
    res.status(400).json({ error: 'Invalid media path' })
    return
  }
  await streamObject(req, res, key)
})

export default router
