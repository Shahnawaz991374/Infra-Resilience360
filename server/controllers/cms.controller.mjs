/**
 * Generic page-level CMS (Mongo `page_config` collection).
 * `elements` is stored as an object map: { [elementId]: { text, styles, media, ... } }.
 * Media library (`cms_media_library`) indexes every S3 object for discovery & deletes.
 */
import express from 'express'
import multer from 'multer'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import mongoose from 'mongoose'
import { PageConfig } from '../models/PageConfig.js'
import { getMongoConnectionState, isMongoConnected } from '../mongoConnection.mjs'
import {
  buildPublicS3MediaUrl,
  isS3CmsConfigured,
  normalizeS3ObjectKey,
  uploadBufferToS3,
  extractS3KeyFromPublicUrl,
  rewriteCmsOutboundMediaUrls,
} from '../s3CmsHelpers.mjs'
import {
  bustS3UrlsInJson,
  deactivateCmsMediaRecord,
  deleteCmsMediaById,
  deleteCmsMediaByPublicUrl,
  inferMediaTypeFromMime,
  listAllMedia,
  listMediaBySection,
  normalizePageKey,
  registerCmsMediaRecord,
  serializeMediaDoc,
  updateCmsMediaRecordFields,
} from '../cmsMediaLibraryHelpers.mjs'
import { runMediaAiMapFromS3 } from '../mediaAiMapFromS3.mjs'
import { buildManagedS3Key, inferMediaKind } from '../mediaKeyRouting.mjs'
import { runCmsMediaLibraryAutoSync, fixMissingUrls } from '../s3AutoSync.mjs'
import { DisasterDashboardPage } from '../models/DisasterDashboardPage.js'
import { DisasterVideoMetadata } from '../models/DisasterVideoMetadata.js'
import { presignGetObjectUrl } from '../s3PresignedGet.mjs'
import { ensureDisasterDashboardPagesSeeded } from '../disasterDashboardPageDefaults.mjs'
import {
  logDisasterDashboardMediaLoadedOnce,
  resolveHazardMediaUrls,
  warnDisasterHazardMediaFallback,
} from '../disasterDashboardHazardMedia.mjs'
import { resolveCmsBackgroundMedia } from '../resolveCmsBackgroundMedia.mjs'

const safeString = (v) => String(v ?? '').trim()
const __dirname = path.dirname(fileURLToPath(import.meta.url))

/** When `page_config` has no rows or empty `elements`, public GET still returns a stable envelope (never 404). */
const PUBLIC_CMS_PAGE_DEFAULTS = {
  homepage: {
    title: 'Resilience360',
    sections: [{ type: 'content', title: 'Home' }],
  },
  'disaster-dashboard': {
    title: 'Disaster Dashboard',
    sections: [{ type: 'dashboard', title: 'Live disaster intelligence' }],
  },
  'apply-region': {
    title: 'Construct in My Region',
    sections: [{ type: 'guidance', title: 'Regional Construction Guidance' }],
  },
  learn: {
    title: 'Learn & Train',
    sections: [{ type: 'content', title: 'Learning content' }],
  },
  retrofit: {
    title: 'Retrofit',
    sections: [{ type: 'content', title: 'Retrofit tools' }],
  },
  'smart-construction': {
    title: 'Smart Construction',
    sections: [{ type: 'content', title: 'Construction guidance' }],
  },
  'retrofit-calculator': {
    title: 'Retrofit Calculator',
    sections: [{ type: 'calculator', title: 'Structural retrofit assessment' }],
  },
}

function isElementsMapEmpty(elements) {
  if (!elements || typeof elements !== 'object' || Array.isArray(elements)) return true
  return Object.keys(elements).length === 0
}

function attachBackgroundMediaEnvelope(payload) {
  if (!payload || typeof payload !== 'object') {
    return { backgroundMedia: { video: '', image: '' } }
  }
  const bm = payload.backgroundMedia
  if (!bm || typeof bm !== 'object' || Array.isArray(bm)) {
    return { ...payload, backgroundMedia: { video: '', image: '' } }
  }
  return {
    ...payload,
    backgroundMedia: {
      video: typeof bm.video === 'string' ? bm.video : '',
      image: typeof bm.image === 'string' ? bm.image : '',
    },
  }
}

/** Merge stored `backgroundMedia` with a PATCH: non-empty strings win; never wipe with empty. */
function mergeBackgroundMediaForUpsert(previous, incoming) {
  const prev =
    previous && typeof previous === 'object' && !Array.isArray(previous) ?
      { video: safeString(previous.video), image: safeString(previous.image) }
    : { video: '', image: '' }
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) {
    return prev
  }
  const out = { ...prev }
  if (typeof incoming.video === 'string' && incoming.video.trim()) out.video = incoming.video.trim()
  if (typeof incoming.image === 'string' && incoming.image.trim()) out.image = incoming.image.trim()
  return out
}

/** Adds `success` and per-page defaults when `elements` is empty so clients always get JSON 200 + stable shape. */
function finalizePublicCmsPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    return rewriteCmsOutboundMediaUrls(
      attachBackgroundMediaEnvelope({
        success: true,
        page: 'homepage',
        elements: {},
        mediaLibrary: [],
        updatedAt: null,
        ...PUBLIC_CMS_PAGE_DEFAULTS.homepage,
      }),
    )
  }
  const page = typeof payload.page === 'string' ? payload.page : ''
  const defaults = page && PUBLIC_CMS_PAGE_DEFAULTS[page] ? PUBLIC_CMS_PAGE_DEFAULTS[page] : null
  const base =
    defaults && isElementsMapEmpty(payload.elements) ? { ...payload, ...defaults, page } : payload
  return rewriteCmsOutboundMediaUrls(attachBackgroundMediaEnvelope({ ...base, success: true }))
}

async function attachDisasterDashboardHazardsToPayload(payload) {
  if (!payload || typeof payload !== 'object') return payload
  const pk = normalizePageKey(payload.page)
  if (pk !== 'disaster-dashboard') return payload
  if (!isMongoConnected()) {
    return { ...payload, hazards: [] }
  }
  try {
    await ensureDisasterDashboardPagesSeeded(DisasterDashboardPage)
    const docs = await DisasterDashboardPage.find({
      section: 'disasterdashboard',
      hazardId: { $ne: 'portal' },
    })
      .sort({ order: 1 })
      .lean()
      .exec()
    const hazards = docs.map((p) => {
      const c = p.content && typeof p.content === 'object' ? p.content : {}
      const media = resolveHazardMediaUrls(p.hazardId, c)
      warnDisasterHazardMediaFallback(p.hazardId, c)
      return {
        id: p.hazardId,
        name: p.title,
        media: { video: media.video, audio: media.audio, image: media.image },
      }
    })
    logDisasterDashboardMediaLoadedOnce({ hazardsFromCms: hazards.length })
    return { ...payload, hazards }
  } catch (e) {
    console.warn('[cms] disaster-dashboard hazards merge failed:', e?.message || e)
    return { ...payload, hazards: [] }
  }
}

function loadKnownIds() {
  try {
    const p = path.join(__dirname, '..', 'data', 'cmsKnownIds.json')
    const raw = fs.readFileSync(p, 'utf8')
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

const CMS_KNOWN_IDS = loadKnownIds()

function isKnownMatchedId(section, matchedId) {
  const sec = normalizePageKey(section)
  const id = safeString(matchedId).toLowerCase()
  if (!sec || !id) return false
  const list = CMS_KNOWN_IDS[sec]
  return Array.isArray(list) && list.includes(id)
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

function sanitizeFilename(name) {
  const base = String(name || '')
    .split(/[/\\]/)
    .pop() || 'upload.bin'
  return base.replace(/[^a-zA-Z0-9._-]+/g, '_')
}

const inferUploadContextType = (sectionOrPage) => {
  const s = String(sectionOrPage || '').toLowerCase()
  if (s === 'inframodels' || s === 'infra-models') return 'model'
  if (s === 'disasterdashboard' || s === 'disaster-dashboard') return 'disaster'
  if (s === 'learn' || s === 'learn-and-train') return 'learn'
  if (s === 'homepage') return 'homepage'
  if (s === 'pgbc') return 'pgbc'
  return ''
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

/**
 * Top-level merge: each element id in the POST body replaces that id’s stored document (incoming wins).
 * Incoming `null` removes that element id (admin delete / reorder cleanup).
 */
function mergePageElementMaps(prevRaw, incomingRaw) {
  const prev = normalizeElementsPayload(prevRaw)
  const incoming = normalizeElementsPayload(incomingRaw)
  const out = { ...prev }
  for (const [k, v] of Object.entries(incoming)) {
    if (v === null) {
      delete out[k]
      continue
    }
    out[k] = v
  }
  return out
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 120 * 1024 * 1024 },
})

async function loadMediaLibraryForPage(page) {
  try {
    const rows = await listMediaBySection(page)
    return rows
      .map((r) => {
        console.log('[API MEDIA URL]', r._id, r.url)
        const item = serializeMediaDoc(r)
        if (item && !safeString(item.url)) {
          console.warn('[API MEDIA missing url]', String(r._id ?? ''), { section: r.section, s3Key: r.s3Key })
        }
        return item
      })
      .filter(Boolean)
  } catch (e) {
    console.error('[page-config] media library read failed:', e?.message || e)
    return []
  }
}

/** Shared Mongo read for public GET /api/page-config and GET /api/cms (single source of truth). */
async function readPageConfigJsonPayload(pageKey) {
  const page = normalizePageKey(pageKey)
  if (!page) return { error: 'missing_page' }
  try {
    if (!isMongoConnected()) {
      const backgroundMedia = await resolveCmsBackgroundMedia(page, {}, [])
      return { page, elements: {}, mediaLibrary: [], updatedAt: null, backgroundMedia }
    }
    const mediaLibrary = await loadMediaLibraryForPage(page)
    const doc = await PageConfig.findOne({ page }).lean().exec()
    if (!doc) {
      const backgroundMedia = await resolveCmsBackgroundMedia(page, {}, mediaLibrary)
      return { page, elements: {}, mediaLibrary, updatedAt: null, backgroundMedia }
    }
    const elementsRaw =
      doc.elements && typeof doc.elements === 'object' && !Array.isArray(doc.elements) ?
        doc.elements
      : normalizeElementsPayload(doc.elements)
    const vTok = doc.updatedAt ? new Date(doc.updatedAt).getTime() : Date.now()
    const elements = bustS3UrlsInJson(elementsRaw, vTok)
    const backgroundMedia = await resolveCmsBackgroundMedia(page, doc, mediaLibrary)
    return {
      page: doc.page,
      elements,
      mediaLibrary,
      updatedAt: doc.updatedAt ?? null,
      backgroundMedia,
    }
  } catch (e) {
    console.error('[page-config] GET failed:', e)
    const backgroundMedia = await resolveCmsBackgroundMedia(page, {}, [])
    return { page, elements: {}, mediaLibrary: [], updatedAt: null, backgroundMedia }
  }
}

export async function respondPublicCmsRead(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  try {
    let page = normalizePageKey(req.query?.page ?? req.query?.slug ?? '')
    const sectionRaw = String(req.query?.section ?? '').trim().toLowerCase()
    if (!page && sectionRaw) {
      page = sectionRaw === 'learn' ? 'learn' : normalizePageKey(sectionRaw)
    }
    if (!page) {
      page = 'homepage'
    }
    const payload = await readPageConfigJsonPayload(page)
    if (payload?.error === 'missing_page') {
      const fallback = await readPageConfigJsonPayload('homepage')
      const body =
        fallback?.error === 'missing_page' ?
          { page: 'homepage', elements: {}, mediaLibrary: [], updatedAt: null }
        : fallback
      return res.json(
        rewriteCmsOutboundMediaUrls(await attachDisasterDashboardHazardsToPayload(finalizePublicCmsPayload(body))),
      )
    }
    return res.json(
      rewriteCmsOutboundMediaUrls(await attachDisasterDashboardHazardsToPayload(finalizePublicCmsPayload(payload))),
    )
  } catch (e) {
    console.error('[cms] GET /api/cms fatal error — returning safe homepage envelope:', e?.message || e)
    try {
      const emergency = await readPageConfigJsonPayload('homepage')
      const body =
        emergency?.error === 'missing_page' ?
          { page: 'homepage', elements: {}, mediaLibrary: [], updatedAt: null }
        : emergency
      return res.status(200).json(
        rewriteCmsOutboundMediaUrls(await attachDisasterDashboardHazardsToPayload(finalizePublicCmsPayload(body))),
      )
    } catch (e2) {
      return res.status(200).json(
        rewriteCmsOutboundMediaUrls(
          finalizePublicCmsPayload({ page: 'homepage', elements: {}, mediaLibrary: [], updatedAt: null }),
        ),
      )
    }
  }
}

/**
 * Public: Mongo metadata (optional) + CMS hazard page → time-limited S3 GET URL.
 * Falls back to `resilience360/disaster-dashboard/{slug}/video.mp4` when Mongo has no key (S3 remains source of truth).
 */
export async function respondPublicDisasterMediaPresign(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  const raw = safeString(req.params.disaster)
  const disaster = raw.toLowerCase()
  console.log('🎬 Media route hit:', disaster)
  if (!disaster || disaster === 's3') {
    return res.status(400).json({ error: 'Invalid disaster id.', videoUrl: '', title: '', description: '' })
  }
  if (disaster === 'portal') {
    return res.status(404).json({ error: 'video not available', videoUrl: '', title: '', description: '' })
  }

  let title = ''
  let description = ''
  let s3Key = ''

  try {
    if (isMongoConnected()) {
      const meta = await DisasterVideoMetadata.findOne({ disaster }).lean().exec()
      if (meta && safeString(meta.s3Key)) {
        s3Key = normalizeS3ObjectKey(meta.s3Key)
        title = safeString(meta.title)
        description = safeString(meta.description)
      }
    }

    if (!s3Key && isMongoConnected()) {
      const escaped = disaster.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const page = await DisasterDashboardPage.findOne({
        section: 'disasterdashboard',
        hazardId: new RegExp(`^${escaped}$`, 'i'),
      })
        .lean()
        .exec()
      if (page) {
        title = title || safeString(page.title)
        const content = page.content && typeof page.content === 'object' ? page.content : {}
        const media = resolveHazardMediaUrls(page.hazardId, content)
        const videoUrl = safeString(media.video)
        if (videoUrl) {
          s3Key =
            extractS3KeyFromPublicUrl(videoUrl) ||
            (!/^https?:\/\//i.test(videoUrl) ? normalizeS3ObjectKey(videoUrl) : '') ||
            s3Key
        }
        if (!s3Key) {
          const hid = safeString(page.hazardId).toLowerCase()
          if (hid && hid !== 'portal') {
            s3Key = normalizeS3ObjectKey(`resilience360/disaster-dashboard/${hid}/video.mp4`)
          }
        }
      }
    }

    if (!s3Key) {
      s3Key = normalizeS3ObjectKey(`resilience360/disaster-dashboard/${disaster}/video.mp4`)
    }

    if (!s3Key) {
      return res.status(404).json({ error: 'video not available', videoUrl: '', title: '', description: '' })
    }

    if (!isS3CmsConfigured()) {
      return res.status(503).json({ error: 'S3 is not configured.', videoUrl: '', title: '', description: '' })
    }

    const ttlRaw = Number(process.env.S3_DISASTER_MEDIA_PRESIGN_SECONDS ?? 900)
    const ttl = Math.min(900, Math.max(300, Number.isFinite(ttlRaw) ? ttlRaw : 900))
    const videoUrl = await presignGetObjectUrl(s3Key, ttl)
    return res.json({ videoUrl, title, description })
  } catch (e) {
    console.error('[media/:disaster] presign or lookup failed:', disaster, e?.message || e)
    return res.status(500).json({
      error: 'Signed URL failed',
      videoUrl: '',
      title,
      description,
    })
  }
}

export function registerPageConfigRoutes(app, { requireAdminSession }) {
  const router = express.Router()

  const handleUniversalUpload = async (req, res) => {
    if (!req.file?.buffer?.length) {
      return res.status(400).json({ error: 'file is required.' })
    }

    const page = normalizePageKey(req.body?.page ?? req.body?.section ?? '')
    if (!page) {
      return res.status(400).json({ error: 'Field "page" (or "section") is required.' })
    }

    if (!isS3CmsConfigured()) {
      return res.status(503).json({ error: 'S3 is not configured; cannot upload media.' })
    }

    const originalName = req.file.originalname || 'upload.bin'
    const ext = guessExt(originalName, req.file.mimetype, 'bin')
    const contextType = inferUploadContextType(req.body?.contextType || req.body?.section || page)
    const explicitType = safeString(req.body?.type).toLowerCase()
    const managedKey = buildManagedS3Key({
      contextType,
      contextName: req.body?.modelName || req.body?.disasterType || req.body?.targetId || req.body?.name || req.body?.folder || '',
      mediaKind: inferMediaKind({ mimeType: req.file.mimetype, explicitType, originalName }),
      originalName,
      fallbackSection: page,
      fallbackId: req.body?.targetId || req.body?.name || '',
    })
    const subsection = normalizePageKey(
      safeString(req.body?.folder || req.body?.targetId || req.body?.matchedId || 'general'),
    )
    const preferredBackgroundKey =
      explicitType === 'background' ?
        `resilience360/${page}/background/${Date.now()}_${sanitizeFilename(originalName)}`
      : ''
    const managedOk = managedKey && String(managedKey).startsWith('universal-cms/')
    const key = normalizeS3ObjectKey(
      preferredBackgroundKey ||
        (managedOk ? managedKey : '') ||
        `universal-cms/${page}/${subsection}/${Date.now()}-${sanitizeFilename(originalName)}`,
    )
    if (!key) {
      return res.status(400).json({ error: 's3Key is required after key normalization.' })
    }
    const ct = req.file.mimetype || 'application/octet-stream'
    const mimeKind = inferMediaTypeFromMime(ct)
    const isBackgroundUpload = explicitType === 'background'
    const matchedHint = safeString(req.body?.matchedId || req.body?.targetId || '')
    if (page === 'learn' && mimeKind === 'video' && !isBackgroundUpload && !matchedHint) {
      return res.status(400).json({
        error: 'Learn video upload requires targetId or matchedId (topic slug, e.g. flood-barriers).',
      })
    }
    if ((page === 'infra-models' || page === 'inframodels') && (mimeKind === 'image' || mimeKind === 'pdf') && !matchedHint) {
      return res.status(400).json({ error: 'Infra upload requires matchedId (stable model id).' })
    }
    if ((page === 'infra-models' || page === 'inframodels') && (mimeKind === 'image' || mimeKind === 'pdf') && !isKnownMatchedId('infra-models', matchedHint)) {
      return res.status(400).json({ error: `Invalid matchedId "${matchedHint}" for infra-models.` })
    }
    if (!isBackgroundUpload && Object.prototype.hasOwnProperty.call(CMS_KNOWN_IDS, page)) {
      if (page === 'learn' && mimeKind === 'video') {
        /* Learn videos: any non-empty topic slug (Mongo / S3 is source of truth). */
      } else {
        if (!matchedHint) {
          return res.status(400).json({ error: `matchedId is required for section "${page}".` })
        }
        if (!isKnownMatchedId(page, matchedHint)) {
          return res.status(400).json({ error: `Invalid matchedId "${matchedHint}" for section "${page}".` })
        }
      }
    }

    try {
      await uploadBufferToS3({ key, buffer: req.file.buffer, contentType: ct })
      const libraryUrl = buildPublicS3MediaUrl(key)
      let mediaId = null
      if (isMongoConnected()) {
        const folderHint = safeString(req.body?.folder || req.body?.targetId || '')
        const fileNameHint = safeString(req.body?.fileName || originalName)
        const titleHint = safeString(req.body?.title)
        const doc = await registerCmsMediaRecord({
          section: page,
          url: libraryUrl,
          s3Key: key,
          contentType: ct,
          type: isBackgroundUpload ? 'background' : mimeKind,
          mediaType: isBackgroundUpload ? mimeKind : mimeKind,
          isActive: isBackgroundUpload,
          source: 'upload',
          folder: page === 'learn' && mimeKind === 'video' && !isBackgroundUpload ? matchedHint || folderHint : folderHint,
          fileName: fileNameHint,
          matchedId: page === 'learn' && mimeKind === 'video' && !isBackgroundUpload ? matchedHint : '',
          title: titleHint,
        })
        mediaId = doc?._id?.toString?.() ?? null
        const media = doc ? serializeMediaDoc(doc) : null
        console.log('[admin/upload] Mongo insert cms_media_library:', key, mediaId)
        return res.json({ url: libraryUrl, key, mediaId, media })
      }
      return res.json({ url: libraryUrl, key, mediaId: null, media: null })
    } catch (e) {
      console.error('[page-config] upload failed:', e)
      return res.status(500).json({ error: e instanceof Error ? e.message : 'Upload failed.' })
    }
  }

  router.get('/page-config', respondPublicCmsRead)
  router.get('/page-config/', respondPublicCmsRead)
  router.get('/cms', respondPublicCmsRead)
  router.get('/cms/', respondPublicCmsRead)

  /** Same handler as root `app.get('/api/media/:disaster')` — kept for backward compatibility. */
  router.get('/media/:disaster', respondPublicDisasterMediaPresign)

  /** Public: media library only (Mongo truth; same data embedded in page-config too). */
  router.get('/media', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    const section = normalizePageKey(req.query?.section ?? '')
    const toMediaRow = (row) => {
      const item = serializeMediaDoc(row)
      if (!item) return null
      if (!safeString(item.url)) {
        console.warn('[API MEDIA missing url]', String(row._id ?? ''), row.fileName || row.matchedId || '')
      }
      return item
    }
    try {
      if (!isMongoConnected()) {
        return res.json(section ? { success: true, section, media: [], items: [] } : { success: true, media: [], items: [] })
      }
      if (!section) {
        const rows = await listAllMedia()
        const media = rows.map(toMediaRow).filter(Boolean)
        return res.json({
          success: true,
          media,
          // Backward compatibility for older clients expecting `items`.
          items: media,
        })
      }
      const rows = await listMediaBySection(section)
      const media = rows.map(toMediaRow).filter(Boolean)
      return res.json({
        success: true,
        section,
        media,
        // Backward compatibility for older clients expecting `items`.
        items: media,
      })
    } catch (e) {
      console.error('[media] GET failed:', e)
      // 200 + empty lists so WebView / SPA clients never treat this as a hard transport failure.
      return res.status(200).json(section ? { success: false, section, media: [], items: [] } : { success: false, media: [], items: [] })
    }
  })

  /** Public mapping coverage so UI can disable heuristics only when fully mapped. */
  router.get('/cms/mapping-status', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    if (!isMongoConnected()) {
      return res.json({ isCmsFullyMapped: false, sections: {} })
    }
    try {
      const sections = {}
      let fullyMapped = true
      for (const [section, ids] of Object.entries(CMS_KNOWN_IDS)) {
        if (!Array.isArray(ids) || ids.length === 0) continue
        const rows = await listMediaBySection(section)
        const activeIds = new Set(
          rows
            .filter((r) => r.isActive !== false)
            .map((r) => safeString(r.matchedId).toLowerCase())
            .filter(Boolean),
        )
        const missing = ids.filter((id) => !activeIds.has(String(id).toLowerCase()))
        const sectionMapped = missing.length === 0
        if (!sectionMapped) fullyMapped = false
        sections[section] = {
          required: ids.length,
          mapped: ids.length - missing.length,
          missing,
          isFullyMapped: sectionMapped,
        }
      }
      return res.json({
        isCmsFullyMapped: fullyMapped,
        sections,
      })
    } catch (e) {
      console.error('[cms/mapping-status] failed:', e)
      return res.json({ isCmsFullyMapped: false, sections: {} })
    }
  })

  /** Merge element maps and upsert Mongo `page_config` (authoritative CMS write). */
  async function mergeAndUpsertPageConfig(page, incomingElements, incomingBackgroundMedia) {
    const incoming = normalizeElementsPayload(incomingElements)
    if (process.env.NODE_ENV !== 'production') {
      console.info('[page-config] incoming elements keys:', Object.keys(incoming))
    }
    const existing = await PageConfig.findOne({ page }).lean().exec()
    const prev =
      existing?.elements && typeof existing.elements === 'object' && !Array.isArray(existing.elements) ?
        existing.elements
      : normalizeElementsPayload(existing?.elements)

    const merged = mergePageElementMaps(prev, incoming)
    const now = new Date()
    const nextBackgroundMedia = mergeBackgroundMediaForUpsert(existing?.backgroundMedia, incomingBackgroundMedia)

    const saved = await PageConfig.findOneAndUpdate(
      { page },
      { $set: { page, elements: merged, backgroundMedia: nextBackgroundMedia, updatedAt: now } },
      { upsert: true, new: true, runValidators: true },
    )
      .lean()
      .exec()

    console.log('✅ SAVED TO MONGO:', saved)

    const elements =
      saved.elements && typeof saved.elements === 'object' && !Array.isArray(saved.elements) ?
        saved.elements
      : {}

    const mediaLibrary = await loadMediaLibraryForPage(page)
    const backgroundMedia = await resolveCmsBackgroundMedia(page, saved, mediaLibrary)

    return {
      page: saved.page,
      elements,
      mediaLibrary,
      updatedAt: saved.updatedAt ?? null,
      backgroundMedia,
    }
  }

  async function resolvePageKeyForCmsWrite(body, idParam) {
    let page = normalizePageKey(body?.page ?? '')
    if (page) return page
    const raw = safeString(idParam) || safeString(body?._id)
    if (!raw) return ''
    if (mongoose.Types.ObjectId.isValid(raw)) {
      const d = await PageConfig.findById(raw).select('page').lean().exec()
      return normalizePageKey(d?.page)
    }
    return normalizePageKey(raw)
  }

  router.post('/admin/page-config', async (req, res) => {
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

    console.log('📥 RECEIVED SAVE:', body)

    const page = normalizePageKey(body.page)
    if (!page) {
      return res.status(400).json({ error: 'Field "page" is required.' })
    }

    try {
      const out = await mergeAndUpsertPageConfig(page, body.elements, body.backgroundMedia)
      return res.json(out)
    } catch (e) {
      console.error('[page-config] POST failed:', e)
      return res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to save page config.' })
    }
  })

  /** Authoritative CMS writes (same persistence as POST /api/admin/page-config). */
  router.post('/cms', async (req, res) => {
    const session = requireAdminSession(req, res)
    if (!session) return
    if (!isMongoConnected()) {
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
    const page = await resolvePageKeyForCmsWrite(body, '')
    if (!page) {
      return res.status(400).json({ error: 'Field "page" (or valid _id) is required.' })
    }
    try {
      const out = await mergeAndUpsertPageConfig(page, body.elements, body.backgroundMedia)
      return res.json(out)
    } catch (e) {
      console.error('[cms] POST failed:', e)
      return res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to save.' })
    }
  })

  router.put('/cms/:id', async (req, res) => {
    const session = requireAdminSession(req, res)
    if (!session) return
    if (!isMongoConnected()) {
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
      body = {}
    }
    const page = await resolvePageKeyForCmsWrite(body, req.params?.id)
    if (!page) {
      return res.status(400).json({ error: 'Unknown page id or missing page field.' })
    }
    try {
      const out = await mergeAndUpsertPageConfig(page, body.elements, body.backgroundMedia)
      return res.json(out)
    } catch (e) {
      console.error('[cms] PUT failed:', e)
      return res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to save.' })
    }
  })

  router.delete('/cms/:id', async (req, res) => {
    const session = requireAdminSession(req, res)
    if (!session) return
    if (!isMongoConnected()) {
      return res.status(503).json({ error: 'MongoDB is not connected.' })
    }
    const raw = safeString(req.params?.id)
    if (!raw) {
      return res.status(400).json({ error: 'id is required.' })
    }
    try {
      let result
      if (mongoose.Types.ObjectId.isValid(raw)) {
        result = await PageConfig.deleteOne({ _id: new mongoose.Types.ObjectId(raw) })
      } else {
        const pk = normalizePageKey(raw)
        if (!pk) return res.status(400).json({ error: 'Invalid page key.' })
        result = await PageConfig.deleteOne({ page: pk })
      }
      return res.json({ ok: true, deleted: result.deletedCount > 0 })
    } catch (e) {
      console.error('[cms] DELETE failed:', e)
      return res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to delete.' })
    }
  })

  /** Register media in Mongo after any S3 upload (or re-link). */
  router.post('/admin/media', async (req, res) => {
    const session = requireAdminSession(req, res)
    if (!session) return
    if (!isMongoConnected()) {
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
    const url = safeString(body?.url)
    const section = normalizePageKey(body?.section)
    const typeRaw = safeString(body?.type).toLowerCase()
    const mediaTypeRaw = safeString(body?.mediaType).toLowerCase()
    const type =
      ['image', 'video', 'pdf', 'audio', 'other', 'background'].includes(typeRaw) ? typeRaw
      : inferMediaTypeFromMime(body?.mime)
    const mediaType =
      ['image', 'video', 'pdf', 'audio', 'other'].includes(mediaTypeRaw) ? mediaTypeRaw
      : type === 'background' ? inferMediaTypeFromMime(body?.mime)
      : undefined
    const isActive = body?.isActive === true || String(body?.isActive).toLowerCase() === 'true'
    if (!url || !section) {
      return res.status(400).json({ error: 'Fields "url" and "section" are required.' })
    }
    const s3Key = extractS3KeyFromPublicUrl(url)
    if (!s3Key) {
      return res.status(400).json({ error: 'URL must be an S3-backed media URL (direct or /api/media/s3/...).' })
    }
    const folderReg = safeString(body?.folder)
    const matchedIdReg = safeString(body?.matchedId)
    const fileNameReg = safeString(body?.fileName)
    const titleReg = safeString(body?.title)
    if (section === 'learn' && type === 'video') {
      const pathOnly = url.split(/[?#]/)[0].toLowerCase()
      if (!/\.(mp4|webm|mov|m4v)$/i.test(pathOnly)) {
        return res.status(400).json({ error: 'Learn section video URL must end with .mp4, .webm, .mov, or .m4v' })
      }
      const cardId = matchedIdReg || folderReg
      if (!cardId) {
        return res.status(400).json({
          error: 'Learn video requires matchedId or folder (topic slug, e.g. flood-barriers).',
        })
      }
    }
    const isInfraSection = section === 'infra-models' || section === 'inframodels'
    if (isInfraSection && (type === 'pdf' || type === 'image') && !matchedIdReg) {
      return res.status(400).json({
        error: 'Infra Models image/PDF requires matchedId (stable model id, e.g. flood-housing-cluster-pk).',
      })
    }
    const normalizedSectionForKnown =
      section === 'inframodels' ? 'infra-models'
      : section === 'disasterdashboard' ? 'disaster-dashboard'
      : section
    if (Object.prototype.hasOwnProperty.call(CMS_KNOWN_IDS, normalizedSectionForKnown)) {
      if (normalizedSectionForKnown === 'learn') {
        /* Learn: catalog is dynamic from Mongo; do not enforce cmsKnownIds.json for new rows. */
      } else {
        if (!matchedIdReg) {
          return res.status(400).json({ error: `matchedId is required for section "${normalizedSectionForKnown}".` })
        }
        if (!isKnownMatchedId(normalizedSectionForKnown, matchedIdReg)) {
          return res.status(400).json({ error: `Invalid matchedId "${matchedIdReg}" for section "${normalizedSectionForKnown}".` })
        }
      }
    }
    try {
      const doc = await registerCmsMediaRecord({
        section,
        url,
        s3Key,
        contentType: safeString(body?.contentType || body?.mime),
        type,
        mediaType,
        isActive,
        source: 'upload',
        folder: folderReg,
        fileName: fileNameReg,
        matchedId: matchedIdReg,
        title: titleReg,
      })
      return res.json({ ok: true, item: serializeMediaDoc(doc) })
    } catch (e) {
      console.error('[admin/media] POST failed:', e)
      return res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to register media.' })
    }
  })

  /** Update Mongo metadata for a library row (title and/or S3-backed url). */
  router.patch('/admin/media/:id', async (req, res) => {
    const session = requireAdminSession(req, res)
    if (!session) return
    if (!isMongoConnected()) {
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
    const id = safeString(req.params?.id)
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid media id.' })
    }
    const title = 'title' in body ? safeString(body?.title) : undefined
    const url = 'url' in body ? safeString(body?.url) : undefined
    try {
      const out = await updateCmsMediaRecordFields(id, { title, url })
      if (!out.ok) {
        return res.status(400).json({ error: out.error || 'Update failed.' })
      }
      return res.json({ ok: true, item: out.item })
    } catch (e) {
      console.error('[admin/media] PATCH failed:', e)
      return res.status(500).json({ error: e instanceof Error ? e.message : 'Update failed.' })
    }
  })

  /** Deactivate background media in Mongo only (keeps S3 object). */
  router.post('/admin/media/deactivate', async (req, res) => {
    const session = requireAdminSession(req, res)
    if (!session) return
    if (!isMongoConnected()) {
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
    const section = normalizePageKey(body?.section)
    const type = safeString(body?.type || 'background').toLowerCase()
    const mediaType = safeString(body?.mediaType).toLowerCase()
    const url = safeString(body?.url)
    if (!section) {
      return res.status(400).json({ error: 'Field "section" is required.' })
    }
    try {
      const out = await deactivateCmsMediaRecord({ section, type, mediaType, url })
      return res.json({ ok: true, ...out })
    } catch (e) {
      console.error('[admin/media/deactivate] POST failed:', e)
      return res.status(500).json({ error: e instanceof Error ? e.message : 'Failed to deactivate media.' })
    }
  })

  router.delete('/admin/media/:id', async (req, res) => {
    const session = requireAdminSession(req, res)
    if (!session) return
    if (!isMongoConnected()) {
      return res.status(503).json({ error: 'MongoDB is not connected.' })
    }
    const id = safeString(req.params?.id)
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ error: 'Invalid media id.' })
    }
    try {
      const result = await deleteCmsMediaById(id)
      if (!result.ok) {
        return res.status(404).json({ error: result.error || 'Not found.' })
      }
      return res.json({ ok: true })
    } catch (e) {
      console.error('[admin/media] DELETE failed:', e)
      return res.status(500).json({ error: e instanceof Error ? e.message : 'Delete failed.' })
    }
  })

  /** Body: `{ "url": "/api/media/s3/..." }` — removes Mongo row and S3 object. */
  router.delete('/admin/media', async (req, res) => {
    const session = requireAdminSession(req, res)
    if (!session) return
    if (!isMongoConnected()) {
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
    const url = safeString(body?.url)
    if (!url) {
      return res.status(400).json({ error: 'Field "url" is required.' })
    }
    try {
      const result = await deleteCmsMediaByPublicUrl(url)
      if (!result.ok) {
        return res.status(400).json({ error: result.error || 'Delete failed.' })
      }
      return res.json({ ok: true })
    } catch (e) {
      console.error('[admin/media] DELETE by url failed:', e)
      return res.status(500).json({ error: e instanceof Error ? e.message : 'Delete failed.' })
    }
  })

  router.post('/admin/sync-s3', async (req, res) => {
    const session = requireAdminSession(req, res)
    if (!session) return
    if (!isMongoConnected()) {
      return res.status(503).json({ error: 'MongoDB is not connected.' })
    }
    if (!isS3CmsConfigured()) {
      return res.status(503).json({ error: 'S3 is not configured.' })
    }
    try {
      console.log('[sync-s3] runCmsMediaLibraryAutoSync starting')
      const out = await runCmsMediaLibraryAutoSync()
      return res.json({ ok: true, ...out })
    } catch (e) {
      console.error('[sync-s3] failed:', e)
      return res.status(500).json({ error: e instanceof Error ? e.message : 'Sync failed.' })
    }
  })

  router.post('/admin/media/repair-urls', async (req, res) => {
    const session = requireAdminSession(req, res)
    if (!session) return
    if (!isMongoConnected()) {
      return res.status(503).json({ error: 'MongoDB is not connected.' })
    }
    try {
      console.log('[admin/media/repair-urls] fixMissingUrls starting')
      const repaired = await fixMissingUrls()
      return res.json({ ok: true, repaired })
    } catch (e) {
      console.error('[admin/media/repair-urls] failed:', e)
      return res.status(500).json({ error: e instanceof Error ? e.message : 'Repair failed.' })
    }
  })

  /**
   * Server-only AI: map existing S3 keys → Mongo `cms_media_library` (matchedId + section).
   * Does not delete or modify S3 objects.
   */
  router.post('/admin/media/ai-map-from-s3', async (req, res) => {
    const session = requireAdminSession(req, res)
    if (!session) return
    if (!isMongoConnected()) {
      return res.status(503).json({ error: 'MongoDB is not connected.' })
    }
    let body = req.body
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body)
      } catch {
        body = {}
      }
    }
    try {
      const out = await runMediaAiMapFromS3({
        force: Boolean(body?.force),
        maxKeys: typeof body?.maxKeys === 'number' ? body.maxKeys : undefined,
      })
      return res.json(out)
    } catch (e) {
      console.error('[ai-map-from-s3] failed:', e)
      return res.status(500).json({ error: e instanceof Error ? e.message : 'AI map failed.' })
    }
  })

  router.post('/admin/cms-universal-upload', upload.single('file'), async (req, res) => {
    const session = requireAdminSession(req, res)
    if (!session) return
    return handleUniversalUpload(req, res)
  })

  /** Alias endpoint used by inline editor media flows. */
  router.post('/upload', upload.single('file'), async (req, res) => {
    const session = requireAdminSession(req, res)
    if (!session) return
    return handleUniversalUpload(req, res)
  })

  app.use('/api', router)
}
