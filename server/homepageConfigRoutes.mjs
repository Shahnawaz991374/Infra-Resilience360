/**
 * Homepage configuration (MongoDB homepage_config + optional S3 media).
 * Static migration baseline: `src/data/homepageStaticDefaults.json`
 */
import multer from 'multer'
import { HomepageConfig } from './models/HomepageConfig.js'
import { getMongoConnectionState, isMongoConnected } from './mongoConnection.mjs'
import { isS3CmsConfigured, normalizeS3ObjectKey, uploadBufferToS3 } from './s3CmsHelpers.mjs'
import { getHomepageDefaultsForInsert, loadHomepageStaticDefaults } from './homepageStaticDefaults.mjs'

const safeString = (v) => String(v ?? '').trim()

function clamp01(v) {
  const n = Number(v)
  if (!Number.isFinite(n)) return 1
  return Math.min(1, Math.max(0, n))
}

function normCardSize(v) {
  const s = safeString(v).toLowerCase()
  if (s === 'small' || s === 'sm') return 'small'
  if (s === 'large' || s === 'lg') return 'large'
  return 'medium'
}

function clampRadius(v) {
  const n = Number(v)
  if (!Number.isFinite(n) || n <= 0) return undefined
  return Math.min(48, Math.max(1, Math.round(n)))
}

function sanitizeCards(incoming) {
  if (!Array.isArray(incoming)) return []
  return incoming
    .map((c) => {
      const route = safeString(c?.route)
      const br = clampRadius(c?.borderRadius)
      const out = {
        id: safeString(c?.id) || route,
        title: safeString(c?.title),
        color: safeString(c?.color),
        icon: safeString(c?.icon),
        route,
        subtitle: safeString(c?.subtitle),
        textColor: safeString(c?.textColor),
        backgroundImage: safeString(c?.backgroundImage),
        transparency: clamp01(c?.transparency),
        size: normCardSize(c?.size),
        shadow: c?.shadow === false ? false : true,
        enabled: c?.enabled !== false,
      }
      if (br !== undefined) out.borderRadius = br
      return out
    })
    .filter((c) => c.route.length > 0)
}

/**
 * Public GET payload: merges DB with static defaults so the homepage never lacks cards/background.
 * Includes `staticSnapshot` for admin placeholders (hero defaults when DB text is empty).
 */
function mergePublicPayload(raw) {
  const d = loadHomepageStaticDefaults()
  const o = raw && typeof raw === 'object' ? raw : {}
  const cards =
    Array.isArray(o.cards) && o.cards.length > 0 ? sanitizeCards(o.cards) : sanitizeCards(d.cards)

  const titleDb = o.text && o.text.title !== undefined ? safeString(o.text.title) : ''
  const subtitleDb = o.text && o.text.subtitle !== undefined ? safeString(o.text.subtitle) : ''
  const snap = d.staticSnapshot || {}

  /** Resolved hero for display when DB omits copy (EN uses snapshot; Ur handled in app via i18n when text empty). */
  const hero = {
    title: titleDb || safeString(snap.heroTitle) || '',
    subtitle: subtitleDb || safeString(snap.heroSubtitle) || '',
  }

  return {
    type: 'homepage_config',
    backgroundImage: safeString(o.backgroundImage) || d.backgroundImage,
    backgroundVideo: safeString(o.backgroundVideo),
    isVideoEnabled: Boolean(o.isVideoEnabled),
    colors: {
      primary: safeString(o.colors?.primary) || d.colors.primary,
      secondary: safeString(o.colors?.secondary) || d.colors.secondary,
      text:
        o.colors && o.colors.text !== undefined && o.colors.text !== null
          ? safeString(o.colors.text)
          : d.colors.text,
    },
    text: {
      title: titleDb,
      subtitle: subtitleDb,
    },
    hero,
    cards,
    updatedAt: o.updatedAt ? new Date(o.updatedAt).toISOString() : new Date().toISOString(),
    staticSnapshot: d.staticSnapshot,
  }
}

/** Back-compat alias for callers expecting the old name. */
export function getDefaultHomepageConfig() {
  return mergePublicPayload(null)
}

function mergeColors(base, incoming) {
  const d = loadHomepageStaticDefaults()
  const b = base?.colors || {}
  const i = incoming?.colors || {}
  return {
    primary: safeString(i.primary) || safeString(b.primary) || d.colors.primary,
    secondary: safeString(i.secondary) || safeString(b.secondary) || d.colors.secondary,
    text:
      i.text !== undefined && i.text !== null ? safeString(i.text) : safeString(b.text) || '',
  }
}

function mergeText(base, incoming) {
  const b = base?.text || {}
  const i = incoming?.text || {}
  const h = incoming?.hero && typeof incoming.hero === 'object' ? incoming.hero : {}
  return {
    title:
      h.title !== undefined
        ? safeString(h.title)
        : i.title !== undefined
          ? safeString(i.title)
          : safeString(b.title),
    subtitle:
      h.subtitle !== undefined
        ? safeString(h.subtitle)
        : i.subtitle !== undefined
          ? safeString(i.subtitle)
          : safeString(b.subtitle),
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 120 * 1024 * 1024 },
})

async function ensureHomepageSingletonSeeded() {
  const existing = await HomepageConfig.findOne({ docKey: 'singleton' }).lean().exec()
  if (existing) return existing
  try {
    const insert = getHomepageDefaultsForInsert()
    await HomepageConfig.create({
      docKey: 'singleton',
      ...insert,
    })
  } catch (e) {
    if (e?.code !== 11000) {
      console.error('[homepage-config] seed create failed:', e)
    }
  }
  return HomepageConfig.findOne({ docKey: 'singleton' }).lean().exec()
}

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
        console.info('[homepage-config] GET: Mongo unavailable — merged static defaults')
        return res.json(mergePublicPayload(null))
      }
      await ensureHomepageSingletonSeeded()
      const doc = await HomepageConfig.findOne({ docKey: 'singleton' }).lean().exec()
      return res.json(mergePublicPayload(doc))
    } catch (e) {
      console.error('[homepage-config] GET failed:', e)
      return res.json(mergePublicPayload(null))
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
        const base = existing ? existing.toObject() : getHomepageDefaultsForInsert()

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

        const rawBodyCards = Array.isArray(body.cards) ? body.cards : []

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
          } else if (rawBodyCards[i] && Object.prototype.hasOwnProperty.call(rawBodyCards[i], 'icon')) {
            cards[i].icon = safeString(rawBodyCards[i].icon)
          }

          const bgf = byField(`cardBackground_${i}`)
          if (bgf?.buffer?.length) {
            if (!isS3CmsConfigured()) {
              return res.status(503).json({ error: 'S3 is not configured; cannot upload card background image.' })
            }
            const ext = guessExt(bgf.originalname, bgf.mimetype, 'jpg')
            const key = normalizeS3ObjectKey(`homepage/card-bg-${i}-${Date.now()}.${ext}`)
            cards[i].backgroundImage = await uploadBufferToS3({
              key,
              buffer: bgf.buffer,
              contentType: bgf.mimetype || 'image/jpeg',
            })
          } else if (rawBodyCards[i] && Object.prototype.hasOwnProperty.call(rawBodyCards[i], 'backgroundImage')) {
            cards[i].backgroundImage = safeString(rawBodyCards[i].backgroundImage)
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

        return res.json(mergePublicPayload(saved.toObject ? saved.toObject() : saved))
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
