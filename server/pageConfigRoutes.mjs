/**
 * Generic page-level CMS (Mongo `page_config` collection).
 * Upsert by `page` key; media URLs should point at S3 after client upload flows.
 */
import { PageConfig } from './models/PageConfig.js'
import { getMongoConnectionState, isMongoConnected } from './mongoConnection.mjs'

const safeString = (v) => String(v ?? '').trim()

function normalizePageKey(raw) {
  const s = safeString(raw).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '')
  return s.slice(0, 120)
}

function sanitizeElements(incoming) {
  if (!Array.isArray(incoming)) return []
  return incoming.map((el, i) => {
    if (el && typeof el === 'object') {
      const id = safeString(el.id) || `el-${i}`
      return { ...el, id }
    }
    return { id: `el-${i}`, type: 'unknown', value: el }
  })
}

export function registerPageConfigRoutes(app, { requireAdminSession }) {
  app.get('/api/page-config', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    const page = normalizePageKey(req.query?.page ?? req.query?.slug ?? '')
    if (!page) {
      return res.status(400).json({ error: 'Query parameter "page" is required.' })
    }
    try {
      if (!isMongoConnected()) {
        return res.json({ page, elements: [], updatedAt: null })
      }
      const doc = await PageConfig.findOne({ page }).lean().exec()
      if (!doc) {
        return res.json({ page, elements: [], updatedAt: null })
      }
      return res.json({
        page: doc.page,
        elements: Array.isArray(doc.elements) ? doc.elements : [],
        updatedAt: doc.updatedAt ?? null,
      })
    } catch (e) {
      console.error('[page-config] GET failed:', e)
      return res.json({ page, elements: [], updatedAt: null })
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

    const elements = sanitizeElements(body.elements)

    try {
      const saved = await PageConfig.findOneAndUpdate(
        { page },
        { $set: { page, elements } },
        { upsert: true, new: true, runValidators: true },
      )
        .lean()
        .exec()

      return res.json({
        page: saved.page,
        elements: Array.isArray(saved.elements) ? saved.elements : [],
        updatedAt: saved.updatedAt ?? null,
      })
    } catch (e) {
      console.error('[page-config] POST failed:', e)
      return res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to save page config.' })
    }
  })
}
