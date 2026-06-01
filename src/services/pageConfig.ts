/** Public reads for page elements — bundled static JSON. */
import type { UniversalElementPayload } from '../types/universalElement'
import type { CmsMediaLibraryItem } from '../types/cmsMedia'
import { getStaticPageConfigRecord } from './staticContent'
import { invalidateCmsPageMemoryCache } from './cmsService'

export { normalizeElementsFromApi } from '../utils/normalizeCmsElements'

export type PageConfigRecordPayload = {
  page: string
  elements: Record<string, UniversalElementPayload>
  updatedAt: string | null
  mediaLibrary?: CmsMediaLibraryItem[]
  mergedMedia?: CmsMediaLibraryItem[]
  success?: boolean
  title?: string
  sections?: Array<{ type?: string; title?: string }>
}

const pageConfigFetchCache = new Map<string, { expires: number; data: PageConfigRecordPayload }>()
const pageConfigInflight = new Map<string, Promise<PageConfigRecordPayload>>()
const PAGE_CONFIG_CACHE_MS = 45_000

export function invalidatePageConfigFetchCache(page?: string) {
  invalidateCmsPageMemoryCache(page)
  const key = String(page ?? '')
    .trim()
    .toLowerCase()
  if (!key) {
    pageConfigFetchCache.clear()
    return
  }
  pageConfigFetchCache.delete(key)
}

function cacheKeyForPage(page: string) {
  const k = String(page || 'homepage')
    .trim()
    .toLowerCase()
  return k || 'homepage'
}

function readCachedPageConfig(page: string): PageConfigRecordPayload | null {
  const k = cacheKeyForPage(page)
  const row = pageConfigFetchCache.get(k)
  if (!row || row.expires <= Date.now()) return null
  return row.data
}

function writeCachedPageConfig(page: string, data: PageConfigRecordPayload) {
  pageConfigFetchCache.set(cacheKeyForPage(page), { data, expires: Date.now() + PAGE_CONFIG_CACHE_MS })
}

export async function fetchPageConfigRecord(page: string): Promise<PageConfigRecordPayload> {
  const cached = readCachedPageConfig(page)
  if (cached) return cached

  const k = cacheKeyForPage(page)
  let inflight = pageConfigInflight.get(k)
  if (!inflight) {
    inflight = (async () => {
      try {
        const result = getStaticPageConfigRecord(page)
        writeCachedPageConfig(page, result)
        return result
      } finally {
        pageConfigInflight.delete(k)
      }
    })()
    pageConfigInflight.set(k, inflight)
  }
  return inflight
}
