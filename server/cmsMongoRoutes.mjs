/**
 * MongoDB-backed section manifests + S3 upload/delete for admin CMS.
 */
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { deleteS3ObjectByKey, normalizeS3ObjectKey } from './s3CmsHelpers.mjs'
import multer from 'multer'
import { Content } from './models/Content.js'
import { getMongoConnectionState, isMongoConnected } from './mongoConnection.mjs'

const normalize = (v) => String(v ?? '').trim().replace(/^['"]|['"]$/g, '')

const sanitizeSection = (raw) => {
  const s = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
  return s.length > 0 && s.length <= 64 ? s : null
}

const sanitizeFolderSegment = (raw) => {
  const s = String(raw ?? 'general')
    .trim()
    .replace(/[^a-zA-Z0-9-_]/g, '')
    .toLowerCase()
  return s || 'general'
}

const safeFileName = (name) => {
  const base = String(name ?? 'file').split(/[/\\]/).pop() || 'file'
  return base.replace(/[^\w.\-()+ ]/g, '_').slice(0, 200)
}

const buildPublicUrlFromKey = (key) =>
  `/api/media/s3/${String(key)
    .split('/')
    .map((p) => encodeURIComponent(p))
    .join('/')}`

const pathExt = (name) => {
  const i = String(name).lastIndexOf('.')
  return i >= 0 ? String(name).slice(i).toLowerCase() : ''
}

const inferTypeFromMime = (mime, originalName) => {
  const m = String(mime || '').toLowerCase()
  const ext = (originalName && pathExt(originalName)) || ''
  if (m.startsWith('video/') || ['.mp4', '.webm', '.mov'].includes(ext)) return 'video'
  if (m.startsWith('audio/') || ['.m4a', '.mp3', '.wav'].includes(ext)) return 'audio'
  if (m.startsWith('image/') || ['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext)) return 'image'
  if (m === 'application/pdf' || ext === '.pdf') return 'pdf'
  return 'video'
}

const ALLOWED_EXT = new Set([
  '.mp4',
  '.webm',
  '.mov',
  '.m4a',
  '.mp3',
  '.wav',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.pdf',
])

function getS3ClientAndBucket() {
  const bucket = normalize(process.env.S3_MEDIA_BUCKET)
  const region = normalize(process.env.AWS_REGION)
  const accessKeyId = normalize(process.env.AWS_ACCESS_KEY_ID)
  const secretAccessKey = normalize(process.env.AWS_SECRET_ACCESS_KEY)
  if (!bucket || !region || !accessKeyId || !secretAccessKey) {
    return { ok: false, error: 'S3 env incomplete (S3_MEDIA_BUCKET, AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY)' }
  }
  const client = new S3Client({
    region,
    credentials: {
      accessKeyId,
      secretAccessKey,
      ...(normalize(process.env.AWS_SESSION_TOKEN) ? { sessionToken: normalize(process.env.AWS_SESSION_TOKEN) } : {}),
    },
  })
  return { ok: true, client, bucket, region }
}

const mapDocToItem = (doc) => {
  const id = doc.externalKey ? String(doc.externalKey) : String(doc._id)
  const kind = doc.type === 'image' ? 'image' : doc.type === 'pdf' ? 'document' : 'video'
  return {
    id,
    assetId: String(doc._id),
    url: doc.url,
    kind,
    title: doc.title || doc.s3Key.split('/').pop() || 'Media',
    fileName: doc.title || safeFileName(doc.s3Key.split('/').pop()),
  }
}

function buildManifestFromDocs(section, docs) {
  const videos = []
  const images = []
  const documents = []
  const groupedByFolder = {}
  const sectionLower = String(section ?? '').toLowerCase()

  for (const doc of docs) {
    if (section === 'infraModels' && !['video', 'image', 'pdf'].includes(doc.type)) continue
    if (section === 'pgbc' && doc.type !== 'pdf') continue

    const item = mapDocToItem(doc)

    if (doc.type === 'image') images.push(item)
    else if (doc.type === 'pdf') documents.push(item)
    else if (doc.type === 'audio' || doc.type === 'video') videos.push(item)

    if (sectionLower === 'disasterdashboard' && doc.folder) {
      const f = doc.folder
      if (!groupedByFolder[f]) groupedByFolder[f] = {}
      if (doc.type === 'video') groupedByFolder[f].video = doc.url
      if (doc.type === 'audio') groupedByFolder[f].audio = doc.url
      if (doc.type === 'image') groupedByFolder[f].image = doc.url
    }
  }

  let updatedAt = new Date(0).toISOString()
  for (const d of docs) {
    const u = d.updatedAt ? new Date(d.updatedAt).toISOString() : null
    if (u && u > updatedAt) updatedAt = u
  }
  if (docs.length === 0) updatedAt = new Date().toISOString()

  const payload = {
    section,
    updatedAt,
    videos,
    images,
    documents,
  }
  if (sectionLower === 'disasterdashboard') {
    payload.groupedByFolder = groupedByFolder
  }
  return payload
}

/** Stable JSON for GET /api/disaster-dashboard when Mongo is down, empty, or on read errors. */
function mergeDisasterDashboardManifest(base) {
  const updatedAt =
    typeof base?.updatedAt === 'string' && base.updatedAt ? base.updatedAt : new Date().toISOString()
  const gbf = base?.groupedByFolder
  const groupedByFolder =
    gbf && typeof gbf === 'object' && !Array.isArray(gbf) ? gbf : {}
  return {
    section: 'disasterdashboard',
    updatedAt,
    videos: Array.isArray(base?.videos) ? base.videos : [],
    images: Array.isArray(base?.images) ? base.images : [],
    documents: Array.isArray(base?.documents) ? base.documents : [],
    groupedByFolder,
    flood: [],
    earthquake: [],
    cyclone: [],
  }
}

export function registerCmsMongoRoutes(app, { requireAdminSession }) {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 280 * 1024 * 1024 },
  })

  const sendSectionManifest = async (req, res, sectionOverride) => {
    const section = sanitizeSection(sectionOverride ?? req.params.section)
    if (!section) {
      res.status(400).json({ error: 'Invalid section.' })
      return
    }
    if (!isMongoConnected()) {
      const st = getMongoConnectionState()
      console.error('[cms] MongoDB not available — returning empty manifest:', st)
      const resolvedSection = sanitizeSection(sectionOverride ?? req.params.section)
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('Pragma', 'no-cache')
      if (resolvedSection === 'disasterdashboard') {
        console.error('[cms] GET disaster-dashboard: Mongo disconnected — safe empty JSON (flood/earthquake/cyclone [])')
        res.json(
          mergeDisasterDashboardManifest({
            section: 'disasterdashboard',
            updatedAt: new Date().toISOString(),
            videos: [],
            images: [],
            documents: [],
            groupedByFolder: {},
          }),
        )
      } else {
        res.json({
          section: resolvedSection || 'unknown',
          updatedAt: new Date().toISOString(),
          videos: [],
          images: [],
          documents: [],
        })
      }
      return
    }
    try {
      const docs = await Content.find({ section }).sort({ updatedAt: -1 }).lean().exec()
      const manifest = buildManifestFromDocs(section, docs)
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('Pragma', 'no-cache')
      if (section === 'disasterdashboard') {
        if (!docs.length) {
          console.info('[cms] GET disaster-dashboard: no Content rows for section — safe manifest with empty groupedByFolder')
        }
        res.json(mergeDisasterDashboardManifest(manifest))
      } else {
        res.json(manifest)
      }
    } catch (error) {
      console.error('[cms] sendSectionManifest failed:', error)
      if (section === 'disasterdashboard') {
        console.error('[cms] GET disaster-dashboard: manifest query failed — returning 200 safe JSON (no 500)')
        res.setHeader('Cache-Control', 'no-store')
        res.setHeader('Pragma', 'no-cache')
        res.status(200).json(
          mergeDisasterDashboardManifest({
            section: 'disasterdashboard',
            updatedAt: new Date().toISOString(),
            videos: [],
            images: [],
            documents: [],
            groupedByFolder: {},
          }),
        )
        return
      }
      res.status(500).json({ error: 'Internal server error' })
    }
  }

  app.get('/api/content/:section', (req, res) => sendSectionManifest(req, res))
  app.get('/content/:section', (req, res) => sendSectionManifest(req, res))
  app.get('/api/disaster-dashboard', (req, res) => sendSectionManifest(req, res, 'disasterdashboard'))

  app.post('/api/admin/upload', upload.single('file'), async (req, res) => {
    const session = requireAdminSession(req, res)
    if (!session) return

    const section = sanitizeSection(req.body?.section ?? req.body?.sectionName)
    if (!section) {
      res.status(400).json({ error: 'Invalid section.' })
      return
    }
    if (!req.file || !req.file.buffer) {
      res.status(400).json({ error: 'file is required.' })
      return
    }

    const ext = pathExt(req.file.originalname || '')
    if (!ALLOWED_EXT.has(ext)) {
      res.status(400).json({ error: `File type not allowed: ${ext || 'unknown'}` })
      return
    }

    const folder = sanitizeFolderSegment(req.body?.folder ?? 'general')
    let type = String(req.body?.type ?? '').trim().toLowerCase()
    if (!type) type = inferTypeFromMime(req.file.mimetype, req.file.originalname)
    if (!['video', 'image', 'pdf', 'audio'].includes(type)) {
      res.status(400).json({ error: 'type must be video, image, pdf, or audio.' })
      return
    }

    const title = String(req.body?.title ?? '').trim()
    const externalKey = String(req.body?.targetId ?? req.body?.externalKey ?? '').trim()

    const s3 = getS3ClientAndBucket()
    if (!s3.ok) {
      res.status(503).json({ error: s3.error })
      return
    }

    const safeOriginal = safeFileName(req.file.originalname)
    const rawKey = `${section}/${folder}/${Date.now()}-${safeOriginal}`
    const s3Key = normalizeS3ObjectKey(rawKey)

    try {
      await s3.client.send(
        new PutObjectCommand({
          Bucket: s3.bucket,
          Key: s3Key,
          Body: req.file.buffer,
          ContentType: req.file.mimetype || 'application/octet-stream',
        }),
      )
    } catch (err) {
      console.error('[cms] S3 PutObject failed:', err)
      res.status(502).json({ error: 'S3 upload failed', detail: String(err?.message ?? err) })
      return
    }

    const url = buildPublicUrlFromKey(s3Key)

    try {
      const doc = await Content.create({
        section,
        type,
        title: title || safeOriginal,
        url,
        folder,
        s3Key,
        s3KeyNormalized: s3Key,
        externalKey,
      })
      res.status(201).json({
        success: true,
        url,
        id: doc._id.toString(),
        item: mapDocToItem(doc),
      })
    } catch (err) {
      console.error('[cms] Mongo save failed:', err)
      res.status(500).json({ error: 'Internal server error' })
    }
  })

  app.delete('/api/admin/delete/:id', async (req, res) => {
    const session = requireAdminSession(req, res)
    if (!session) return

    const id = String(req.params.id ?? '').trim()
    if (!id.match(/^[a-fA-F0-9]{24}$/)) {
      res.status(400).json({ error: 'Invalid id.' })
      return
    }

    try {
      const doc = await Content.findById(id).exec()
      if (!doc) {
        res.status(404).json({ error: 'Not found.' })
        return
      }

      if (doc.s3Key) {
        try {
          await deleteS3ObjectByKey(doc.s3Key)
        } catch (err) {
          console.error('[cms] S3 DeleteObject failed:', err)
          res.status(502).json({ error: 'S3 delete failed', detail: String(err?.message ?? err) })
          return
        }
      }

      await Content.deleteOne({ _id: doc._id })
      res.json({ success: true })
    } catch (err) {
      console.error('[cms] delete failed:', err)
      res.status(500).json({ error: 'Internal server error' })
    }
  })
}
