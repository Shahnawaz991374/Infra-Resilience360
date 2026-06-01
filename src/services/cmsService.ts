/**
 * Public page content reads — bundled static JSON (no GET /api/cms).
 */
import type { CmsPageJson } from './cmsServiceTypes'
import { getStaticCmsPage } from './staticContent'

export type { CmsPageJson } from './cmsServiceTypes'

export const BASE = ''

const CMS_PAGE_CACHE_TTL_MS = 45_000
const cmsPageMemoryCache = new Map<string, { data: CmsPageJson; expires: number }>()

function cacheKeyForCmsPageQuery(slug: string) {
  return `page:${String(slug || 'homepage').trim().toLowerCase() || 'homepage'}`
}

function clonePlainCmsJson(data: CmsPageJson): CmsPageJson {
  try {
    return structuredClone(data) as CmsPageJson
  } catch {
    return JSON.parse(JSON.stringify(data)) as CmsPageJson
  }
}

export function invalidateCmsPageMemoryCache(page?: string) {
  const k = String(page ?? '')
    .trim()
    .toLowerCase()
  if (!k) {
    cmsPageMemoryCache.clear()
    return
  }
  cmsPageMemoryCache.delete(cacheKeyForCmsPageQuery(k))
}

export async function fetchCMS(section: string): Promise<CmsPageJson> {
  const sec = String(section ?? '').trim() || 'homepage'
  return fetchCMSPage(sec === 'global' ? 'homepage' : sec)
}

export async function fetchCMSPage(page: string): Promise<CmsPageJson> {
  const slug = String(page || 'homepage').trim() || 'homepage'
  const key = cacheKeyForCmsPageQuery(slug)
  const hit = cmsPageMemoryCache.get(key)
  if (hit && hit.expires > Date.now()) {
    return clonePlainCmsJson(hit.data)
  }
  const data = getStaticCmsPage(slug)
  cmsPageMemoryCache.set(key, { data, expires: Date.now() + CMS_PAGE_CACHE_TTL_MS })
  return clonePlainCmsJson(data)
}

export async function fetchCMSPageSafe(page: string): Promise<CmsPageJson> {
  try {
    return await fetchCMSPage(page)
  } catch {
    return getStaticCmsPage(page)
  }
}

export async function fetchCMSSectionSafe(section: string): Promise<CmsPageJson> {
  return fetchCMSPageSafe(section)
}
