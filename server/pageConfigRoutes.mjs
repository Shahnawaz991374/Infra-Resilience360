/**
 * Generic page-level CMS (Mongo `page_config` collection).
 * `elements` is stored as an object map: { [elementId]: { text, styles, media, ... } }.
 */
import multer from 'multer'
import { PageConfig } from './models/PageConfig.js'
import { getMongoConnectionState, isMongoConnected } from './mongoConnection.mjs'
import { isS3CmsConfigured, normalizeS3ObjectKey, uploadBufferToS3 } from './s3CmsHelpers.mjs'

const safeString = (v) => String(v ?? '').trim()

function normalizePageKey(raw) {
  const s = safeString(raw).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '')
  return s.slice(0, 120)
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

/** Accept legacy array or object map; always return a plain object map. */
function normalizeElementsPayload(incoming) {
  if (incoming == null) return {}
  if (Array.isArray(incoming)) {
    const o = {}
    for (const row of incoming) {
      if (row && typeof row === 'object') {
        const id = safeString(row.id)
        if (!id) continue
        const { id: _id, ...rest } = row
        o[id] = rest
      }
    }
    return o
  }
  if (typeof incoming === 'object') {
    return { ...incoming }
  }
  return {}
}

/** Top-level merge: each element id in the POST body replaces that id’s stored document (incoming wins). */
function mergePageElementMaps(prevRaw, incomingRaw) {
  return {
    ...normalizeElementsPayload(prevRaw),
    ...normalizeElementsPayload(incomingRaw),
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 120 * 1024 * 1024 },
})

export function registerPageConfigRoutes(app, { requireAdminSession }) {
  app.get('/api/page-config', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    const page = normalizePageKey(req.query?.page ?? req.query?.slug ?? '')
    if (!page) {
      return res.status(400).json({ error: 'Query parameter "page" is required.' })
    }
    try {
      if (!isMongoConnected()) {
        return res.json({ page, elements: {}, updatedAt: null })
      }
      const doc = await PageConfig.findOne({ page }).lean().exec()
      if (!doc) {
        return res.json({ page, elements: {}, updatedAt: null })
      }
      const elements =
        doc.elements && typeof doc.elements === 'object' && !Array.isArray(doc.elements) ?
          doc.elements
        : normalizeElementsPayload(doc.elements)
      return res.json({
        page: doc.page,
        elements,
        updatedAt: doc.updatedAt ?? null,
      })
    } catch (e) {
      console.error('[page-config] GET failed:', e)
      return res.json({ page, elements: {}, updatedAt: null })
    }
  })

  app.post('/api/admin/page-config', async (req, res) => {
    const session = requireAdminSession(req, res)
    if (!session) return

    if (!isMongoConnected()) {
      console.error('[page-config] POST: Mongo unavailable', getMongoConnectionState())
      return res.status(503).json({ error: 'MongoDB is not connected.' })
    }

    let body = req.body
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body)
      } catch {
        return res.status(400).json({ error: 'Invalid JSON body.' })
      }
    }
    if (!body || typeof body !== 'object') {
      return res.status(400).json({ error: 'Expected JSON object body.' })
    }

    const page = normalizePageKey(body.page)
    if (!page) {
      return res.status(400).json({ error: 'Field "page" is required.' })
    }

    const incoming = normalizeElementsPayload(body.elements)

    try {
      if (process.env.NODE_ENV !== 'production') {
        console.info('[page-config] POST incoming elements keys:', Object.keys(incoming))
      }
      const existing = await PageConfig.findOne({ page }).lean().exec()
      const prev =
        existing?.elements && typeof existing.elements === 'object' && !Array.isArray(existing.elements) ?
          existing.elements
        : normalizeElementsPayload(existing?.elements)

      const merged = mergePageElementMaps(prev, incoming)

      const saved = await PageConfig.findOneAndUpdate(
        { page },
        { $set: { page, elements: merged } },
        { upsert: true, new: true, runValidators: true },
      )
        .lean()
        .exec()

      const elements =
        saved.elements && typeof saved.elements === 'object' && !Array.isArray(saved.elements) ?
          saved.elements
        : {}

      return res.json({
        page: saved.page,
        elements,
        updatedAt: saved.updatedAt ?? null,
      })
    } catch (e) {
      console.error('[page-config] POST failed:', e)
      return res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to save page config.' })
    }
  })

  app.post('/api/admin/cms-universal-upload', upload.single('file'), async (req, res) => {
    const session = requireAdminSession(req, res)
    if (!session) return

    if (!req.file?.buffer?.length) {
      return res.status(400).json({ error: 'file is required.' })
    }

    const page = normalizePageKey(req.body?.page ?? '')
    if (!page) {
      return res.status(400).json({ error: 'Field "page" is required.' })
    }

    if (!isS3CmsConfigured()) {
      return res.status(503).json({ error: 'S3 is not configured; cannot upload media.' })
    }

    const originalName = req.file.originalname || 'upload.bin'
    const ext = guessExt(originalName, req.file.mimetype, 'bin')
    const key = normalizeS3ObjectKey(`universal-cms/${page}/${Date.now()}-${Math.random().toString(16).slice(2)}.${ext}`)
    const ct = req.file.mimetype || 'application/octet-stream'

    try {
      const url = await uploadBufferToS3({ key, buffer: req.file.buffer, contentType: ct })
      return res.json({ url, key })
    } catch (e) {
      console.error('[page-config] upload failed:', e)
      return res.status(500).json({ error: e instanceof Error ? e.message : 'Upload failed.' })
    }
  })
}
