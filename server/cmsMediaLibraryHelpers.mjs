import mongoose from 'mongoose'
import { CmsMediaLibrary } from './models/CmsMediaLibrary.js'
import {
  buildPublicS3MediaUrl,
  buildS3Url,
  deleteS3ObjectByKey,
  extractS3KeyFromPublicUrl,
  listAllObjectKeysUnderPrefix,
  normalizeS3ObjectKey,
} from './s3CmsHelpers.mjs'
import { isLearnTrainCmsVideoUrlValid, isLearnTrainMediaSection } from './learnTrainVideoUrl.mjs'
import { filenameToDisplayTitle } from './learnMediaTitle.mjs'
import { isAllowedCmsS3Key } from './cmsS3KeyPolicy.mjs'

export { filenameToDisplayTitle }

const safeString = (v) => String(v ?? '').trim()

export function normalizePageKey(raw) {
  const s = safeString(raw).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '')
  return s.slice(0, 120)
}

export function inferMediaTypeFromMime(mime) {
  const m = String(mime || '').toLowerCase()
  if (m.includes('pdf')) return 'pdf'
  if (m.includes('video') || m.includes('mp4') || m.includes('webm')) return 'video'
  if (m.includes('audio')) return 'audio'
  if (m.includes('image') || m.includes('png') || m.includes('jpeg') || m.includes('webp')) return 'image'
  return 'other'
}

export function inferMediaTypeFromFilename(name) {
  const base = String(name || '').split(/[/\\]/).pop() || ''
  const ext = base.includes('.') ? base.slice(base.lastIndexOf('.') + 1).toLowerCase() : ''
  if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext)) return 'image'
  if (['mp4', 'webm', 'mov', 'm4v'].includes(ext)) return 'video'
  if (['mp3', 'wav', 'ogg', 'aac', 'm4a'].includes(ext)) return 'audio'
  if (ext === 'pdf') return 'pdf'
  return 'other'
}

/**
 * `resilience360-static/{page}/...` → logical CMS page slug (Mongo `page`).
 * Maps resilience360-static/learn and learn-and-train folder names → `learn`; homepage stays homepage.
 */
export function inferSectionFromUniversalKey(key) {
  const parts = normalizeS3ObjectKey(key).split('/').filter(Boolean)
  if (parts[0] !== 'resilience360-static' || parts.length < 2) return null
  const seg = normalizePageKey(parts[1])
  if (seg === 'learn' || seg === 'learn-and-train' || seg === 'learnandtrain' || seg === 'learntrain') {
    return 'learn'
  }
  return seg
}

/** Stable cache-bust query for proxied S3 URLs (Mongo `updatedAt` or id). */
export function withCacheBustUrl(url, versionToken) {
  if (typeof url !== 'string' || !url.trim()) return url
  const base = url.split('?')[0]
  if (!extractS3KeyFromPublicUrl(base)) return url
  const v = versionToken != null ? String(versionToken) : '0'
  return `${base}?v=${encodeURIComponent(v)}`
}

/** Deep-walk JSON and add `?v=` to any S3-backed URL string (page payloads, retrofit, homepage). */
export function bustS3UrlsInJson(val, versionToken) {
  if (val == null) return val
  if (typeof val === 'string') {
    return extractS3KeyFromPublicUrl(val) ? withCacheBustUrl(val, versionToken) : val
  }
  if (Array.isArray(val)) return val.map((x) => bustS3UrlsInJson(x, versionToken))
  if (typeof val === 'object') {
    const o = {}
    for (const [k, v] of Object.entries(val)) {
      o[k] = bustS3UrlsInJson(v, versionToken)
    }
    return o
  }
  return val
}

export function serializeMediaDoc(doc, apiBaseHint) {
  if (!doc) return null
  const id = doc._id?.toString?.() ?? ''
  const vTok = doc.updatedAt ? new Date(doc.updatedAt).getTime() : id || '0'
  const matchedId = safeString(doc.matchedId)
  const typeLower = String(doc.type || '').toLowerCase()
  const mediaLower = String(doc.mediaType || '').toLowerCase()
  const isVideo =
    typeLower === 'video' || (typeLower === 'background' && mediaLower === 'video')
  /** Always expose EC2 proxy URLs — never direct private-bucket amazonaws.com links. */
  let baseUrl = typeof doc.url === 'string' ? doc.url.split('?')[0] : doc.url
  if (typeof baseUrl === 'string' && baseUrl.trim()) {
    const fromUrl = buildS3Url(baseUrl, apiBaseHint) || ''
    const fromKey = doc.s3Key ? buildS3Url(String(doc.s3Key), apiBaseHint) || '' : ''
    baseUrl = fromUrl || fromKey || ''
  } else if (doc.s3Key) {
    baseUrl = buildS3Url(String(doc.s3Key), apiBaseHint) || ''
  }
  const url = isVideo ? baseUrl : withCacheBustUrl(baseUrl || doc.url, vTok)
  const urlOut = url == null ? '' : String(url)
  const hasPageField = Boolean(safeString(doc.page))
  const pageOut = hasPageField ? safeString(doc.page) : safeString(doc.section)
  const sectionOut = hasPageField ? safeString(doc.section || 'general') : safeString(doc.folder || 'general')
  return {
    id,
    url: urlOut,
    type: doc.type,
    mediaType: doc.mediaType || undefined,
    page: pageOut,
    section: sectionOut,
    s3Key: doc.s3Key,
    contentType: doc.contentType ? String(doc.contentType) : undefined,
    folder: doc.folder ? String(doc.folder) : undefined,
    ...(matchedId ? { matchedId } : {}),
    fileName: doc.fileName ? String(doc.fileName) : undefined,
    title: doc.title ? String(doc.title) : undefined,
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : null,
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : null,
    isActive: doc.isActive !== false,
    source: doc.source,
  }
}

/**
 * Register or refresh a media row after S3 upload (Mongo = source of truth for “what exists”).
 */
export async function registerCmsMediaRecord({
  section,
  url,
  s3Key,
  contentType = '',
  type,
  mediaType,
  isActive,
  source = 'upload',
  folder = '',
  fileName = '',
  matchedId = '',
  title = '',
}) {
  const pageSlug = normalizePageKey(section)
  const canon = normalizeS3ObjectKey(s3Key)
  if (!isAllowedCmsS3Key(canon)) {
    console.error('[cms_media_library] registerCmsMediaRecord rejected s3Key (must start with resilience360/ or resilience360-static/)', {
      s3Key: canon,
    })
    return null
  }
  const effectiveUrl = safeString(url) || (canon ? buildPublicS3MediaUrl(canon) : '')
  const folderTrim = safeString(folder)
  const parts = canon.split('/').filter(Boolean)
  let subsection = ''
  if (parts[0] === 'resilience360-static' && parts.length >= 3) {
    subsection = parts.length > 3 ? parts.slice(2, -1).join('/') : 'general'
  } else if (parts[0] === 'resilience360' && parts.length >= 3) {
    subsection = parts.length > 3 ? parts.slice(2, -1).join('/') : 'general'
  }
  if (!subsection) subsection = folderTrim || 'general'

  if (!pageSlug || !canon || !effectiveUrl) {
    console.error('[cms_media_library] registerCmsMediaRecord missing section, s3Key, or resolvable url', {
      section: pageSlug,
      s3Key: canon,
      urlIn: url,
    })
    return null
  }
  const resolvedType = type || 'other'
  const resolvedMediaType =
    resolvedType === 'background' ? (mediaType && mediaType !== 'other' ? mediaType : inferMediaTypeFromFilename(canon))
    : undefined

  const isVideo =
    String(resolvedType || '').toLowerCase() === 'video' ||
    String(resolvedMediaType || '').toLowerCase() === 'video'
  if (isLearnTrainMediaSection(pageSlug) && isVideo && !isLearnTrainCmsVideoUrlValid(effectiveUrl)) {
    console.warn('[cms] Learn & Train video URL should be a stable app or public media URL (check buildPublicS3MediaUrl)', {
      section: pageSlug,
      url: effectiveUrl,
      s3Key: canon,
    })
  }

  const matchedIdTrim = safeString(matchedId)
  const mid = matchedIdTrim || (pageSlug === 'learn' && resolvedType === 'video' ? folderTrim : '')

  /** Default new uploads to active; backgrounds respect explicit flag; learn video still forces active when keyed. */
  let nextIsActive = true
  if (resolvedType === 'background') {
    nextIsActive = Boolean(isActive)
  } else if (typeof isActive === 'boolean') {
    nextIsActive = isActive
  } else if (pageSlug === 'learn' && resolvedType === 'video' && mid) {
    nextIsActive = true
  }

  if (resolvedType === 'background' && nextIsActive) {
    await CmsMediaLibrary.updateMany(
      { page: pageSlug, type: 'background', s3Key: { $ne: canon } },
      { $set: { isActive: false } },
    )
  }
  const fileNameTrim = safeString(fileName)
  const titleTrim = safeString(title)
  const displayTitle =
    titleTrim ||
    (fileNameTrim ?
      filenameToDisplayTitle(fileNameTrim)
    : pageSlug === 'learn' && resolvedType === 'video' && mid ?
      filenameToDisplayTitle(mid)
    : '')

  const doc = await CmsMediaLibrary.findOneAndUpdate(
    { s3Key: canon },
    {
      $set: {
        page: pageSlug,
        section: subsection,
        url: effectiveUrl,
        contentType: safeString(contentType),
        type: resolvedType,
        mediaType: resolvedMediaType,
        isActive: nextIsActive,
        source,
        folder: pageSlug === 'learn' && resolvedType === 'video' && mid ? mid : folderTrim,
        matchedId:
          pageSlug === 'learn' && resolvedType === 'video' && mid ? mid
          : matchedIdTrim ?
            matchedIdTrim
          : '',
        fileName: fileNameTrim,
        ...(displayTitle ? { title: displayTitle } : {}),
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true },
  )
    .lean()
    .exec()

  return doc
}

export async function listMediaBySection(section) {
  const sec = normalizePageKey(section)
  if (!sec) return []
  const learnPages = ['learn', 'learn-and-train', 'learnandtrain', 'learntrain']
  if (sec === 'learn') {
    return CmsMediaLibrary.find({
      $or: [
        { page: { $in: learnPages } },
        { page: { $exists: false }, section: { $in: learnPages } },
      ],
    })
      .sort({ updatedAt: -1, createdAt: -1 })
      .lean()
      .exec()
  }
  return CmsMediaLibrary.find({
    $or: [{ page: sec }, { page: { $exists: false }, section: sec }],
  })
    .sort({ updatedAt: -1, createdAt: -1 })
    .lean()
    .exec()
}

export async function listAllMedia() {
  return CmsMediaLibrary.find({}).sort({ updatedAt: -1, createdAt: -1 }).lean().exec()
}

export async function deactivateCmsMediaRecord({
  section,
  type,
  mediaType,
  url,
}) {
  const sec = normalizePageKey(section)
  if (!sec) return { ok: false, error: 'Invalid section.' }
  const resolvedType = safeString(type).toLowerCase() || 'background'
  const resolvedMediaType = safeString(mediaType).toLowerCase()
  const canonUrl = safeString(url)

  const learnPages = ['learn', 'learn-and-train', 'learnandtrain', 'learntrain']
  const pageClause =
    sec === 'learn' ?
      { $or: [{ page: { $in: learnPages } }, { page: { $exists: false }, section: { $in: learnPages } }] }
    : { $or: [{ page: sec }, { page: { $exists: false }, section: sec }] }

  const query = { ...pageClause, type: resolvedType }
  if (resolvedMediaType) query.mediaType = resolvedMediaType
  if (canonUrl) query.url = canonUrl

  const out = await CmsMediaLibrary.updateMany(query, { $set: { isActive: false } }).exec()
  return { ok: true, modifiedCount: Number(out?.modifiedCount || 0) }
}

export async function deleteCmsMediaById(rawId) {
  if (!mongoose.isValidObjectId(rawId)) {
    return { ok: false, error: 'Invalid id.' }
  }
  const doc = await CmsMediaLibrary.findById(rawId).exec()
  if (!doc) return { ok: false, error: 'Not found.' }
  await deleteS3ObjectByKey(doc.s3Key)
  await doc.deleteOne()
  return { ok: true }
}

export async function deleteCmsMediaByPublicUrl(url) {
  const key = extractS3KeyFromPublicUrl(url)
  if (!key) return { ok: false, error: 'URL is not an S3-backed CMS URL.' }
  const doc = await CmsMediaLibrary.findOne({ s3Key: normalizeS3ObjectKey(key) }).exec()
  if (!doc) {
    await deleteS3ObjectByKey(key)
    return { ok: true, mongoRemoved: false }
  }
  await deleteS3ObjectByKey(doc.s3Key)
  await doc.deleteOne()
  return { ok: true, mongoRemoved: true }
}

/**
 * List `resilience360-static/` in S3 and upsert Mongo rows (always refresh `url` + section + type from key).
 */
export async function syncUniversalCmsPrefixFromS3() {
  const keys = await listAllObjectKeysUnderPrefix('resilience360-static')
  let upserted = 0
  for (const key of keys) {
    const page = inferSectionFromUniversalKey(key)
    if (!page) continue
    const canon = normalizeS3ObjectKey(key)
    const url = buildPublicS3MediaUrl(canon)
    const type = inferMediaTypeFromFilename(canon)
    const pathParts = canon.split('/').filter(Boolean)
    const fileName = pathParts.length ? pathParts[pathParts.length - 1] : ''
    const folder = pathParts.length > 3 ? pathParts.slice(2, -1).join('/') : pathParts.length === 3 ? '' : ''
    const subsection = folder || 'general'
    const setPayload = {
      url,
      page,
      section: subsection,
      type,
      source: 'auto-sync',
      isActive: true,
      fileName,
      folder: subsection,
    }
    if (page === 'learn' && type === 'video') {
      const folderSlug = subsection.split('/').filter(Boolean).pop() || subsection
      if (folderSlug) setPayload.matchedId = folderSlug
      try {
        const existing = await CmsMediaLibrary.findOne({ s3Key: canon }).select('title').lean().exec()
        if (!safeString(existing?.title)) {
          setPayload.title = filenameToDisplayTitle(fileName)
        }
      } catch {
        setPayload.title = filenameToDisplayTitle(fileName)
      }
    }
    try {
      const r = await CmsMediaLibrary.updateOne(
        { s3Key: canon },
        {
          $set: setPayload,
          $setOnInsert: { s3Key: canon, contentType: '' },
        },
        { upsert: true },
      ).exec()
      if (Number(r.upsertedCount || 0) > 0 || Number(r.modifiedCount || 0) > 0) upserted += 1
    } catch (e) {
      if (e?.code !== 11000) console.error('[sync-s3] universal upsert failed:', canon, e)
    }
  }
  console.log('[sync-s3] syncUniversalCmsPrefixFromS3 complete', { scanned: keys.length, upserted })
  return { scanned: keys.length, upserted }
}

/**
 * Admin: update display title and/or canonical URL (must stay S3-backed).
 */
export async function updateCmsMediaRecordFields(rawId, { title, url } = {}) {
  if (!mongoose.isValidObjectId(rawId)) {
    return { ok: false, error: 'Invalid id.' }
  }
  const $set = {}
  if (title !== undefined) {
    $set.title = safeString(title)
  }
  if (url !== undefined) {
    const u = safeString(url)
    if (!u) return { ok: false, error: 'url cannot be empty.' }
    const key = extractS3KeyFromPublicUrl(u)
    if (!key) return { ok: false, error: 'url must be an S3-backed CMS URL.' }
    $set.url = u.split('?')[0]
    $set.s3Key = normalizeS3ObjectKey(key)
  }
  if (Object.keys($set).length === 0) {
    return { ok: false, error: 'No updates.' }
  }
  const doc = await CmsMediaLibrary.findByIdAndUpdate(rawId, { $set }, { new: true }).lean().exec()
  if (!doc) return { ok: false, error: 'Not found.' }
  return { ok: true, item: serializeMediaDoc(doc) }
}

