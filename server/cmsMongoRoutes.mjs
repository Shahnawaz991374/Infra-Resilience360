/**
 * MongoDB-backed section manifests + S3 upload/delete for admin CMS.
 */
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { NodeHttpHandler } from '@smithy/node-http-handler'
import { Agent as HttpsAgent } from 'node:https'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  buildPublicS3HttpUrl,
  buildS3Url,
  copyS3ObjectWithinBucket,
  deleteS3ObjectByKey,
  extractS3KeyFromPublicUrl,
  isS3CmsConfigured,
  normalizeS3ObjectKey,
} from './s3CmsHelpers.mjs'
import { createCmsStagingMulterS3, isStagedMulterS3File } from './config/s3.js'
import { buildPublicS3Url } from './utils/buildPublicS3Url.mjs'
import multer from 'multer'
import { Content } from './models/Content.js'
import { CmsMediaLibrary } from './models/CmsMediaLibrary.js'
import { DisasterDashboardPage } from './models/DisasterDashboardPage.js'
import { getMongoConnectionState, isMongoConnected } from './mongoConnection.mjs'
import { buildHybridSectionPayload, upsertS3MediaFromKey } from './s3MongoSync.mjs'
import { buildManagedS3Key, inferMediaKind } from './mediaKeyRouting.mjs'
import { normalizePageKey, registerCmsMediaRecord } from './cmsMediaLibraryHelpers.mjs'
import {
  ensureDisasterDashboardPagesSeeded,
  leanDefaultAllPagesForOverlay,
} from './disasterDashboardPageDefaults.mjs'
import {
  logDisasterDashboardMediaLoadedOnce,
  resolveHazardMediaUrls,
  warnDisasterHazardMediaFallback,
} from './disasterDashboardHazardMedia.mjs'
import { persistTemplateDisasterMediaUrlsIfMissing } from './disasterDashboardMongoMediaPersist.mjs'
import { enrichDisasterDashboardContentWithBackgroundMedia } from './disasterDashboardBackgroundMedia.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const CMS_KNOWN_IDS = (() => {
  try {
    const p = path.join(__dirname, 'data', 'cmsKnownIds.json')
    return JSON.parse(fs.readFileSync(p, 'utf8'))
  } catch {
    return {}
  }
})()

const isKnownMatchedId = (section, matchedId) => {
  const sec = normalizePageKey(section)
  const id = String(matchedId || '').trim().toLowerCase()
  if (!sec || !id) return false
  const list = CMS_KNOWN_IDS[sec]
  return Array.isArray(list) && list.includes(id)
}

const normalize = (v) => String(v ?? '').trim().replace(/^['"]|['"]$/g, '')

/**
 * Temporary typo guard for legacy uploaded disaster audio keys.
 * Some rows were persisted as `auio.m4a`; normalize those to `audio.m4a`
 * so clients can resolve the correct asset without waiting on manual data repair.
 */
function normalizeKnownDisasterMediaTypos(url) {
  const raw = String(url ?? '').trim()
  if (!raw) return raw
  return raw.replace(/\/auio\.m4a(?=([?#].*)?$)/i, '/audio.m4a')
}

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

const inferUploadContextType = (section) => {
  if (section === 'inframodels') return 'model'
  if (section === 'disasterdashboard') return 'disaster'
  if (section === 'learn') return 'learn'
  if (section === 'homepage') return 'homepage'
  if (section === 'pgbc') return 'pgbc'
  return ''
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
  const maxSockets = Math.max(64, Number.parseInt(String(process.env.S3_MAX_SOCKETS ?? '320'), 10) || 320)
  const maxFreeSockets = Math.max(16, Number.parseInt(String(process.env.S3_MAX_FREE_SOCKETS ?? '96'), 10) || 96)
  const socketAcquisitionWarningTimeout = Math.max(
    1000,
    Number.parseInt(String(process.env.S3_SOCKET_ACQUIRE_WARN_MS ?? '20000'), 10) || 20000,
  )
  const httpsAgent = new HttpsAgent({
    keepAlive: true,
    maxSockets,
    maxFreeSockets,
  })
  const client = new S3Client({
    region,
    credentials: {
      accessKeyId,
      secretAccessKey,
      ...(normalize(process.env.AWS_SESSION_TOKEN) ? { sessionToken: normalize(process.env.AWS_SESSION_TOKEN) } : {}),
    },
    requestHandler: new NodeHttpHandler({
      httpsAgent,
      socketAcquisitionWarningTimeout,
    }),
  })
  return { ok: true, client, bucket, region }
}

const mapDocToItem = (doc) => {
  const id = doc.externalKey ? String(doc.externalKey) : String(doc._id)
  let kind = 'video'
  if (doc.type === 'image') kind = 'image'
  else if (doc.type === 'pdf') kind = 'document'
  else if (doc.type === 'audio') kind = 'audio'
  else if (doc.type === 'video') kind = 'video'
  const resolvedRaw =
    (doc.s3Key ? buildPublicS3Url(doc.s3Key) : '') ||
    (typeof doc.url === 'string' && doc.url.trim()) ||
    (extractS3KeyFromPublicUrl(doc.url) ? buildPublicS3Url(extractS3KeyFromPublicUrl(doc.url)) : '') ||
    (doc.s3Key ? buildPublicS3HttpUrl(doc.s3Key) : '') ||
    (extractS3KeyFromPublicUrl(doc.url) ? buildPublicS3HttpUrl(extractS3KeyFromPublicUrl(doc.url)) : '')
  const resolvedUrl = normalizeKnownDisasterMediaTypos(
    String(buildS3Url(resolvedRaw) || buildS3Url(doc.s3Key) || resolvedRaw || '').trim(),
  )
  const displayFile =
    String(doc.fileName || '').trim() || String(doc.title || '').trim() || safeFileName(doc.s3Key.split('/').pop())
  return {
    id,
    assetId: String(doc._id),
    url: resolvedUrl,
    kind,
    title: displayFile,
    fileName: displayFile,
    folder: String(doc.folder ?? ''),
  }
}

/** Rich item for nested disaster buckets (Mongo Content = source of truth). */
function mapDisasterMediaItem(doc) {
  const id = String(doc._id)
  const resolvedRaw =
    (doc.s3Key ? buildPublicS3Url(doc.s3Key) : '') ||
    (typeof doc.url === 'string' && doc.url.trim()) ||
    (extractS3KeyFromPublicUrl(doc.url) ? buildPublicS3Url(extractS3KeyFromPublicUrl(doc.url)) : '') ||
    (doc.s3Key ? buildPublicS3HttpUrl(doc.s3Key) : '') ||
    (extractS3KeyFromPublicUrl(doc.url) ? buildPublicS3HttpUrl(extractS3KeyFromPublicUrl(doc.url)) : '')
  const resolvedUrl = String(buildS3Url(resolvedRaw) || buildS3Url(doc.s3Key) || resolvedRaw || '').trim()
  return {
    id,
    assetId: id,
    section: 'disasterdashboard',
    type: doc.type,
    title: doc.title || safeFileName(String(doc.s3Key || '').split('/').pop()) || 'Media',
    url: resolvedUrl,
    s3Key: doc.s3Key,
    s3KeyNormalized: normalizeS3ObjectKey(String(doc.s3Key || '')),
    folder: String(doc.folder ?? '').toLowerCase(),
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : new Date().toISOString(),
  }
}

const DISASTER_FOLDER_KEYS = [
  'flood',
  'earthquake',
  'cyclone',
  'storm-cyclone',
  'heatwave',
  'cold-wave',
  'landslide',
  'smog',
  'urban-fire',
  'crop-fire',
  'loadshedding',
  'load-shedding',
  'portal',
]

function emptyDisasterFolderBucket() {
  return { images: [], videos: [], audio: [] }
}

function buildDisasterDashboardManifestFromDocs(docs) {
  const buckets = {}
  const ensureBucket = (folderRaw) => {
    const key = String(folderRaw || 'general').toLowerCase()
    if (!buckets[key]) buckets[key] = emptyDisasterFolderBucket()
    return buckets[key]
  }

  for (const fk of DISASTER_FOLDER_KEYS) {
    ensureBucket(fk)
  }

  for (const doc of docs) {
    if (!['image', 'video', 'audio', 'pdf'].includes(doc.type)) continue
    const b = ensureBucket(doc.folder)
    const item = mapDisasterMediaItem(doc)
    if (doc.type === 'image') b.images.push(item)
    else if (doc.type === 'video') b.videos.push(item)
    else if (doc.type === 'audio') b.audio.push(item)
  }

  const sortByUpdated = (a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))
  for (const b of Object.values(buckets)) {
    b.images.sort(sortByUpdated)
    b.videos.sort(sortByUpdated)
    b.audio.sort(sortByUpdated)
  }

  let updatedAt = new Date(0).toISOString()
  for (const d of docs) {
    const u = d.updatedAt ? new Date(d.updatedAt).toISOString() : null
    if (u && u > updatedAt) updatedAt = u
  }
  if (docs.length === 0) updatedAt = new Date().toISOString()

  const flatImages = []
  const flatVideos = []
  const flatAudio = []
  const documents = []
  for (const doc of docs) {
    if (doc.type === 'pdf') {
      documents.push(mapDocToItem(doc))
      continue
    }
    const item = mapDocToItem(doc)
    if (doc.type === 'image') flatImages.push(item)
    else if (doc.type === 'video') flatVideos.push(item)
    else if (doc.type === 'audio') flatAudio.push(item)
  }

  const groupedByFolder = {}
  for (const [folderKey, b] of Object.entries(buckets)) {
    groupedByFolder[folderKey] = {
      image: b.images[0]?.url,
      video: b.videos[0]?.url,
      audio: b.audio[0]?.url,
    }
  }

  const payload = {
    section: 'disasterdashboard',
    updatedAt,
    videos: flatVideos,
    images: flatImages,
    audio: flatAudio,
    documents,
    groupedByFolder,
  }

  for (const fk of DISASTER_FOLDER_KEYS) {
    payload[fk] = buckets[fk] ? { ...buckets[fk] } : emptyDisasterFolderBucket()
  }

  for (const [k, v] of Object.entries(buckets)) {
    if (DISASTER_FOLDER_KEYS.includes(k)) continue
    payload[k] = { ...v }
  }

  return payload
}

function buildManifestFromDocs(section, docs) {
  const sectionLower = String(section ?? '').toLowerCase()
  if (sectionLower === 'disasterdashboard') {
    return buildDisasterDashboardManifestFromDocs(docs)
  }

  const videos = []
  const images = []
  const documents = []

  for (const doc of docs) {
    if (section === 'infraModels' && !['video', 'image', 'pdf'].includes(doc.type)) continue
    if (section === 'pgbc' && doc.type !== 'pdf') continue

    const item = mapDocToItem(doc)

    if (doc.type === 'image') images.push(item)
    else if (doc.type === 'pdf') documents.push(item)
    else if (doc.type === 'audio' || doc.type === 'video') videos.push(item)
  }

  let updatedAt = new Date(0).toISOString()
  for (const d of docs) {
    const u = d.updatedAt ? new Date(d.updatedAt).toISOString() : null
    if (u && u > updatedAt) updatedAt = u
  }
  if (docs.length === 0) updatedAt = new Date().toISOString()

  return {
    section,
    updatedAt,
    videos,
    images,
    documents,
  }
}

/** Stable JSON for GET /api/disaster-dashboard when Mongo is down, empty, or on read errors. */
function mergeDisasterDashboardManifest(base) {
  const empty = buildDisasterDashboardManifestFromDocs([])
  const incoming = base && typeof base === 'object' ? base : {}
  const merged = { ...empty, ...incoming, section: 'disasterdashboard' }
  merged.updatedAt =
    typeof merged.updatedAt === 'string' && merged.updatedAt ? merged.updatedAt : new Date().toISOString()

  const safeBucket = (b) => ({
    images: Array.isArray(b?.images) ? b.images : [],
    videos: Array.isArray(b?.videos) ? b.videos : [],
    audio: Array.isArray(b?.audio) ? b.audio : [],
  })

  for (const fk of DISASTER_FOLDER_KEYS) {
    merged[fk] = safeBucket(merged[fk])
  }

  for (const k of Object.keys(incoming)) {
    if (DISASTER_FOLDER_KEYS.includes(k)) continue
    if (['section', 'updatedAt', 'videos', 'images', 'audio', 'documents', 'groupedByFolder'].includes(k)) {
      continue
    }
    const v = incoming[k]
    if (v && typeof v === 'object' && !Array.isArray(v) && Array.isArray(v.images)) {
      merged[k] = safeBucket(v)
    }
  }

  merged.videos = Array.isArray(merged.videos) ? merged.videos : []
  merged.images = Array.isArray(merged.images) ? merged.images : []
  merged.audio = Array.isArray(merged.audio) ? merged.audio : []
  merged.documents = Array.isArray(merged.documents) ? merged.documents : []

  const groupedByFolder = {}
  for (const k of Object.keys(merged)) {
    const v = merged[k]
    if (!v || typeof v !== 'object' || Array.isArray(v)) continue
    if (!Array.isArray(v.images)) continue
    groupedByFolder[k] = {
      image: v.images[0]?.url,
      video: v.videos?.[0]?.url,
      audio: v.audio?.[0]?.url,
    }
  }
  merged.groupedByFolder =
    typeof incoming.groupedByFolder === 'object' && incoming.groupedByFolder
      ? { ...incoming.groupedByFolder, ...groupedByFolder }
      : groupedByFolder

  return merged
}

function firstNonEmptyMediaUrl(...candidates) {
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim()) return normalizeKnownDisasterMediaTypos(c.trim())
    if (c && typeof c === 'object' && !Array.isArray(c) && typeof c.url === 'string' && c.url.trim()) {
      return normalizeKnownDisasterMediaTypos(c.url.trim())
    }
    if (Array.isArray(c)) {
      for (const x of c) {
        if (typeof x === 'string' && x.trim()) return normalizeKnownDisasterMediaTypos(x.trim())
        if (x && typeof x === 'object' && typeof x.url === 'string' && x.url.trim()) {
          return normalizeKnownDisasterMediaTypos(x.url.trim())
        }
      }
    }
  }
  return ''
}

function isTemplateHazardMediaUrl(hazardId, mediaKind, value) {
  const hid = String(hazardId ?? '').trim().toLowerCase()
  const url = String(value ?? '').trim()
  const kind = String(mediaKind ?? '').trim().toLowerCase()
  if (!hid || !url || !['video', 'audio', 'image'].includes(kind)) return false
  const fileName = kind === 'video' ? 'video.mp4' : kind === 'audio' ? 'audio.m4a' : 'image.png'
  const escapedHid = hid.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const escapedFile = fileName.replace('.', '\\.')
  return new RegExp(
    `/(?:api/media/s3/)?(?:resilience360|universal-cms)/disaster-dashboard/${escapedHid}/${escapedFile}(?:[?#]|$)`,
    'i',
  ).test(url)
}

function preferResolvedHazardMediaUrl(hazardId, mediaKind, incoming, existing) {
  const next = normalizeKnownDisasterMediaTypos(firstNonEmptyMediaUrl(incoming))
  const prev = normalizeKnownDisasterMediaTypos(firstNonEmptyMediaUrl(existing))
  if (!next) return prev
  if (!prev) return next
  if (isTemplateHazardMediaUrl(hazardId, mediaKind, next) && !isTemplateHazardMediaUrl(hazardId, mediaKind, prev)) {
    return prev
  }
  return next
}

/**
 * Merges DisasterDashboardPage docs into the legacy manifest shape and exposes `pages` for the portal UI.
 * Non-empty CMS URLs override folder rows in `groupedByFolder` (same keys as hazard / portal).
 */
function overlayDisasterPagesOntoManifest(baseManifest, pageDocs) {
  const merged = mergeDisasterDashboardManifest(baseManifest)
  const docs = Array.isArray(pageDocs) ? pageDocs : []
  const hazardDocs = docs.filter((p) => String(p.hazardId ?? '').trim().toLowerCase() !== 'portal')

  merged.pages = hazardDocs
    .map((p) => {
      const hid = String(p.hazardId ?? '').trim().toLowerCase()
      const fallbackRow = merged.groupedByFolder?.[hid] || {}
      const c = p.content && typeof p.content === 'object' ? p.content : {}
      const media = resolveHazardMediaUrls(p.hazardId, c)
      return {
        pageId: p.pageId,
        hazardId: p.hazardId,
        title: p.title,
        order: p.order,
        updatedAt: p.updatedAt ? new Date(p.updatedAt).toISOString() : new Date().toISOString(),
        icon: p.content?.icon,
        cardColorClass: p.content?.cardColorClass,
        description: typeof p.content?.description === 'string' ? p.content.description : undefined,
        backgroundImage: typeof p.content?.backgroundImage === 'string' ? p.content.backgroundImage : undefined,
        media: {
          video: preferResolvedHazardMediaUrl(hid, 'video', media.video, fallbackRow.video),
          audio: preferResolvedHazardMediaUrl(hid, 'audio', media.audio, fallbackRow.audio),
          image: preferResolvedHazardMediaUrl(hid, 'image', media.image, fallbackRow.image),
        },
      }
    })
    .sort((a, b) => Number(a.order) - Number(b.order))

  if (docs.length === 0) return merged

  const gf =
    merged.groupedByFolder && typeof merged.groupedByFolder === 'object' ? { ...merged.groupedByFolder } : {}

  for (const p of docs) {
    const hid = String(p.hazardId ?? '').trim().toLowerCase()
    if (!hid) continue
    const c = p.content && typeof p.content === 'object' ? p.content : {}
    const media = resolveHazardMediaUrls(hid, c)
    warnDisasterHazardMediaFallback(hid, c)
    const gm = c.guidanceMedia && typeof c.guidanceMedia === 'object' ? c.guidanceMedia : {}
    const image = firstNonEmptyMediaUrl(media.image, gm.image, c.images, c.backgroundImage)
    const video = firstNonEmptyMediaUrl(media.video, gm.video, c.videos, c.backgroundVideo)
    const audio = firstNonEmptyMediaUrl(media.audio, gm.audio, c.audios)
    const row = { ...(gf[hid] || {}) }
    if (image) row.image = preferResolvedHazardMediaUrl(hid, 'image', image, row.image)
    if (video) row.video = preferResolvedHazardMediaUrl(hid, 'video', video, row.video)
    if (audio) row.audio = preferResolvedHazardMediaUrl(hid, 'audio', audio, row.audio)
    gf[hid] = row
  }

  const mergeGroupedFolderRow = (toKey, fromKey) => {
    const fr = gf[fromKey]
    if (!fr || typeof fr !== 'object') return
    const toExisting = gf[toKey] && typeof gf[toKey] === 'object' ? gf[toKey] : {}
    gf[toKey] = {
      ...toExisting,
      image: firstNonEmptyMediaUrl(toExisting.image, fr.image),
      video: firstNonEmptyMediaUrl(toExisting.video, fr.video),
      audio: firstNonEmptyMediaUrl(toExisting.audio, fr.audio),
    }
  }
  mergeGroupedFolderRow('storm-cyclone', 'cyclone')
  mergeGroupedFolderRow('load-shedding', 'loadshedding')
  mergeGroupedFolderRow('load-shedding', 'loadscheduling')

  merged.groupedByFolder = gf
  return merged
}

function buildDisasterDashboardHttpBody(manifest, pageDocs) {
  const body = withDisasterDashboardStatus(overlayDisasterPagesOntoManifest(manifest, pageDocs))
  logDisasterDashboardMediaLoadedOnce({ hazardPages: Array.isArray(body.pages) ? body.pages.length : 0 })
  return body
}

/** Portal + admin expect `{ pages, status: 'ok', ...manifest }` for GET /api/disaster-dashboard. */
function withDisasterDashboardStatus(manifest) {
  return { ...manifest, status: 'ok' }
}

async function resolveDisasterDashboardPageDocs() {
  const defaults = leanDefaultAllPagesForOverlay()
  const withBackground = (docs) =>
    (Array.isArray(docs) ? docs : []).map((p) => ({
      ...p,
      content: enrichDisasterDashboardContentWithBackgroundMedia(String(p.hazardId ?? ''), p.content),
    }))
  try {
    await ensureDisasterDashboardPagesSeeded(DisasterDashboardPage)
    await persistTemplateDisasterMediaUrlsIfMissing()
    let pageDocs = await DisasterDashboardPage.find({ section: 'disasterdashboard' })
      .sort({ order: 1 })
      .lean()
      .exec()
    pageDocs = withBackground(pageDocs)
    const hazards = pageDocs.filter((p) => String(p.hazardId ?? '').trim().toLowerCase() !== 'portal')
    if (hazards.length === 0) {
      console.warn('[cms] Disaster dashboard: Mongo returned no hazard pages after seed attempt — using in-memory defaults')
      return { pageDocs: withBackground(defaults), usedDefaults: true }
    }
    return { pageDocs, usedDefaults: false }
  } catch (e) {
    console.error('[cms] Disaster dashboard page resolution failed:', e)
    return { pageDocs: withBackground(defaults), usedDefaults: true }
  }
}

const sanitizePageId = (raw) => {
  const s = String(raw ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9-_]/g, '')
  return s.length > 0 && s.length <= 128 ? s : null
}

export function registerCmsMongoRoutes(app, { requireAdminSession }) {
  const enableStreamUpload = ['1', 'true', 'yes'].includes(
    String(process.env.R360_CMS_UPLOAD_STREAM ?? '1').trim().toLowerCase(),
  )
  const maxUploadMb =
    Number.parseInt(String(process.env.CMS_UPLOAD_MAX_MB ?? '300'), 10) || 300
  const upload =
    enableStreamUpload && isS3CmsConfigured() ?
      createCmsStagingMulterS3({ fileSizeMb: maxUploadMb })
    : multer({
        storage: multer.memoryStorage(),
        limits: { fileSize: 280 * 1024 * 1024 },
      })

  const safeDeleteStagingKey = (reason, key) => {
    const k = String(key ?? '').trim()
    if (!k) return Promise.resolve()
    return deleteS3ObjectByKey(k).catch((e) =>
      console.warn('[cms]', reason, '- staging rollback delete failed:', e?.message || e),
    )
  }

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
      
      if (resolvedSection === 'disasterdashboard') {
        console.warn('[cms] GET disaster-dashboard: Mongo disconnected — returning default hazard pages + status ok')
        const fallbackDocs = leanDefaultAllPagesForOverlay()
        res.json(
          buildDisasterDashboardHttpBody(
            mergeDisasterDashboardManifest({
              section: 'disasterdashboard',
              updatedAt: new Date().toISOString(),
              videos: [],
              images: [],
              documents: [],
              groupedByFolder: {},
            }),
            fallbackDocs,
          ),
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
      const manifest =
        docs.length > 0 ? buildManifestFromDocs(section, docs) : ((await buildHybridSectionPayload(section)) || buildManifestFromDocs(section, docs))
      res.setHeader('Cache-Control', 'no-store')
      
      if (section === 'disasterdashboard') {
        if (!docs.length) {
          console.info('[cms] GET disaster-dashboard: no Content rows for section — safe manifest with empty groupedByFolder')
        }
        const { pageDocs } = await resolveDisasterDashboardPageDocs()
        res.json(buildDisasterDashboardHttpBody(manifest, pageDocs))
      } else {
        res.json(manifest)
      }
    } catch (error) {
      console.error('[cms] sendSectionManifest failed:', error)
      if (section === 'disasterdashboard') {
        console.error('[cms] GET disaster-dashboard: manifest query failed — returning 200 safe JSON (no 500)')
        res.setHeader('Cache-Control', 'no-store')
        
        const fallbackDocs = leanDefaultAllPagesForOverlay()
        res.status(200).json(
          buildDisasterDashboardHttpBody(
            mergeDisasterDashboardManifest({
              section: 'disasterdashboard',
              updatedAt: new Date().toISOString(),
              videos: [],
              images: [],
              documents: [],
              groupedByFolder: {},
            }),
            fallbackDocs,
          ),
        )
        return
      }
      res.status(500).json({ error: 'Internal server error' })
    }
  }

  app.get('/api/content/:section', (req, res) => sendSectionManifest(req, res))
  app.get('/content/:section', (req, res) => sendSectionManifest(req, res))
  app.get('/api/disaster-dashboard', (req, res) => sendSectionManifest(req, res, 'disasterdashboard'))

  app.get('/api/disaster-dashboard/:pageId', async (req, res) => {
    const pageId = sanitizePageId(req.params.pageId)
    if (!pageId) {
      res.status(400).json({ error: 'Invalid pageId.' })
      return
    }
    if (!isMongoConnected()) {
      res.setHeader('Cache-Control', 'no-store')
      
      res.status(200).json({
        section: 'disasterdashboard',
        pageId,
        hazardId: '',
        title: '',
        order: 0,
        content: enrichDisasterDashboardContentWithBackgroundMedia('', {}),
        styles: {},
      })
      return
    }
    try {
      const doc = await DisasterDashboardPage.findOne({ section: 'disasterdashboard', pageId }).lean().exec()
      if (!doc) {
        res.setHeader('Cache-Control', 'no-store')
        
        res.status(200).json({
          section: 'disasterdashboard',
          pageId,
          hazardId: '',
          title: '',
          order: 0,
          content: enrichDisasterDashboardContentWithBackgroundMedia('', {}),
          styles: {},
        })
        return
      }
      res.setHeader('Cache-Control', 'no-store')
      
      const hid = String(doc.hazardId ?? '').trim().toLowerCase()
      const baseContent = doc.content && typeof doc.content === 'object' ? { ...doc.content } : {}
      const enrichedBase = enrichDisasterDashboardContentWithBackgroundMedia(hid, baseContent)
      let outDoc = { ...doc, content: enrichedBase }
      if (hid && hid !== 'portal') {
        const media = resolveHazardMediaUrls(hid, enrichedBase)
        warnDisasterHazardMediaFallback(hid, doc.content)
        outDoc = {
          ...doc,
          content: {
            ...enrichedBase,
            media: {
              video: media.video,
              audio: media.audio,
              image: media.image,
            },
          },
        }
      }
      res.json(outDoc)
    } catch (err) {
      console.error('[cms] GET disaster-dashboard page failed:', err)
      res.status(500).json({ error: 'Internal server error' })
    }
  })

  app.post('/api/admin/disaster-dashboard', async (req, res) => {
    const session = requireAdminSession(req, res)
    if (!session) return
    if (!isMongoConnected()) {
      res.status(503).json({ error: 'Database unavailable.' })
      return
    }
    const body = req.body && typeof req.body === 'object' ? req.body : {}
    const pageId = sanitizePageId(body.pageId)
    const hazardId = sanitizeFolderSegment(body.hazardId ?? '')
    if (!pageId || !hazardId) {
      res.status(400).json({ error: 'pageId and hazardId are required.' })
      return
    }
    const title = String(body.title ?? '').trim()
    const order = Number.isFinite(Number(body.order)) ? Number(body.order) : 0
    const content = body.content && typeof body.content === 'object' ? body.content : {}
    const styles = body.styles && typeof body.styles === 'object' ? body.styles : {}

    try {
      const doc = await DisasterDashboardPage.findOneAndUpdate(
        { section: 'disasterdashboard', pageId },
        {
          $set: {
            section: 'disasterdashboard',
            pageId,
            hazardId,
            title,
            order,
            content,
            styles,
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      )
        .lean()
        .exec()
      res.json({ success: true, page: doc })
    } catch (err) {
      console.error('[cms] POST disaster-dashboard failed:', err)
      res.status(500).json({ error: 'Internal server error' })
    }
  })

  app.delete('/api/admin/disaster-dashboard/:pageId', async (req, res) => {
    const session = requireAdminSession(req, res)
    if (!session) return
    const pageId = sanitizePageId(req.params.pageId)
    if (!pageId) {
      res.status(400).json({ error: 'Invalid pageId.' })
      return
    }
    try {
      const result = await DisasterDashboardPage.deleteOne({ section: 'disasterdashboard', pageId }).exec()
      if (result.deletedCount === 0) {
        res.status(404).json({ error: 'Not found.' })
        return
      }
      res.json({ success: true })
    } catch (err) {
      console.error('[cms] DELETE disaster-dashboard failed:', err)
      res.status(500).json({ error: 'Internal server error' })
    }
  })

  app.post('/api/admin/upload', upload.single('file'), async (req, res) => {
    const session = requireAdminSession(req, res)
    if (!session) return

    const stagingKey = isStagedMulterS3File(req.file) ? normalizeS3ObjectKey(req.file.key) : ''
    const hasBufferedBody = Buffer.isBuffer(req.file?.buffer) && req.file.buffer.length > 0

    if (!req.file || (!hasBufferedBody && !stagingKey)) {
      res.status(400).json({ error: 'file is required.' })
      return
    }

    const rollbackObjectKeys = async (keys) => {
      const unique = [...new Set(keys.map((x) => String(x ?? '').trim()).filter(Boolean))]
      for (const k of unique) {
        // eslint-disable-next-line no-await-in-loop
        await safeDeleteStagingKey('upload-rollback', k)
      }
    }

    const section = sanitizeSection(req.body?.section ?? req.body?.sectionName)
    if (!section) {
      await rollbackObjectKeys([stagingKey])
      res.status(400).json({ error: 'Invalid section.' })
      return
    }

    const ext = pathExt(req.file.originalname || '')
    if (!ALLOWED_EXT.has(ext)) {
      await rollbackObjectKeys([stagingKey])
      res.status(400).json({ error: `File type not allowed: ${ext || 'unknown'}` })
      return
    }

    const folder = sanitizeFolderSegment(req.body?.folder ?? 'general')
    let type = String(req.body?.type ?? '').trim().toLowerCase()
    if (!type) type = inferTypeFromMime(req.file.mimetype, req.file.originalname)
    if (!['video', 'image', 'pdf', 'audio'].includes(type)) {
      await rollbackObjectKeys([stagingKey])
      res.status(400).json({ error: 'type must be video, image, pdf, or audio.' })
      return
    }

    const title = String(req.body?.title ?? '').trim()
    const externalKey = String(req.body?.targetId ?? req.body?.externalKey ?? '').trim()
    const knownSection =
      section === 'inframodels' ? 'infra-models'
      : section === 'disasterdashboard' ? 'disaster-dashboard'
      : section
    if (Object.prototype.hasOwnProperty.call(CMS_KNOWN_IDS, knownSection)) {
      if (!externalKey) {
        await rollbackObjectKeys([stagingKey])
        res.status(400).json({ error: `targetId/matchedId is required for section ${knownSection}.` })
        return
      }
      if (!isKnownMatchedId(knownSection, externalKey)) {
        await rollbackObjectKeys([stagingKey])
        res.status(400).json({ error: `Invalid targetId "${externalKey}" for section ${knownSection}.` })
        return
      }
    }

    const s3 = getS3ClientAndBucket()
    if (!s3.ok) {
      await rollbackObjectKeys([stagingKey])
      res.status(503).json({ error: s3.error })
      return
    }

    let mediaSection = section
    if (section === 'inframodels') mediaSection = 'infra-models'
    else if (section === 'disasterdashboard') mediaSection = 'disaster-dashboard'

    const safeOriginal = safeFileName(req.file.originalname)
    const contextType = inferUploadContextType(section)
    const managedKey = buildManagedS3Key({
      contextType,
      contextName: req.body?.modelName || req.body?.disasterType || req.body?.targetId || req.body?.name || folder,
      mediaKind: inferMediaKind({ explicitType: type, mimeType: req.file.mimetype, originalName: req.file.originalname }),
      originalName: req.file.originalname,
      fallbackSection: section,
      fallbackId: folder,
    })
    const pageKey =
      normalizePageKey(mediaSection) === 'learn-and-train' ||
      normalizePageKey(mediaSection) === 'learnandtrain' ||
      normalizePageKey(mediaSection) === 'learntrain' ?
        'learn'
      : normalizePageKey(mediaSection)
    const subsection = normalizePageKey(externalKey || folder || 'general')
    const rawKey =
      managedKey && String(managedKey).startsWith('universal-cms/') ?
        managedKey
      : `universal-cms/${pageKey}/${subsection}/${Date.now()}-${safeOriginal}`
    const s3Key = normalizeS3ObjectKey(rawKey)
    if (!s3Key) {
      await rollbackObjectKeys([stagingKey])
      res.status(400).json({ error: 's3Key is required for upload.' })
      return
    }

    try {
      if (hasBufferedBody) {
        await s3.client.send(
          new PutObjectCommand({
            Bucket: s3.bucket,
            Key: s3Key,
            Body: req.file.buffer,
            ContentType: req.file.mimetype || 'application/octet-stream',
          }),
        )
      } else {
        await copyS3ObjectWithinBucket(stagingKey, s3Key)
      }
    } catch (err) {
      console.error('[cms] S3 upload/promote failed:', err)
      await rollbackObjectKeys(hasBufferedBody ? [s3Key] : [stagingKey])
      res.status(502).json({ error: 'S3 upload failed', detail: String(err?.message ?? err) })
      return
    }

    const url = buildPublicS3Url(s3Key)

    try {
      const doc = await Content.create({
        section,
        type,
        title: title || safeOriginal,
        fileName: safeOriginal,
        url,
        ...(type === 'image' ? { image: url } : {}),
        ...(type === 'video' ? { video: url } : {}),
        ...(type === 'pdf' ? { pdf: url } : {}),
        ...(type === 'audio' ? { audio: url } : {}),
        folder,
        s3Key,
        s3KeyNormalized: s3Key,
        externalKey,
      })
      await upsertS3MediaFromKey(s3Key)
      let mediaLibResult = null
      try {
        mediaLibResult = await registerCmsMediaRecord({
          section: normalizePageKey(mediaSection),
          url,
          s3Key,
          contentType: req.file.mimetype || 'application/octet-stream',
          type: type === 'pdf' ? 'pdf' : type === 'image' ? 'image' : type === 'audio' ? 'audio' : 'video',
          isActive: true,
          source: 'upload',
          folder,
          matchedId: externalKey || '',
          fileName: safeOriginal,
        })
      } catch (mirrorErr) {
        console.error('[cms] registerCmsMediaRecord failed:', mirrorErr?.message || mirrorErr)
      }
      if (!mediaLibResult && isMongoConnected()) {
        const resolvedType = type === 'pdf' ? 'pdf' : type === 'image' ? 'image' : type === 'audio' ? 'audio' : 'video'
        try {
          await CmsMediaLibrary.findOneAndUpdate(
            { s3Key },
            {
              $set: {
                page: pageKey,
                section: subsection,
                url,
                contentType: req.file.mimetype || 'application/octet-stream',
                type: resolvedType,
                isActive: true,
                source: 'upload',
                folder,
                matchedId: externalKey || '',
                fileName: safeOriginal,
                updatedAt: new Date(),
              },
            },
            { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true },
          ).exec()
          console.log('[cms] cms_media_library recovered via force upsert', { s3Key })
        } catch (forceErr) {
          console.error('[cms] CRITICAL: cms_media_library force upsert failed:', forceErr?.message || forceErr)
        }
      }

      await rollbackObjectKeys([stagingKey])

      res.status(201).json({
        success: true,
        url,
        id: doc._id.toString(),
        item: mapDocToItem(doc),
      })
    } catch (err) {
      console.error('[cms] Mongo save failed:', err)
      await rollbackObjectKeys([s3Key, stagingKey])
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
