import path from 'node:path'
import fs from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import multer from 'multer'

const sanitizeSection = (raw) => {
  const s = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
  return s.length > 0 && s.length <= 64 ? s : null
}

const safeFileSegment = (raw) => {
  const base = path.basename(String(raw ?? ''))
  if (!base || base.includes('..') || /[\u0000-\u001f]/.test(base)) return null
  return base
}

const defaultManifest = (section) => ({
  section,
  updatedAt: new Date().toISOString(),
  videos: [],
  images: [],
  documents: [],
})

/**
 * Dynamic section media (admin) + public manifest for client fallback chain.
 */
export function registerSectionContentRoutes(app, { repoRootDir, requireAdminSession }) {
  const manifestDir = path.join(repoRootDir, 'server', 'data', 'content')
  const mediaRoot = path.join(repoRootDir, 'server', 'data', 'content-media')

  const manifestPath = (section) => path.join(manifestDir, `${section}.json`)

  const readManifest = async (section) => {
    await fs.mkdir(manifestDir, { recursive: true })
    try {
      const raw = await fs.readFile(manifestPath(section), 'utf-8')
      const parsed = JSON.parse(raw)
      return {
        ...defaultManifest(section),
        ...parsed,
        section,
        videos: Array.isArray(parsed.videos) ? parsed.videos : [],
        images: Array.isArray(parsed.images) ? parsed.images : [],
        documents: Array.isArray(parsed.documents) ? parsed.documents : [],
      }
    } catch (error) {
      if (error && error.code === 'ENOENT') return defaultManifest(section)
      throw error
    }
  }

  const writeManifest = async (manifest) => {
    await fs.mkdir(manifestDir, { recursive: true })
    const next = {
      ...manifest,
      updatedAt: new Date().toISOString(),
    }
    await fs.writeFile(manifestPath(next.section), JSON.stringify(next, null, 2), 'utf-8')
    return next
  }

  const storage = multer.diskStorage({
    destination: async (req, _file, cb) => {
      const section = sanitizeSection(req.params.section)
      if (!section) {
        cb(new Error('Invalid section'))
        return
      }
      const dir = path.join(mediaRoot, section)
      await fs.mkdir(dir, { recursive: true })
      cb(null, dir)
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '') || ''
      cb(null, `${Date.now()}-${randomUUID().slice(0, 8)}${ext}`)
    },
  })

  const uploadContent = multer({
    storage,
    limits: { fileSize: 280 * 1024 * 1024 },
  })

  const sendManifest = async (req, res) => {
    const section = sanitizeSection(req.params.section)
    if (!section) {
      res.status(400).json({ error: 'Invalid section.' })
      return
    }
    try {
      const manifest = await readManifest(section)
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate')
      res.setHeader('Pragma', 'no-cache')
      res.json(manifest)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load content manifest.'
      res.status(500).json({ error: message })
    }
  }

  app.get('/api/content/:section', sendManifest)
  app.get('/content/:section', sendManifest)

  app.get('/api/content/media/:section/:fileName', async (req, res) => {
    const section = sanitizeSection(req.params.section)
    const fileName = safeFileSegment(req.params.fileName)
    if (!section || !fileName) {
      res.status(400).send('Bad request')
      return
    }
    const absolute = path.resolve(path.join(mediaRoot, section, fileName))
    const baseResolved = path.resolve(path.join(mediaRoot, section))
    const rel = path.relative(baseResolved, absolute)
    if (rel.startsWith('..') || path.isAbsolute(rel)) {
      res.status(400).send('Bad request')
      return
    }
    try {
      await fs.access(absolute)
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate')
      res.setHeader('Pragma', 'no-cache')
      res.sendFile(absolute)
    } catch {
      res.status(404).send('Not found')
    }
  })

  app.post('/api/admin/content/:section/upload', uploadContent.single('file'), async (req, res) => {
    const session = requireAdminSession(req, res)
    if (!session) return

    const section = sanitizeSection(req.params.section)
    if (!section) {
      res.status(400).json({ error: 'Invalid section.' })
      return
    }

    if (!req.file) {
      res.status(400).json({ error: 'file is required.' })
      return
    }

    const kind = String(req.body?.kind ?? 'video').toLowerCase()
    const bucket = kind === 'image' ? 'images' : kind === 'document' ? 'documents' : 'videos'
    const targetId = String(req.body?.targetId ?? req.body?.id ?? '').trim()
    const title = String(req.body?.title ?? '').trim()

    const fileName = path.basename(req.file.filename)
    const publicUrl = `/api/content/media/${encodeURIComponent(section)}/${encodeURIComponent(fileName)}`

    try {
      const manifest = await readManifest(section)
      const assetId = randomUUID()
      const item = {
        id: targetId || assetId,
        assetId,
        url: publicUrl,
        kind: bucket === 'videos' ? 'video' : bucket === 'images' ? 'image' : 'document',
        title: title || fileName,
        fileName: req.file.originalname || fileName,
      }

      const list = manifest[bucket]
      const filtered = list.filter((entry) => String(entry?.id) !== String(item.id))
      filtered.push(item)
      manifest[bucket] = filtered

      await writeManifest(manifest)
      res.status(201).json({ ok: true, item, manifest })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Upload failed.'
      res.status(500).json({ error: message })
    }
  })

  app.delete('/api/admin/content/:section/asset/:assetId', async (req, res) => {
    const session = requireAdminSession(req, res)
    if (!session) return

    const section = sanitizeSection(req.params.section)
    const assetId = String(req.params.assetId ?? '').trim()
    if (!section || !assetId) {
      res.status(400).json({ error: 'Invalid section or asset id.' })
      return
    }

    try {
      const manifest = await readManifest(section)
      let removed = null

      for (const bucket of ['videos', 'images', 'documents']) {
        const list = manifest[bucket]
        const found = list.find((entry) => String(entry?.assetId) === assetId || String(entry?.id) === assetId)
        if (found) {
          removed = found
          manifest[bucket] = list.filter((entry) => entry !== found)
          break
        }
      }

      if (!removed) {
        res.status(404).json({ error: 'Asset not found.' })
        return
      }

      const fileName = removed.url ? path.basename(String(removed.url).split('?')[0]) : ''
      if (fileName) {
        const absolute = path.join(mediaRoot, section, fileName)
        await fs.unlink(absolute).catch(() => {})
      }

      await writeManifest(manifest)
      res.json({ ok: true, removed })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Delete failed.'
      res.status(500).json({ error: message })
    }
  })
}
