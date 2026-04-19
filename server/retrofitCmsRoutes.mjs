/**
 * Retrofit Guide CMS: MongoDB + optional S3 for section media.
 */
import multer from 'multer'
import { RetrofitCmsConfig } from './models/RetrofitCmsConfig.js'
import { getMongoConnectionState, isMongoConnected } from './mongoConnection.mjs'
import { isS3CmsConfigured, normalizeS3ObjectKey, uploadBufferToS3 } from './s3CmsHelpers.mjs'
import { getRetrofitCmsDefaultsForInsert, loadRetrofitCmsStaticDefaults } from './retrofitCmsStaticDefaults.mjs'
import { bustS3UrlsInJson } from './cmsMediaLibraryHelpers.mjs'

const safeString = (v) => String(v ?? '').trim()

function clamp01(v) {
  const n = Number(v)
  if (!Number.isFinite(n)) return 1
  return Math.min(1, Math.max(0, n))
}

function mergeTextOverrides(base, incoming) {
  const b = base && typeof base === 'object' ? base : {}
  const i = incoming && typeof incoming === 'object' ? incoming : {}
  return { ...b, ...i }
}

function sanitizePages(incoming) {
  if (!Array.isArray(incoming)) return []
  return incoming
    .map((p) => ({
      pageId: safeString(p?.pageId),
      order: Number.isFinite(Number(p?.order)) ? Number(p.order) : 0,
      content: p?.content && typeof p.content === 'object' ? p.content : {},
      styles: p?.styles && typeof p.styles === 'object' ? p.styles : {},
    }))
    .filter((p) => p.pageId.length > 0)
}

function mergePublicPayload(raw) {
  const d = loadRetrofitCmsStaticDefaults()
  const o = raw && typeof raw === 'object' ? raw : {}

  const pages =
    Array.isArray(o.pages) && o.pages.length > 0 ? sanitizePages(o.pages) : sanitizePages(d.pages)

  const textOverrides = {
    en: mergeTextOverrides(d.textOverrides?.en, o.textOverrides?.en),
    ur: mergeTextOverrides(d.textOverrides?.ur, o.textOverrides?.ur),
  }

  const gs = o.globalStyles && typeof o.globalStyles === 'object' ? o.globalStyles : {}
  const dg = d.globalStyles && typeof d.globalStyles === 'object' ? d.globalStyles : {}

  const globalStyles = {
    backgroundColor: safeString(gs.backgroundColor ?? dg.backgroundColor),
    backgroundImage: safeString(gs.backgroundImage ?? dg.backgroundImage),
    backgroundVideo: safeString(gs.backgroundVideo ?? dg.backgroundVideo),
    isVideoEnabled: Boolean(gs.isVideoEnabled ?? dg.isVideoEnabled),
    textColor: safeString(gs.textColor ?? dg.textColor),
    transparency: clamp01(gs.transparency !== undefined ? gs.transparency : dg.transparency),
  }

  return {
    type: 'retrofit_cms',
    section: 'retrofit',
    pages,
    textOverrides,
    globalStyles,
    updatedAt: o.updatedAt ? new Date(o.updatedAt).toISOString() : new Date().toISOString(),
  }
}

async function ensureRetrofitCmsSeeded() {
  const existing = await RetrofitCmsConfig.findOne({ docKey: 'singleton' }).lean().exec()
  if (existing) return existing
  try {
    const insert = getRetrofitCmsDefaultsForInsert()
    await RetrofitCmsConfig.create({
      docKey: 'singleton',
      ...insert,
    })
  } catch (e) {
    if (e?.code !== 11000) {
      console.error('[retrofit-cms] seed create failed:', e)
    }
  }
  return RetrofitCmsConfig.findOne({ docKey: 'singleton' }).lean().exec()
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 120 * 1024 * 1024 },
})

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

export function registerRetrofitCmsRoutes(app, { requireAdminSession }) {
  const maybeMultipart = (req, res, next) => {
    const ct = String(req.headers['content-type'] || '')
    if (ct.includes('multipart/form-data')) {
      return upload.any()(req, res, next)
    }
    return next()
  }

  app.get('/api/cms/retrofit', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    try {
      if (!isMongoConnected()) {
        return res.json(mergePublicPayload(null))
      }
      await ensureRetrofitCmsSeeded()
      const doc = await RetrofitCmsConfig.findOne({ docKey: 'singleton' }).lean().exec()
      const vTok = doc?.updatedAt ? new Date(doc.updatedAt).getTime() : Date.now()
      return res.json(bustS3UrlsInJson(mergePublicPayload(doc), vTok))
    } catch (e) {
      console.error('[retrofit-cms] GET failed:', e)
      return res.json(mergePublicPayload(null))
    }
  })

  app.post(
    '/api/admin/cms/retrofit',
    maybeMultipart,
    async (req, res) => {
      const session = requireAdminSession(req, res)
      if (!session) return

      if (!isMongoConnected()) {
        console.error('[retrofit-cms] POST: Mongo unavailable', getMongoConnectionState())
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
        const existing = await RetrofitCmsConfig.findOne({ docKey: 'singleton' }).exec()
        const base = existing ? existing.toObject() : getRetrofitCmsDefaultsForInsert()

        let backgroundImage = safeString(base.globalStyles?.backgroundImage)
        let backgroundVideo = safeString(base.globalStyles?.backgroundVideo)

        const imgFile = byField('globalBackgroundImage')
        const vidFile = byField('globalBackgroundVideo')

        if (imgFile?.buffer?.length) {
          if (!isS3CmsConfigured()) {
            return res.status(503).json({ error: 'S3 is not configured; cannot upload background image.' })
          }
          const ext = guessExt(imgFile.originalname, imgFile.mimetype, 'png')
          const key = normalizeS3ObjectKey(`retrofit-cms/bg-image-${Date.now()}.${ext}`)
          backgroundImage = await uploadBufferToS3({
            key,
            buffer: imgFile.buffer,
            contentType: imgFile.mimetype || 'image/png',
          })
        } else if (body.globalStyles && Object.prototype.hasOwnProperty.call(body.globalStyles, 'backgroundImage')) {
          backgroundImage = safeString(body.globalStyles.backgroundImage)
        }

        if (vidFile?.buffer?.length) {
          if (!isS3CmsConfigured()) {
            return res.status(503).json({ error: 'S3 is not configured; cannot upload background video.' })
          }
          const ext = guessExt(vidFile.originalname, vidFile.mimetype, 'mp4')
          const key = normalizeS3ObjectKey(`retrofit-cms/bg-video-${Date.now()}.${ext}`)
          backgroundVideo = await uploadBufferToS3({
            key,
            buffer: vidFile.buffer,
            contentType: vidFile.mimetype || 'video/mp4',
          })
        } else if (body.globalStyles && Object.prototype.hasOwnProperty.call(body.globalStyles, 'backgroundVideo')) {
          backgroundVideo = safeString(body.globalStyles.backgroundVideo)
        }

        const gsIn = body.globalStyles && typeof body.globalStyles === 'object' ? body.globalStyles : {}
        const globalStyles = {
          backgroundImage,
          backgroundVideo,
          backgroundColor: safeString(gsIn.backgroundColor ?? base.globalStyles?.backgroundColor),
          isVideoEnabled:
            gsIn.isVideoEnabled !== undefined ? Boolean(gsIn.isVideoEnabled) : Boolean(base.globalStyles?.isVideoEnabled),
          textColor: gsIn.textColor !== undefined ? safeString(gsIn.textColor) : safeString(base.globalStyles?.textColor),
          transparency: clamp01(gsIn.transparency !== undefined ? gsIn.transparency : base.globalStyles?.transparency),
        }

        let pages = body.pages !== undefined ? sanitizePages(body.pages) : sanitizePages(base.pages)
        pages = JSON.parse(JSON.stringify(pages))

        for (const f of files) {
          const field = String(f.fieldname || '')
          const mImg = /^elementImage__(.+)__(.+)$/.exec(field)
          const mVid = /^elementVideo__(.+)__(.+)$/.exec(field)
          const mAud = /^elementAudio__(.+)__(.+)$/.exec(field)
          if (!f.buffer?.length) continue
          if (!isS3CmsConfigured()) {
            return res.status(503).json({ error: 'S3 is not configured; cannot upload element media.' })
          }
          const applyUrl = async (pageId, elKey, kind) => {
            const pg = pages.find((p) => p.pageId === pageId)
            if (!pg) return
            if (!pg.content || typeof pg.content !== 'object') pg.content = {}
            const ext = guessExt(f.originalname, f.mimetype, kind === 'image' ? 'png' : kind === 'video' ? 'mp4' : 'mp3')
            const safeKey = `${pageId}-${elKey}`.replace(/[^a-z0-9_-]/gi, '_')
            const key = normalizeS3ObjectKey(`retrofit-cms/el-${kind}-${safeKey}-${Date.now()}.${ext}`)
            const url = await uploadBufferToS3({
              key,
              buffer: f.buffer,
              contentType: f.mimetype || (kind === 'image' ? 'image/png' : kind === 'video' ? 'video/mp4' : 'audio/mpeg'),
            })
            if (kind === 'image') {
              if (!pg.content.images || typeof pg.content.images !== 'object') pg.content.images = {}
              pg.content.images[elKey] = url
            } else if (kind === 'video') {
              if (!pg.content.videos || typeof pg.content.videos !== 'object') pg.content.videos = {}
              pg.content.videos[elKey] = url
            } else {
              if (!pg.content.audios || typeof pg.content.audios !== 'object') pg.content.audios = {}
              pg.content.audios[elKey] = url
            }
          }
          if (mImg) {
            await applyUrl(mImg[1], mImg[2], 'image')
          } else if (mVid) {
            await applyUrl(mVid[1], mVid[2], 'video')
          } else if (mAud) {
            await applyUrl(mAud[1], mAud[2], 'audio')
          }
        }

        const textOverrides = {
          en:
            body.textOverrides && typeof body.textOverrides.en === 'object'
              ? body.textOverrides.en
              : mergeTextOverrides(base.textOverrides?.en, {}),
          ur:
            body.textOverrides && typeof body.textOverrides.ur === 'object'
              ? body.textOverrides.ur
              : mergeTextOverrides(base.textOverrides?.ur, {}),
        }

        const next = {
          docKey: 'singleton',
          type: 'retrofit_cms',
          section: 'retrofit',
          pages,
          textOverrides,
          globalStyles,
        }

        const saved = await RetrofitCmsConfig.findOneAndUpdate(
          { docKey: 'singleton' },
          { $set: next },
          { upsert: true, new: true, runValidators: true },
        ).exec()

        return res.json(mergePublicPayload(saved.toObject ? saved.toObject() : saved))
      } catch (e) {
        console.error('[retrofit-cms] POST failed:', e)
        return res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to save retrofit CMS.' })
      }
    },
  )

  app.post('/api/admin/cms/retrofit/reset', async (req, res) => {
    const session = requireAdminSession(req, res)
    if (!session) return

    if (!isMongoConnected()) {
      return res.status(503).json({ error: 'MongoDB is not connected.' })
    }

    try {
      const defaults = getRetrofitCmsDefaultsForInsert()
      await RetrofitCmsConfig.findOneAndUpdate(
        { docKey: 'singleton' },
        { $set: { ...defaults, docKey: 'singleton' } },
        { upsert: true, new: true },
      ).exec()
      const fresh = await RetrofitCmsConfig.findOne({ docKey: 'singleton' }).lean().exec()
      return res.json(mergePublicPayload(fresh))
    } catch (e) {
      console.error('[retrofit-cms] reset failed:', e)
      return res.status(500).json({ error: e instanceof Error ? e.message : 'Reset failed.' })
    }
  })
}
