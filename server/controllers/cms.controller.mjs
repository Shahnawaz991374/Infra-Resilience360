/**
 * HTTP handlers for page-level CMS; business logic in `cms.service.mjs` / `media.service.mjs`.
 */
import express from 'express'
import multer from 'multer'
import mongoose from 'mongoose'
import { PageConfig } from '../models/PageConfig.js'
import { Content } from '../models/Content.js'
import { getMongoConnectionState, isMongoConnected } from '../mongoConnection.mjs'
import {
  buildPublicS3MediaUrl,
  doesS3ObjectExist,
  extractS3KeyFromPublicUrl,
  isS3CmsConfigured,
  normalizeS3ObjectKey,
  uploadBufferToS3,
} from '../services/media.service.mjs'
import {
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
import {
  CMS_KNOWN_IDS,
  computePublicCmsReadBody,
  computePublicCmsReadBodyEmergency,
  computePublicCmsReadBodyMinimal,
  guessExt,
  inferUploadContextType,
  isKnownMatchedId,
  resolveDisasterVideoS3KeyAndMeta,
  sanitizeFilename,
} from '../services/cms.service.mjs'
import { resolvePageKeyForCmsWrite, upsertPageConfig } from '../services/admin.service.mjs'
import { logger } from '../services/logger.service.mjs'
import { validateCmsQuery } from '../services/validation.service.mjs'
import { listAllObjectKeysUnderPrefix } from '../s3CmsHelpers.mjs'

const safeString = (v) => String(v ?? '').trim()
const firstCsvToken = (v) => safeString(v).split(',')[0].trim()

function buildAbsoluteApiBaseFromRequest(req) {
  const envBase = safeString(process.env.PUBLIC_API_BASE_URL || process.env.API_BASE_URL || '')
  if (/^https?:\/\//i.test(envBase)) {
    return envBase.replace(/\/+$/, '')
  }
  const forwardedProto = firstCsvToken(req?.headers?.['x-forwarded-proto'])
  const forwardedHost = firstCsvToken(req?.headers?.['x-forwarded-host'])
  const reqProto = safeString(req?.protocol)
  let proto = forwardedProto || reqProto || 'https'
  const host = forwardedHost || safeString(req?.get?.('host'))
  if (!host) return ''
  // Behind proxies, `x-forwarded-proto` may be absent/incorrect while the public host is HTTPS.
  // Avoid returning insecure media URLs for non-local hosts.
  if (proto === 'http' && !/^localhost(?::\d+)?$/i.test(host) && !/^127\.0\.0\.1(?::\d+)?$/.test(host)) {
    proto = 'https'
  }
  return `${proto}://${host}`
}

function candidateDisasterVideoS3Keys(primaryKey, disaster) {
  const out = []
  const add = (k) => {
    const s = safeString(k).replace(/^\/+/, '')
    if (!s || out.includes(s)) return
    out.push(s)
  }
  const key = safeString(primaryKey).replace(/^\/+/, '')
  const hazard = safeString(disaster)
  const hazardLower = hazard.toLowerCase()
  const hazardCases = [...new Set([hazardLower, hazardLower.charAt(0).toUpperCase() + hazardLower.slice(1)])]
  add(key)
  const keyLower = key.toLowerCase()
  if (keyLower.startsWith('resilience360/disaster-dashboard/')) {
    add(key.replace(/^resilience360\/disaster-dashboard\//, 'resilience360-static/disaster-dashboard/'))
  }
  if (keyLower.startsWith('resilience360-static/disaster-dashboard/')) {
    add(key.replace(/^resilience360-static\/disaster-dashboard\//, 'resilience360/disaster-dashboard/'))
  }
  for (const h of hazardCases) {
    add(`resilience360/disaster-dashboard/${h}/video.mp4`)
    add(`resilience360-static/disaster-dashboard/${h}/video.mp4`)
    add(`disasterdashboard/${h}/video.mp4`)
  }
  return out
}

async function discoverDisasterVideoS3Key(disaster) {
  const hazard = safeString(disaster).toLowerCase()
  if (!hazard) return ''
  const hazardCases = [...new Set([hazard, hazard.charAt(0).toUpperCase() + hazard.slice(1)])]
  const prefixes = [
    ...hazardCases.map((h) => `resilience360/disaster-dashboard/${h}`),
    ...hazardCases.map((h) => `resilience360-static/disaster-dashboard/${h}`),
    ...hazardCases.map((h) => `disasterdashboard/${h}`),
  ]
  const videoRank = ['video.mp4', '.mp4', '.webm', '.mov', '.m4v']
  let best = ''
  let bestScore = 999
  for (const prefix of prefixes) {
    let keys = []
    try {
      // eslint-disable-next-line no-await-in-loop
      keys = await listAllObjectKeysUnderPrefix(prefix)
    } catch {
      keys = []
    }
    for (const k of keys) {
      const key = safeString(k)
      if (!key) continue
      const lower = key.toLowerCase()
      if (!/\.(mp4|webm|mov|m4v)(?:[?#]|$)/i.test(lower)) continue
      let score = 999
      if (lower.endsWith('/video.mp4')) score = 0
      else {
        for (let i = 1; i < videoRank.length; i += 1) {
          if (lower.endsWith(videoRank[i])) {
            score = i
            break
          }
        }
      }
      if (score < bestScore) {
        best = key
        bestScore = score
      }
    }
    if (bestScore === 0) break
  }
  return best
}

function buildApiMediaProxyUrl(req, s3Key) {
  const key = safeString(s3Key)
  if (!key) return ''
  const encoded = key
    .split('/')
    .filter(Boolean)
    .map((seg) => encodeURIComponent(seg))
    .join('/')
  if (!encoded) return ''
  const rel = `/static/media/s3/${encoded}`
  const base = buildAbsoluteApiBaseFromRequest(req)
  return base ? `${base}${rel}` : rel
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 120 * 1024 * 1024 },
})

export async function respondPublicCmsRead(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  logger.info({ requestId: req.requestId, route: req.url, method: req.method }, 'Incoming request')
  try {
    const validatedQuery = validateCmsQuery(req.query ?? {})
    const json = await computePublicCmsReadBody(validatedQuery)
    return res.json(json)
  } catch (e) {
    logger.error({ err: e, requestId: req.requestId }, 'CMS error')
    try {
      const json = await computePublicCmsReadBodyEmergency()
      return res.status(200).json(json)
    } catch (e2) {
      return res.status(200).json(computePublicCmsReadBodyMinimal())
    }
  }
}

export async function respondPublicDisasterMediaPresign(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  const raw = safeString(req.params.disaster)
  const disaster = raw.toLowerCase()
  logger.info({ requestId: req.requestId, disaster }, 'Media presign route')
  if (!disaster || disaster === 's3') {
    return res.status(400).json({ error: 'Invalid disaster id.', videoUrl: '', title: '', description: '' })
  }
  if (disaster === 'portal') {
    return res.status(404).json({ error: 'video not available', videoUrl: '', title: '', description: '' })
  }

  let title = ''
  let description = ''
  try {
    const resolved = await resolveDisasterVideoS3KeyAndMeta(disaster)
    title = resolved.title
    description = resolved.description
    const s3Key = resolved.s3Key
    if (!s3Key) {
      return res.status(404).json({ error: 'video not available', videoUrl: '', title: '', description: '' })
    }
    const candidateKeys = candidateDisasterVideoS3Keys(s3Key, disaster)
    let resolvedVideoKey = ''
    for (const candidate of candidateKeys) {
      // eslint-disable-next-line no-await-in-loop
      const exists = await doesS3ObjectExist(candidate)
      if (exists) {
        resolvedVideoKey = candidate
        break
      }
    }
    if (!resolvedVideoKey) {
      resolvedVideoKey = await discoverDisasterVideoS3Key(disaster)
    }
    if (!resolvedVideoKey) {
      return res.status(404).json({ error: 'video not available', videoUrl: '', title, description })
    }
    if (!isS3CmsConfigured()) {
      return res.status(503).json({ error: 'S3 is not configured.', videoUrl: '', title: '', description: '' })
    }
    const videoUrl = buildApiMediaProxyUrl(req, resolvedVideoKey)
    if (!videoUrl) {
      return res.status(404).json({ error: 'video not available', videoUrl: '', title, description })
    }
    return res.json({ videoUrl, title, description })
  } catch (e) {
    logger.error({ err: e, requestId: req.requestId, disaster }, 'Media presign failed')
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

  const legacyLearnMediaRows = async () => {
    try {
      const rows = await Content.find({
        section: { $in: ['learn', 'learn-and-train', 'learntrain', 'learnandtrain'] },
        type: 'video',
        url: { $exists: true, $ne: '' },
      })
        .sort({ updatedAt: -1, createdAt: -1 })
        .lean()
        .exec()
      return rows.map((row) => {
        const id = row?._id?.toString?.() ?? ''
        const fileName = safeString(row.fileName)
        const title = safeString(row.title) || fileName || safeString(row.externalKey) || 'Learn video'
        return {
          id,
          page: 'learn',
          section: 'learn',
          type: 'video',
          mediaType: 'video',
          url: safeString(row.url),
          s3Key: safeString(row.s3Key),
          fileName: fileName || undefined,
          title,
          matchedId: safeString(row.externalKey) || undefined,
          externalKey: safeString(row.externalKey) || undefined,
          createdAt: row?.createdAt ? new Date(row.createdAt).toISOString() : null,
          updatedAt: row?.updatedAt ? new Date(row.updatedAt).toISOString() : null,
          isActive: true,
          source: 'legacy-content',
        }
      })
    } catch (e) {
      console.warn('[media] learn legacy fallback query failed:', e?.message || e)
      return []
    }
  }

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
    const managedOk = managedKey && String(managedKey).startsWith('resilience360-static/')
    const key = normalizeS3ObjectKey(
      preferredBackgroundKey ||
        (managedOk ? managedKey : '') ||
        `resilience360-static/${page}/${subsection}/${Date.now()}-${sanitizeFilename(originalName)}`,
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

  /** Same handler as root `app.get('/static/media/:disaster')` — kept for backward compatibility. */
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
      let media = rows.map(toMediaRow).filter(Boolean)
      if (section === 'learn' && media.filter((m) => String(m?.type || '').toLowerCase() === 'video').length === 0) {
        const legacy = await legacyLearnMediaRows()
        if (legacy.length > 0) {
          console.warn('[media] learn fallback: using legacy content rows because cms_media_library has no videos')
          media = legacy
        }
      }
      if (section === 'learn') {
        console.log('Videos fetched:', media.filter((m) => String(m?.type || '').toLowerCase() === 'video').length)
      }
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

  router.post('/admin/page-config', async (req, res) => {
    const session = requireAdminSession(req, res)
    if (!session) return

    if (!isMongoConnected()) {
      logger.error({ state: getMongoConnectionState() }, '[page-config] POST: Mongo unavailable')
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

    logger.info({ page: body.page }, 'page-config save received')

    const page = normalizePageKey(body.page)
    if (!page) {
      return res.status(400).json({ error: 'Field "page" is required.' })
    }

    try {
      const out = await upsertPageConfig({
        page,
        elements: body.elements,
        backgroundMedia: body.backgroundMedia,
      })
      return res.json(out)
    } catch (e) {
      logger.error({ err: e }, '[page-config] POST failed')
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
      const out = await upsertPageConfig({
        page,
        elements: body.elements,
        backgroundMedia: body.backgroundMedia,
      })
      return res.json(out)
    } catch (e) {
      logger.error({ err: e }, '[cms] POST failed')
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
      const out = await upsertPageConfig({
        page,
        elements: body.elements,
        backgroundMedia: body.backgroundMedia,
      })
      return res.json(out)
    } catch (e) {
      logger.error({ err: e }, '[cms] PUT failed')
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
      return res.status(400).json({ error: 'URL must be an S3-backed media URL (direct or /static/media/s3/...).' })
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

  /** Body: `{ "url": "/static/media/s3/..." }` — removes Mongo row and S3 object. */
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

