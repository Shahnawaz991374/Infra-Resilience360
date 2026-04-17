/**
 * Homepage configuration (MongoDB homepage_config + optional S3 media).
 */
import multer from 'multer'
import { HomepageConfig } from './models/HomepageConfig.js'
import { getMongoConnectionState, isMongoConnected } from './mongoConnection.mjs'
import { isS3CmsConfigured, normalizeS3ObjectKey, uploadBufferToS3 } from './s3CmsHelpers.mjs'

const safeString = (v) => String(v ?? '').trim()

export function getDefaultHomepageConfig() {
  const now = new Date().toISOString()
  return {
    type: 'homepage_config',
    backgroundImage: '',
    backgroundVideo: '',
    isVideoEnabled: false,
    colors: {
      primary: '#005f73',
      secondary: '#0a9396',
      text: '#0b1a2b',
    },
    text: {
      title: '',
      subtitle: '',
    },
    cards: [],
    updatedAt: now,
  }
}

function mergeColors(base, incoming) {
  const b = base?.colors || {}
  const i = incoming?.colors || {}
  return {
    primary: safeString(i.primary) || safeString(b.primary) || '#005f73',
    secondary: safeString(i.secondary) || safeString(b.secondary) || '#0a9396',
    text: safeString(i.text) || safeString(b.text) || '#0b1a2b',
  }
}

function mergeText(base, incoming) {
  const b = base?.text || {}
  const i = incoming?.text || {}
  return {
    title: i.title !== undefined ? safeString(i.title) : safeString(b.title),
    subtitle: i.subtitle !== undefined ? safeString(i.subtitle) : safeString(b.subtitle),
  }
}

function sanitizeCards(incoming) {
  if (!Array.isArray(incoming)) return []
  return incoming
    .map((c) => ({
      title: safeString(c?.title),
      color: safeString(c?.color),
      icon: safeString(c?.icon),
      route: safeString(c?.route),
      enabled: c?.enabled !== false,
    }))
    .filter((c) => c.route.length > 0)
}

function docToClient(doc) {
  if (!doc) return getDefaultHomepageConfig()
  const o = doc.toObject ? doc.toObject() : doc
  return {
    type: 'homepage_config',
    backgroundImage: safeString(o.backgroundImage),
    backgroundVideo: safeString(o.backgroundVideo),
    isVideoEnabled: Boolean(o.isVideoEnabled),
    colors: mergeColors(o, {}),
    text: mergeText(o, {}),
    cards: Array.isArray(o.cards) ? o.cards.map((c) => ({ ...c, enabled: c.enabled !== false })) : [],
    updatedAt: o.updatedAt ? new Date(o.updatedAt).toISOString() : new Date().toISOString(),
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 120 * 1024 * 1024 },
})

export function registerHomepageConfigRoutes(app, { requireAdminSession }) {
  const maybeMultipart = (req, res, next) => {
    const ct = String(req.headers['content-type'] || '')
    if (ct.includes('multipart/form-data')) {
      return upload.any()(req, res, next)
    }
    return next()
  }

  app.get('/api/homepage-config', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    try {
      if (!isMongoConnected()) {
        console.info('[homepage-config] GET: Mongo unavailable — default payload')
        return res.json(getDefaultHomepageConfig())
      }
      const doc = await HomepageConfig.findOne({ docKey: 'singleton' }).lean().exec()
      if (!doc) {
        return res.json(getDefaultHomepageConfig())
      }
      return res.json(docToClient(doc))
    } catch (e) {
      console.error('[homepage-config] GET failed:', e)
      return res.json(getDefaultHomepageConfig())
    }
  })

  app.post(
    '/api/admin/homepage-config',
    maybeMultipart,
    async (req, res) => {
      const session = requireAdminSession(req, res)
      if (!session) return

      if (!isMongoConnected()) {
        console.error('[homepage-config] POST: Mongo unavailable', getMongoConnectionState())
        return res.status(503).json({ error: 'MongoDB is not connected.' })
      }

      let body = {}
      try {
        const raw = req.body
        if (typeof raw?.config === 'string' && raw.config.trim()) {
          body = JSON.parse(raw.config)
        } else if (raw && typeof raw === 'object') {
          body = raw
        }
      } catch (e) {
        return res.status(400).json({ error: 'Invalid JSON in request body.' })
      }

      const files = Array.isArray(req.files) ? req.files : []
      const byField = (name) => files.find((f) => f.fieldname === name)

      try {
        const existing = await HomepageConfig.findOne({ docKey: 'singleton' }).exec()
        const base = existing ? existing.toObject() : getDefaultHomepageConfig()

        let backgroundImage =
          body.backgroundImage !== undefined ? safeString(body.backgroundImage) : safeString(base.backgroundImage)
        let backgroundVideo =
          body.backgroundVideo !== undefined ? safeString(body.backgroundVideo) : safeString(base.backgroundVideo)

        const imgFile = byField('backgroundImage')
        const vidFile = byField('backgroundVideo')

        if (imgFile?.buffer?.length) {
          if (!isS3CmsConfigured()) {
            return res.status(503).json({ error: 'S3 is not configured; cannot upload background image.' })
          }
          const ext = guessExt(imgFile.originalname, imgFile.mimetype, 'png')
          const key = normalizeS3ObjectKey(`homepage/background-image-${Date.now()}.${ext}`)
          backgroundImage = await uploadBufferToS3({
            key,
            buffer: imgFile.buffer,
            contentType: imgFile.mimetype || 'image/png',
          })
        }

        if (vidFile?.buffer?.length) {
          if (!isS3CmsConfigured()) {
            return res.status(503).json({ error: 'S3 is not configured; cannot upload background video.' })
          }
          const ext = guessExt(vidFile.originalname, vidFile.mimetype, 'mp4')
          const key = normalizeS3ObjectKey(`homepage/background-video-${Date.now()}.${ext}`)
          backgroundVideo = await uploadBufferToS3({
            key,
            buffer: vidFile.buffer,
            contentType: vidFile.mimetype || 'video/mp4',
          })
        }

        const cardsSource = body.cards !== undefined ? body.cards : base.cards
        let cards = sanitizeCards(cardsSource)

        for (let i = 0; i < cards.length; i += 1) {
          const f = byField(`cardIcon_${i}`)
          if (f?.buffer?.length) {
            if (!isS3CmsConfigured()) {
              return res.status(503).json({ error: 'S3 is not configured; cannot upload card icon.' })
            }
            const ext = guessExt(f.originalname, f.mimetype, 'png')
            const key = normalizeS3ObjectKey(`homepage/card-icon-${i}-${Date.now()}.${ext}`)
            cards[i].icon = await uploadBufferToS3({
              key,
              buffer: f.buffer,
              contentType: f.mimetype || 'image/png',
            })
          }
        }

        const next = {
          docKey: 'singleton',
          type: 'homepage_config',
          backgroundImage,
          backgroundVideo,
          isVideoEnabled: body.isVideoEnabled !== undefined ? Boolean(body.isVideoEnabled) : Boolean(base.isVideoEnabled),
          colors: mergeColors(base, body),
          text: mergeText(base, body),
          cards,
        }

        const saved = await HomepageConfig.findOneAndUpdate(
          { docKey: 'singleton' },
          { $set: next },
          { upsert: true, new: true, runValidators: true },
        ).exec()

        return res.json(docToClient(saved))
      } catch (e) {
        console.error('[homepage-config] POST failed:', e)
        return res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to save homepage config.' })
      }
    },
  )
}

function guessExt(originalName, mime, fallback) {
  const base = String(originalName || '').split(/[/\\]/).pop() || ''
  const dot = base.lastIndexOf('.')
  if (dot >= 0) {
    const ext = base.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, '')
    if (ext.length <= 8) return ext || fallback
  }
  const m = String(mime || '').toLowerCase()
  if (m.includes('png')) return 'png'
  if (m.includes('jpeg') || m.includes('jpg')) return 'jpg'
  if (m.includes('webp')) return 'webp'
  if (m.includes('mp4')) return 'mp4'
  if (m.includes('webm')) return 'webm'
  return fallback
}
