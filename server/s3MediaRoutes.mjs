/**
 * S3 media delivery: GET /api/media/s3/* → object key = decoded path after /api/media/s3/
 * Examples:
 * - learn-and-train/card/video.mp4
 * Requires: S3_MEDIA_BUCKET, AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY
 *
 * GET: explicit HTTP Range handling (206 + Content-Range) for HTML5 video.
 * HEAD / OPTIONS: metadata and CORS for <video> / cross-origin playback.
 */
import { GetObjectCommand, HeadObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3'
import express from 'express'
import { Readable } from 'node:stream'
import { Content } from './models/Content.js'
import { CmsMediaLibrary } from './models/CmsMediaLibrary.js'
import { isMongoConnected } from './mongoConnection.mjs'
import { getS3Client, normalizeS3ObjectKey } from './s3CmsHelpers.mjs'

const router = express.Router()
console.log('✅ S3 media route: Range-capable streaming (explicit 206 + Content-Range)')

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

/**
 * Normalize S3 GetObject Body to a Node.js Readable for pipe().
 * @param {import('@aws-sdk/client-s3').GetObjectCommandOutput['Body']} stream
 */
function asNodeReadable(stream) {
  if (!stream) return null
  if (typeof stream.pipe === 'function') return stream
  try {
    return Readable.from(stream)
  } catch {
    /* fall through */
  }
  if (typeof stream.transformToWebStream === 'function') {
    try {
      return Readable.fromWeb(stream.transformToWebStream())
    } catch {
      /* ignore */
    }
  }
  return null
}

/**
 * Resolve object key: exact Head first, Mongo hint, then list learn-and-train/ by filename suffix.
 */
async function resolveCanonicalKeyForStream(s3, bucket, rawKey) {
  const key = normalizeS3ObjectKey(rawKey)
  console.log('REQUESTED KEY:', key)

  try {
    await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }))
    return key
  } catch {
    /* try fallbacks */
  }

  const basename = key.split('/').pop() || ''
  if (basename && isMongoConnected()) {
    try {
      const esc = basename.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const doc = await CmsMediaLibrary.findOne({
        section: 'learn',
        type: 'video',
        $or: [
          { s3Key: { $regex: `${esc}$`, $options: 'i' } },
          { url: { $regex: esc, $options: 'i' } },
          { fileName: { $regex: esc, $options: 'i' } },
        ],
      })
        .select('s3Key')
        .lean()
        .exec()
      const cmsKey = doc?.s3Key ? normalizeS3ObjectKey(doc.s3Key) : ''
      if (cmsKey) {
        try {
          await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: cmsKey }))
          console.log('Resolved via Mongo:', cmsKey)
          return cmsKey
        } catch {
          /* continue */
        }
      }
    } catch (err) {
      console.error('[s3-media] CmsMediaLibrary key lookup failed:', err)
    }
  }

  if (isMongoConnected()) {
    try {
      const doc = await Content.findOne({
        $or: [{ s3KeyNormalized: key }, { s3Key: key }],
      })
        .select('s3Key')
        .lean()
      const mk = doc?.s3Key ? normalizeS3ObjectKey(doc.s3Key) : ''
      if (mk && mk !== key) {
        try {
          await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: mk }))
          console.log('Resolved key:', mk)
          return mk
        } catch {
          /* continue to list */
        }
      }
    } catch (err) {
      console.error('[s3-media] MongoDB key lookup failed:', err)
    }
  }

  const fileName = key.split('/').pop()
  if (!fileName) {
    throw new Error(`S3 key not found: ${key}`)
  }

  const fileNameLower = fileName.toLowerCase()
  let continuationToken
  /** @type {{ Key?: string } | undefined} */
  let match
  do {
    const list = await s3.send(
      new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: 'learn-and-train/',
        ContinuationToken: continuationToken,
      }),
    )
    match = list.Contents?.find(
      (obj) => obj.Key && obj.Key.toLowerCase().endsWith(fileNameLower),
    )
    if (match?.Key) break
    continuationToken = list.IsTruncated ? list.NextContinuationToken : undefined
  } while (continuationToken)

  if (match?.Key) {
    console.log('Resolved key:', match.Key)
    return match.Key
  }

  throw new Error(`S3 key not found: ${key}`)
}

/**
 * Parse first Range spec; supports bytes=start-end, bytes=start-, bytes=-suffix
 * @returns {{ start: number, end: number } | null} null = unsatisfiable / invalid
 */
function parseByteRange(rangeHeader, fileSize) {
  const raw = String(rangeHeader ?? '').trim()
  if (!raw || !/^bytes=/i.test(raw)) return null
  const firstSpec = raw.replace(/^bytes=/i, '').split(',')[0].trim()
  const [a, b] = firstSpec.split('-', 2)

  if (firstSpec.startsWith('-')) {
    const suffix = parseInt(firstSpec.slice(1), 10)
    if (!Number.isFinite(suffix) || suffix <= 0) return null
    const start = Math.max(0, fileSize - suffix)
    return { start, end: fileSize - 1 }
  }

  const start = a === '' ? 0 : parseInt(a, 10)
  const endRaw = b === '' || b === undefined ? fileSize - 1 : parseInt(b, 10)
  if (!Number.isFinite(start) || !Number.isFinite(endRaw)) return null
  const end = Math.min(endRaw, fileSize - 1)
  if (start < 0 || start >= fileSize || end < start) return null
  return { start, end }
}

async function streamObject(req, res, key) {
  setS3MediaCorsHeaders(res)
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')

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

  const bucket = cfg.bucket
  const s3 = getS3Client()

  let safeKey
  try {
    safeKey = await resolveCanonicalKeyForStream(s3, bucket, key)
  } catch (err) {
    console.error('[s3-media] key resolution failed:', err?.message || err)
    if (!res.headersSent) {
      res.status(404).json({ error: 'Media not found', key })
    }
    return
  }

  const range = req.headers.range ? String(req.headers.range).trim() : undefined
  const isHead = req.method === 'HEAD'

  /** HEAD without Range: metadata only */
  if (isHead && !range) {
    try {
      const headResp = await s3.send(
        new HeadObjectCommand({
          Bucket: bucket,
          Key: safeKey,
        }),
      )
      res.status(200)
      res.setHeader('Content-Type', headResp.ContentType || guessContentType(safeKey))
      res.setHeader('Accept-Ranges', 'bytes')
      if (headResp.ETag) res.setHeader('ETag', headResp.ETag)
      res.setHeader('Cache-Control', headResp.CacheControl || 'public, max-age=31536000')
      if (Number.isFinite(headResp.ContentLength)) {
        res.setHeader('Content-Length', String(headResp.ContentLength))
      }
      console.info('[s3-media] HEAD (metadata only)', { key: safeKey })
      return res.end()
    } catch (err) {
      console.error('❌ S3 HEAD ERROR:', err)
      if (isNotFoundError(err)) {
        if (!res.headersSent) res.status(404).json({ error: 'Media not found', key: safeKey })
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

  if (req.method !== 'GET' && !(isHead && range)) {
    return res.status(405).setHeader('Allow', 'GET, HEAD, OPTIONS').end()
  }

  try {
    const head = await s3.send(
      new HeadObjectCommand({
        Bucket: bucket,
        Key: safeKey,
      }),
    )

    const fileSize = head.ContentLength
    if (!Number.isFinite(fileSize) || fileSize <= 0) {
      if (!res.headersSent) res.status(404).json({ error: 'Media not found', key: safeKey })
      return
    }

    const contentType = head.ContentType || guessContentType(safeKey)
    res.setHeader('Accept-Ranges', 'bytes')

    if (!range) {
      const data = await s3.send(
        new GetObjectCommand({
          Bucket: bucket,
          Key: safeKey,
        }),
      )

      const bodyStream = asNodeReadable(data.Body)
      if (!bodyStream) {
        if (!res.headersSent) res.status(502).json({ error: 'Unsupported S3 body type', key: safeKey })
        return
      }

      const headers200 = {
        'Content-Length': String(fileSize),
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
      }
      if (head.ETag) headers200.ETag = head.ETag
      res.writeHead(200, headers200)
      bodyStream.pipe(res)
      return
    }

    const parsed = parseByteRange(range, fileSize)
    if (!parsed) {
      if (!res.headersSent) {
        res.status(416)
        res.setHeader('Content-Range', `bytes */${fileSize}`)
        res.end()
      }
      return
    }

    const { start, end } = parsed
    const chunkSize = end - start + 1

    if (isHead) {
      const headers206h = {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Content-Length': String(chunkSize),
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
      }
      if (head.ETag) headers206h.ETag = head.ETag
      res.writeHead(206, headers206h)
      return res.end()
    }

    const data = await s3.send(
      new GetObjectCommand({
        Bucket: bucket,
        Key: safeKey,
        Range: `bytes=${start}-${end}`,
      }),
    )

    const bodyStream = asNodeReadable(data.Body)
    if (!bodyStream) {
      if (!res.headersSent) res.status(502).json({ error: 'Unsupported S3 body type', key: safeKey })
      return
    }

    const headers206 = {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Content-Length': String(chunkSize),
      'Content-Type': data.ContentType || contentType,
      'Accept-Ranges': 'bytes',
    }
    if (head.ETag) headers206.ETag = head.ETag
    res.writeHead(206, headers206)

    bodyStream.pipe(res)
  } catch (err) {
    console.error('STREAM ERROR:', err)
    if (isNotFoundError(err)) {
      if (!res.headersSent) res.status(404).json({ error: 'Media not found', key: safeKey })
      return
    }
    if (err?.$metadata?.httpStatusCode === 416) {
      try {
        const h = await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: safeKey }))
        const fsz = h.ContentLength ?? 0
        if (!res.headersSent) {
          res.status(416)
          res.setHeader('Content-Range', `bytes */${fsz}`)
          res.end()
        }
      } catch {
        if (!res.headersSent) res.status(500).send('Video streaming failed')
      }
      return
    }
    if (!res.headersSent) {
      res.status(500).send('Video streaming failed')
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

  key = String(key).replace(/^(learn-and-train\/)+/i, 'learn-and-train/')

  console.log('[s3-media] cleaned S3 key:', key)

  if (!isValidS3Key(key)) {
    res.status(400).json({ error: 'Invalid media path' })
    return
  }
  await streamObject(req, res, key)
})

export default router
