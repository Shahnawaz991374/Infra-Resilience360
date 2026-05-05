/**
 * CMS business logic (Mongo reads/writes, payload assembly). HTTP boundary: `cms.controller.mjs`.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import mongoose from 'mongoose'
import { PageConfig } from '../models/PageConfig.js'
import { getMongoConnectionState, isMongoConnected } from '../mongoConnection.mjs'
import {
  bustS3UrlsInJson,
  listAllMedia,
  listMediaBySection,
  normalizePageKey,
  serializeMediaDoc,
} from '../cmsMediaLibraryHelpers.mjs'
import {
  normalizeS3ObjectKey,
  resolveMediaUrl,
  rewriteCmsOutboundMediaUrls,
} from './media.service.mjs'
import { DisasterDashboardPage } from '../models/DisasterDashboardPage.js'
import { DisasterVideoMetadata } from '../models/DisasterVideoMetadata.js'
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
export function mergeBackgroundMediaForUpsert(previous, incoming) {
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

export const CMS_KNOWN_IDS = loadKnownIds()

export function isKnownMatchedId(section, matchedId) {
  const sec = normalizePageKey(section)
  const id = safeString(matchedId).toLowerCase()
  if (!sec || !id) return false
  const list = CMS_KNOWN_IDS[sec]
  return Array.isArray(list) && list.includes(id)
}

export function guessExt(originalName, mime, fallback) {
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

export function sanitizeFilename(name) {
  const base = String(name || '')
    .split(/[/\\]/)
    .pop() || 'upload.bin'
  return base.replace(/[^a-zA-Z0-9._-]+/g, '_')
}

export const inferUploadContextType = (sectionOrPage) => {
  const s = String(sectionOrPage || '').toLowerCase()
  if (s === 'inframodels' || s === 'infra-models') return 'model'
  if (s === 'disasterdashboard' || s === 'disaster-dashboard') return 'disaster'
  if (s === 'learn' || s === 'learn-and-train') return 'learn'
  if (s === 'homepage') return 'homepage'
  if (s === 'pgbc') return 'pgbc'
  return ''
}

/** Accept legacy array or object map; always return a plain object map. */
export function normalizeElementsPayload(incoming) {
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
export function mergePageElementMaps(prevRaw, incomingRaw) {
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

export async function loadMediaLibraryForPage(page) {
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
export async function readPageConfigJsonPayload(pageKey) {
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

/** Main public CMS JSON body (same pipeline as legacy `respondPublicCmsRead` try branch). */
export async function computePublicCmsReadBody(query) {
  let page = normalizePageKey(query?.page ?? query?.slug ?? '')
  const sectionRaw = String(query?.section ?? '').trim().toLowerCase()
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
    return rewriteCmsOutboundMediaUrls(await attachDisasterDashboardHazardsToPayload(finalizePublicCmsPayload(body)))
  }
  return rewriteCmsOutboundMediaUrls(await attachDisasterDashboardHazardsToPayload(finalizePublicCmsPayload(payload)))
}

/** First-level catch recovery (legacy `respondPublicCmsRead` inner try). */
export async function computePublicCmsReadBodyEmergency() {
  const emergency = await readPageConfigJsonPayload('homepage')
  const body =
    emergency?.error === 'missing_page' ?
      { page: 'homepage', elements: {}, mediaLibrary: [], updatedAt: null }
    : emergency
  return rewriteCmsOutboundMediaUrls(await attachDisasterDashboardHazardsToPayload(finalizePublicCmsPayload(body)))
}

/** Inner catch: homepage envelope only (no hazard attach). */
export function computePublicCmsReadBodyMinimal() {
  return rewriteCmsOutboundMediaUrls(
    finalizePublicCmsPayload({ page: 'homepage', elements: {}, mediaLibrary: [], updatedAt: null }),
  )
}

/**
 * Mongo + URL resolution for disaster video presign (S3 key selection only; signing is `media.service`).
 */
export async function resolveDisasterVideoS3KeyAndMeta(disaster) {
  let title = ''
  let description = ''
  let s3Key = ''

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
          resolveMediaUrl(videoUrl) ||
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

  return { s3Key, title, description }
}

/** Merge element maps and upsert Mongo `page_config` (authoritative CMS write). */
export async function mergeAndUpsertPageConfig(page, incomingElements, incomingBackgroundMedia) {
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

export async function resolvePageKeyForCmsWrite(body, idParam) {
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

export { normalizePageKey }
