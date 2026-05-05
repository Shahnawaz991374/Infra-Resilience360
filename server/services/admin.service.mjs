/**
 * Admin-side CMS writes (Mongo `page_config` upserts, page key resolution).
 * S3 upload bytes stay in the HTTP layer + `media.service`; reads stay in `cms.service`.
 */
import mongoose from 'mongoose'
import { PageConfig } from '../models/PageConfig.js'
import {
  loadMediaLibraryForPage,
  mergeBackgroundMediaForUpsert,
  mergePageElementMaps,
  normalizeElementsPayload,
} from './cms.service.mjs'
import { normalizePageKey } from '../cmsMediaLibraryHelpers.mjs'
import { resolveCmsBackgroundMedia } from '../resolveCmsBackgroundMedia.mjs'
import { bustCmsReadCache } from './cache.service.mjs'
import { logger } from './logger.service.mjs'

const safeString = (v) => String(v ?? '').trim()

/** Authoritative page_config upsert (same behavior as legacy `mergeAndUpsertPageConfig`). */
export async function upsertPageConfig({ page, elements, backgroundMedia }) {
  const incoming = normalizeElementsPayload(elements)
  if (process.env.NODE_ENV !== 'production') {
    logger.debug({ keys: Object.keys(incoming) }, '[page-config] incoming elements keys')
  }
  const existing = await PageConfig.findOne({ page }).lean().exec()
  const prev =
    existing?.elements && typeof existing.elements === 'object' && !Array.isArray(existing.elements) ?
      existing.elements
    : normalizeElementsPayload(existing?.elements)

  const merged = mergePageElementMaps(prev, incoming)
  const now = new Date()
  const nextBackgroundMedia = mergeBackgroundMediaForUpsert(existing?.backgroundMedia, backgroundMedia)

  const saved = await PageConfig.findOneAndUpdate(
    { page },
    { $set: { page, elements: merged, backgroundMedia: nextBackgroundMedia, updatedAt: now } },
    { upsert: true, new: true, runValidators: true },
  )
    .lean()
    .exec()

  logger.info({ page: saved.page, updatedAt: saved.updatedAt }, 'page_config saved')
  bustCmsReadCache()

  const outElements =
    saved.elements && typeof saved.elements === 'object' && !Array.isArray(saved.elements) ?
      saved.elements
    : {}

  const mediaLibrary = await loadMediaLibraryForPage(page)
  const bg = await resolveCmsBackgroundMedia(page, saved, mediaLibrary)

  return {
    page: saved.page,
    elements: outElements,
    mediaLibrary,
    updatedAt: saved.updatedAt ?? null,
    backgroundMedia: bg,
  }
}

/** Back-compat signature used by `cms.controller` routes. */
export async function mergeAndUpsertPageConfig(page, incomingElements, incomingBackgroundMedia) {
  return upsertPageConfig({ page, elements: incomingElements, backgroundMedia: incomingBackgroundMedia })
}

export async function resolvePageKeyForWrite(body, idParam = '') {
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

export const resolvePageKeyForCmsWrite = resolvePageKeyForWrite
