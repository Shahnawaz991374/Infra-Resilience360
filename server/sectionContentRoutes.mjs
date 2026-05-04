import path from 'node:path'
import fs from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import multer from 'multer'
import { MongoClient } from 'mongodb'
import {
  buildContentPayloadFromMediaDocs,
  detectMediaTypeFromFileName,
  ensureMediaIndexes,
  legacyManifestItemsToMediaDocs,
  MEDIA_COLLECTION,
  syncS3BucketToContent,
} from './dynamicMedia.mjs'
import { isMongoConnected } from './mongoConnection.mjs'
import { deleteS3ObjectByPublicUrl, extractS3KeyFromPublicUrl, isS3CmsConfigured, uploadBufferToS3 } from './s3CmsHelpers.mjs'
import { buildHybridSectionPayload, syncS3ToMongo, upsertS3MediaFromKey } from './s3MongoSync.mjs'
import { runCmsMediaLibraryAutoSync } from './s3AutoSync.mjs'
import { syncDisasterDashboardGuidanceMediaFromS3 } from './disasterDashboardMediaSync.mjs'
import { buildManagedS3Key, inferMediaKind } from './mediaKeyRouting.mjs'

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

const disasterSlugToFolder = () => ({
  'cold-wave': 'Cold wave',
  'crop-fire': 'Crop Fire',
  earthquake: 'Earthquake',
  flood: 'Flood',
  heatwave: 'Heatwave',
  landslide: 'Landslide',
  loadshedding: 'Loadshedding',
  'load-shedding': 'Loadshedding',
  smog: 'Smog',
  'storm-cyclone': 'Storm Cyclone',
  cyclone: 'Storm Cyclone',
  'urban-fire': 'Urban fire',
})

function guessContentType(fileName) {
  const lower = String(fileName ?? '').toLowerCase()
  if (lower.endsWith('.pdf')) return 'application/pdf'
  if (lower.endsWith('.png')) return 'image/png'
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg'
  if (lower.endsWith('.webp')) return 'image/webp'
  if (lower.endsWith('.mp4')) return 'video/mp4'
  if (lower.endsWith('.webm')) return 'video/webm'
  if (lower.endsWith('.m4a')) return 'audio/mp4'
  return 'application/octet-stream'
}

function buildDisasterS3Key(kind, targetId, originalName) {
  const map = disasterSlugToFolder()
  const slug = String(targetId ?? '').trim().toLowerCase()
  const folder = map[slug] || targetId
  if (!folder) return null
  const base = 'For disaster dashboard'
  if (kind === 'image') {
    const ext = path.extname(originalName || '') || '.jpg'
    return `${base}/${folder}/Image${ext}`
  }
  if (kind === 'audio') {
    return `${base}/${folder}/Audio.m4a`
  }
  if (kind === 'video') {
    return `${base}/${folder}/Video.mp4`
  }
  return `${base}/${folder}/${path.basename(originalName || 'file.bin')}`
}

function sanitizeCustomS3Key(raw) {
  const k = String(raw ?? '').trim().replace(/^\/+/, '')
  if (!k || k.includes('..')) return null
  return k
}

function mediaTypeToUploadKind(mediaType) {
  if (mediaType === 'pdf') return 'document'
  if (mediaType === 'audio') return 'audio'
  if (mediaType === 'image') return 'image'
  if (mediaType === 'video') return 'video'
  return 'document'
}

function inferUploadContextType(section) {
  if (section === 'inframodels') return 'model'
  if (section === 'disasterdashboard') return 'disaster'
  if (section === 'learn') return 'learn'
  if (section === 'homepage') return 'homepage'
  if (section === 'pgbc') return 'pgbc'
  return ''
}

function buildContentS3Key({ section, kind, targetId, originalName }) {
  const orig = String(originalName || 'file.bin')
  const ext = path.extname(orig) || '.bin'
  const safeOrig = path.basename(orig).replace(/[^a-zA-Z0-9._-]+/g, '-')

  if (section === 'disasterdashboard' && targetId) {
    const k = buildDisasterS3Key(kind, targetId, orig)
    if (k) return k
  }

  if (section === 'learn' && targetId) {
    return `learn/${safeOrig || `upload-${Date.now()}${ext}`}`
  }

  if (section === 'inframodels' && targetId) {
    const sub = String(targetId).replace(/[^a-zA-Z0-9._-]+/g, '-')
    if (kind === 'image') return `infra-models/${sub}/image${ext}`
    if (kind === 'video') return `infra-models/${sub}/video${ext}`
    if (kind === 'document') return `infra-models/${sub}/model${ext}`
  }

  return `content/${section}/${Date.now()}-${randomUUID().slice(0, 8)}${ext}`
}

let mongoClient = null
let mongoConnectPromise = null

async function getMongoDb(uri, dbName) {
  if (!uri) return null
  if (!mongoClient) {
    mongoConnectPromise = MongoClient.connect(uri, { maxPoolSize: 5 })
    mongoClient = await mongoConnectPromise
  } else if (mongoConnectPromise) {
    await mongoConnectPromise
  }
  return mongoClient.db(dbName)
}

/**
 * Dynamic section media (admin) + public manifest for client fallback chain.
 * When `skipManifestGet` / `skipLegacyContentAdmin` are true, Mongo-backed CMS routes can own those paths.
 */
export function registerSectionContentRoutes(app, { repoRootDir, requireAdminSession, skipManifestGet = false, skipLegacyContentAdmin = false }) {
  const manifestDir = path.join(repoRootDir, 'server', 'data', 'content')
  const mediaRoot = path.join(repoRootDir, 'server', 'data', 'content-media')

  const mongoUri = String(process.env.MONGODB_URI ?? '').trim()
  const mongoDbName = String(process.env.MONGODB_DB ?? 'resilience360').trim() || 'resilience360'
  const manifestCollection = 'sectionManifests'

  const manifestPath = (section) => path.join(manifestDir, `${section}.json`)

  const readManifestFromFile = async (section) => {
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

  const migrateLegacyManifestToMedia = async (db, section) => {
    const col = db.collection(MEDIA_COLLECTION)
    const count = await col.countDocuments({ section })
    if (count > 0) return
    const legacy = await readManifestFromFile(section)
    const rows = legacyManifestItemsToMediaDocs(section, legacy)
    for (const row of rows) {
      await col.updateOne({ assetId: row.assetId }, { $set: row }, { upsert: true })
    }
  }

  /**
   * Primary: MongoDB `media` collection. Fallback: legacy JSON file (+ optional manifest collection).
   */
  const readSectionPayload = async (section) => {
    if (mongoUri) {
      try {
        const db = await getMongoDb(mongoUri, mongoDbName)
        if (db) {
          await ensureMediaIndexes(db)
          await migrateLegacyManifestToMedia(db, section)
          const docs = await db.collection(MEDIA_COLLECTION).find({ section }).toArray()
          if (docs.length > 0) {
            return buildContentPayloadFromMediaDocs(section, docs)
          }
          const hybrid = await buildHybridSectionPayload(section)
          if (hybrid) return hybrid
        }
      } catch (e) {
        console.error('[section-content] Mongo media read failed, falling back to file:', e?.message || e)
      }
    }

    if (mongoUri) {
      try {
        const db = await getMongoDb(mongoUri, mongoDbName)
        if (db) {
          const doc = await db.collection(manifestCollection).findOne({ section })
          if (doc && doc.manifest && typeof doc.manifest === 'object') {
            const m = doc.manifest
            return {
              ...defaultManifest(section),
              ...m,
              section,
              videos: Array.isArray(m.videos) ? m.videos : [],
              images: Array.isArray(m.images) ? m.images : [],
              documents: Array.isArray(m.documents) ? m.documents : [],
            }
          }
          const fallback = await readManifestFromFile(section)
          if (fallback.videos.length || fallback.images.length || fallback.documents.length) {
            await db.collection(manifestCollection).updateOne(
              { section },
              { $set: { section, manifest: fallback, updatedAt: new Date() } },
              { upsert: true },
            )
          }
          return fallback
        }
      } catch (e) {
        console.error('[section-content] Mongo manifest read failed:', e?.message || e)
      }
    }
    return readManifestFromFile(section)
  }

  const writeManifest = async (manifest) => {
    const next = {
      ...manifest,
      updatedAt: new Date().toISOString(),
    }
    if (mongoUri) {
      try {
        const db = await getMongoDb(mongoUri, mongoDbName)
        if (db) {
          await db.collection(manifestCollection).updateOne(
            { section: next.section },
            { $set: { section: next.section, manifest: next, updatedAt: new Date() } },
            { upsert: true },
          )
        }
      } catch (e) {
        console.error('[section-content] Mongo write failed:', e?.message || e)
      }
    }
    await fs.mkdir(manifestDir, { recursive: true })
    await fs.writeFile(manifestPath(next.section), JSON.stringify(next, null, 2), 'utf-8')
    return next
  }

  const uploadMemory = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 280 * 1024 * 1024 },
  })

  const sendManifest = async (req, res) => {
    const section = sanitizeSection(req.params.section)
    if (!section) {
      res.status(400).json({ error: 'Invalid section.' })
      return
    }
    try {
      const payload = await readSectionPayload(section)
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate')
      res.setHeader('Pragma', 'no-cache')
      res.json(payload)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load content manifest.'
      res.status(500).json({ error: message })
    }
  }

  if (!skipManifestGet) {
    app.get('/api/content/:section', sendManifest)
    app.get('/content/:section', sendManifest)
  }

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

  const runUpload = async (req, res) => {
    const session = requireAdminSession(req, res)
    if (!session) return

    const section = sanitizeSection(req.params.section || req.body?.section)
    if (!section) {
      res.status(400).json({ error: 'Invalid section.' })
      return
    }

    if (!req.file) {
      res.status(400).json({ error: 'file is required.' })
      return
    }

    const originalName = req.file.originalname || 'upload.bin'
    const buffer = req.file.buffer

    const detectedType = detectMediaTypeFromFileName(originalName)
    const mediaType =
      detectedType === 'document' && String(originalName).toLowerCase().endsWith('.pdf') ? 'pdf' : detectedType

    const kind = mediaTypeToUploadKind(mediaType)
    const bucket =
      kind === 'image' ? 'images' : kind === 'document' || kind === 'audio' ? 'documents' : 'videos'
    const targetId = String(req.body?.targetId ?? req.body?.folder ?? req.body?.id ?? '').trim()
    const title = String(req.body?.title ?? '').trim()
    const customKey = sanitizeCustomS3Key(req.body?.s3Key || req.body?.key)

    let publicUrl = ''
    let fileName = ''
    let actualS3Key = ''

    if (isS3CmsConfigured()) {
      try {
        const contextType = inferUploadContextType(section)
        const managedKey = buildManagedS3Key({
          contextType,
          contextName: targetId || title || req.body?.name || req.body?.modelName || req.body?.disasterType,
          mediaKind: inferMediaKind({ explicitType: mediaType, originalName }),
          originalName,
          fallbackSection: section,
          fallbackId: targetId,
        })
        actualS3Key =
          customKey ||
          managedKey ||
          buildContentS3Key({
            section,
            kind: kind === 'audio' ? 'audio' : kind,
            targetId,
            originalName,
          })
        const ct = guessContentType(originalName)
        publicUrl = await uploadBufferToS3({ key: actualS3Key, buffer, contentType: ct })
        fileName = path.basename(actualS3Key)
      } catch (e) {
        const message = e instanceof Error ? e.message : 'S3 upload failed.'
        res.status(500).json({ error: message })
        return
      }
    } else {
      const dir = path.join(mediaRoot, section)
      await fs.mkdir(dir, { recursive: true })
      fileName = `${Date.now()}-${randomUUID().slice(0, 8)}${path.extname(originalName) || ''}`
      const absolute = path.join(dir, fileName)
      await fs.writeFile(absolute, buffer)
      publicUrl = `/api/content/media/${encodeURIComponent(section)}/${encodeURIComponent(fileName)}`
    }

    try {
      const assetId = randomUUID()
      const folderSlug =
        section === 'disasterdashboard' ? targetId.toLowerCase() : String(req.body?.folder ?? '').trim()

      const playbackId =
        section === 'learn'
          ? String(req.body?.targetId || req.body?.id || '').trim() ||
            path.basename(originalName, path.extname(originalName)).toLowerCase().replace(/[^a-z0-9]+/g, '-')
          : targetId || assetId

      const item = {
        id: playbackId || assetId,
        assetId,
        url: publicUrl,
        kind:
          kind === 'image' ? 'image' : kind === 'document' ? 'document' : kind === 'audio' ? 'document' : 'video',
        title: title || fileName,
        fileName: originalName,
      }

      const manifest = await readManifestFromFile(section)
      const manifestList = manifest[bucket]
      const filtered = manifestList.filter((entry) => String(entry?.id) !== String(item.id))
      filtered.push(item)
      manifest[bucket] = filtered

      if (mongoUri) {
        try {
          const db = await getMongoDb(mongoUri, mongoDbName)
          if (db) {
            await ensureMediaIndexes(db)
            const mediaDoc = {
              assetId,
              section,
              type: mediaType,
              title: title || fileName,
              url: publicUrl,
              ...(mediaType === 'image' ? { image: publicUrl } : {}),
              ...(mediaType === 'video' ? { video: publicUrl } : {}),
              ...(mediaType === 'pdf' ? { pdf: publicUrl } : {}),
              ...(mediaType === 'audio' ? { audio: publicUrl } : {}),
              folder: folderSlug,
              s3Key: actualS3Key || extractS3KeyFromPublicUrl(publicUrl) || null,
              id: String(playbackId || assetId),
              fileName: originalName,
              updatedAt: new Date(),
            }
            const upsertFilter = mediaDoc.s3Key ? { section, s3Key: mediaDoc.s3Key } : { section, id: mediaDoc.id }
            await db.collection(MEDIA_COLLECTION).updateOne(upsertFilter, { $set: mediaDoc }, { upsert: true })
            if (actualS3Key) {
              await upsertS3MediaFromKey(actualS3Key)
            }
            const docs = await db.collection(MEDIA_COLLECTION).find({ section }).toArray()
            const payload = buildContentPayloadFromMediaDocs(section, docs)
            res.status(201).json({ ok: true, item, manifest: payload })
            return
          }
        } catch (e) {
          console.error('[section-content] Mongo media insert failed:', e?.message || e)
        }
      }

      await writeManifest(manifest)
      res.status(201).json({ ok: true, item, manifest })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Upload failed.'
      res.status(500).json({ error: message })
    }
  }

  app.post('/api/admin/sync-s3', async (req, res) => {
    const session = requireAdminSession(req, res)
    if (!session) return
    if (!mongoUri) {
      res.status(503).json({ error: 'MongoDB is required for S3 sync.' })
      return
    }
    if (!isMongoConnected()) {
      res.status(503).json({ error: 'MongoDB is not connected.' })
      return
    }
    if (!isS3CmsConfigured()) {
      res.status(503).json({ error: 'S3 is not configured.' })
      return
    }
    try {
      const cmsLibrary = await runCmsMediaLibraryAutoSync()
      const result = await syncS3BucketToContent()
      const structured = await syncS3ToMongo()
      const disasterMedia = await syncDisasterDashboardGuidanceMediaFromS3()
      res.json({ ...result, structured, cmsLibrary, disasterMedia })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Sync failed.'
      res.status(500).json({ error: message })
    }
  })

  if (!skipLegacyContentAdmin) {
  app.post('/api/admin/content/:section/upload', uploadMemory.single('file'), runUpload)

  app.post('/api/admin/upload', uploadMemory.single('file'), async (req, res) => {
    const section = sanitizeSection(req.body?.section)
    if (!section) {
      res.status(400).json({ error: 'section is required in multipart body.' })
      return
    }
    req.params = { ...req.params, section }
    await runUpload(req, res)
  })

  const runDelete = async (req, res) => {
    const session = requireAdminSession(req, res)
    if (!session) return

    const section = sanitizeSection(req.params.section ?? req.query.section)
    const assetId = String(req.params.assetId ?? req.params.id ?? '').trim()
    if (!section || !assetId) {
      res.status(400).json({ error: 'Invalid section or asset id.' })
      return
    }

    try {
      if (mongoUri) {
        try {
          const db = await getMongoDb(mongoUri, mongoDbName)
          if (db) {
            const col = db.collection(MEDIA_COLLECTION)
            const existing = await col.findOne({
              section,
              $or: [{ assetId }, { id: assetId }],
            })
            if (existing) {
              const url = String(existing.url || '')
              if (extractS3KeyFromPublicUrl(url)) {
                await deleteS3ObjectByPublicUrl(url)
              } else {
                const fn = path.basename(String(url).split('?')[0])
                if (fn) {
                  const absolute = path.join(mediaRoot, section, fn)
                  await fs.unlink(absolute).catch(() => {})
                }
              }
              await col.deleteOne({ _id: existing._id })
              const docs = await col.find({ section }).toArray()
              const payload = buildContentPayloadFromMediaDocs(section, docs)
              res.json({ ok: true, removed: existing, manifest: payload })
              return
            }
          }
        } catch (e) {
          console.error('[section-content] Mongo delete failed:', e?.message || e)
        }
      }

      const manifest = await readManifestFromFile(section)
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

      const url = String(removed.url || '')
      if (extractS3KeyFromPublicUrl(url)) {
        await deleteS3ObjectByPublicUrl(url)
      } else {
        const fn = removed.url ? path.basename(String(removed.url).split('?')[0]) : ''
        if (fn) {
          const absolute = path.join(mediaRoot, section, fn)
          await fs.unlink(absolute).catch(() => {})
        }
      }

      await writeManifest(manifest)
      res.json({ ok: true, removed })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Delete failed.'
      res.status(500).json({ error: message })
    }
  }

  app.delete('/api/admin/content/:section/asset/:assetId', runDelete)
  app.delete('/api/admin/delete/:id', runDelete)
  }
}
