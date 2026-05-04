/**
 * Global CMS reads for Mongo-backed `page_config` (GET /api/cms).
 * Use `fetchCMS` with a section slug, or `fetchCMSPage` with the canonical page key.
 */
import { sameOriginApiBase } from './cmsApiOrigin'

const API = () => sameOriginApiBase()

export type CmsPageJson = Record<string, unknown>

export async function fetchCMS(section: string): Promise<CmsPageJson> {
  const res = await fetch(`${API()}/api/cms?section=${encodeURIComponent(section)}`, { cache: 'no-store' })
  if (!res.ok) throw new Error(`CMS fetch failed: ${res.status}`)
  return (await res.json()) as CmsPageJson
}

export async function fetchCMSPage(page: string): Promise<CmsPageJson> {
  const res = await fetch(`${API()}/api/cms?page=${encodeURIComponent(page)}`, { cache: 'no-store' })
  if (!res.ok) throw new Error(`CMS fetch failed: ${res.status}`)
  return (await res.json()) as CmsPageJson
}

/** Same contract as {@link fetchCMSPage} but returns `null` instead of throwing (loading shells). */
export async function fetchCMSPageSafe(page: string): Promise<CmsPageJson | null> {
  try {
    return await fetchCMSPage(page)
  } catch (e) {
    console.error('[CMS] fetch failed', page, e)
    return null
  }
}

/** Same as {@link fetchCMS} but returns `null` on failure. */
export async function fetchCMSSectionSafe(section: string): Promise<CmsPageJson | null> {
  try {
    return await fetchCMS(section)
  } catch (e) {
    console.error('[CMS] fetch failed', section, e)
    return null
  }
}
