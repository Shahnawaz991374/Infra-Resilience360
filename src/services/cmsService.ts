/**
 * Global CMS reads for Mongo-backed `page_config` (GET /api/cms).
 * Uses the same API origin and URL candidates as `apiBase` (HTTPS, Vite proxy in dev). Never throws on HTTP/JSON errors.
 */
import { RESOLVED_API_ORIGIN } from '../config/api'
import { buildApiTargets, fetchApi } from './apiBase'

export type CmsPageJson = Record<string, unknown>

const stripTrailing = (value: string) => value.trim().replace(/\/+$/, '')

const envApiOverride = stripTrailing(String(import.meta.env.VITE_API_BASE_URL ?? import.meta.env.VITE_API_URL ?? ''))

/** Public API origin for CMS reads (matches `API_BASE` / `RESOLVED_API_ORIGIN`). Used by `homepageConfig`. */
export const BASE = stripTrailing(
  envApiOverride ||
    RESOLVED_API_ORIGIN ||
    (typeof window !== 'undefined' ? stripTrailing(String(window.location?.origin ?? '')) : ''),
)

const FALLBACK_BG_VIDEO =
  'https://pak-population-data.s3.eu-north-1.amazonaws.com/resilience360/background/home.mp4'
const FALLBACK_BG_IMAGE =
  'https://pak-population-data.s3.eu-north-1.amazonaws.com/resilience360/background/home.jpg'

/** Short TTL cache so parallel callers (page-config hook + BackgroundMedia + polling) hit one GET/clone set. */
const CMS_PAGE_CACHE_TTL_MS = 45_000
const cmsPageMemoryCache = new Map<string, { data: CmsPageJson; expires: number }>()
const cmsPageFetchInflight = new Map<string, Promise<CmsPageJson>>()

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

/** Drop cached GET `/api/cms?page=…` JSON (call when page_config invalidates or CMS updates). */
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

function ensureBackgroundMediaFallback(data: CmsPageJson | Record<string, unknown> | null | undefined): CmsPageJson {
  const d = data && typeof data === 'object' ? ({ ...data } as CmsPageJson) : ({ page: 'homepage' } as CmsPageJson)
  const raw = d.backgroundMedia as unknown
  const prevBm =
    raw && typeof raw === 'object' && !Array.isArray(raw) ?
      {
        video: String((raw as { video?: unknown }).video ?? '').trim(),
        image: String((raw as { image?: unknown }).image ?? '').trim(),
      }
    : { video: '', image: '' }
  const bv = String((d as { backgroundVideo?: unknown }).backgroundVideo ?? '').trim()
  const bi = String((d as { backgroundImage?: unknown }).backgroundImage ?? '').trim()
  return {
    ...d,
    backgroundMedia: {
      video: prevBm.video || bv || FALLBACK_BG_VIDEO,
      image: prevBm.image || bi || FALLBACK_BG_IMAGE,
    },
  }
}

/** Minimal structure when CMS HTTP fails (no media URLs — those must come from Mongo via API). */
const PUBLIC_CMS_PAGE_FALLBACKS: Record<string, Pick<CmsPageJson, 'title' | 'sections' | 'success'>> = {
  homepage: {
    success: true,
    title: 'Resilience360',
    sections: [{ type: 'content', title: 'Home' }],
  },
  'disaster-dashboard': {
    success: true,
    title: 'Disaster Dashboard',
    sections: [{ type: 'dashboard', title: 'Live disaster intelligence' }],
  },
  'apply-region': {
    success: true,
    title: 'Construct in My Region',
    sections: [{ type: 'guidance', title: 'Regional Construction Guidance' }],
  },
  learn: {
    success: true,
    title: 'Learn & Train',
    sections: [{ type: 'content', title: 'Learning content' }],
  },
  retrofit: {
    success: true,
    title: 'Retrofit',
    sections: [{ type: 'content', title: 'Retrofit tools' }],
  },
  'smart-construction': {
    success: true,
    title: 'Smart Construction',
    sections: [{ type: 'content', title: 'Construction guidance' }],
  },
  'retrofit-calculator': {
    success: true,
    title: 'Retrofit Calculator',
    sections: [{ type: 'calculator', title: 'Structural retrofit assessment' }],
  },
}

function cmsPageNetworkFallback(slug: string): CmsPageJson {
  const base = emptyCmsPageJson(slug) as CmsPageJson
  const extra = PUBLIC_CMS_PAGE_FALLBACKS[slug]
  return ensureBackgroundMediaFallback(extra ? { ...base, ...extra, page: slug } : base)
}

let cmsLoadedOkLogged = false

const warnedKeys = new Map<string, number>()
const WARN_THROTTLE_MS = 60_000

function warnThrottled(key: string, message: string, detail?: unknown) {
  const now = Date.now()
  const last = warnedKeys.get(key) ?? 0
  if (now - last < WARN_THROTTLE_MS) return
  warnedKeys.set(key, now)
  console.warn(message, detail ?? '')
}

function emptyCmsPageJson(page: string): Record<string, unknown> {
  const slug = String(page || 'homepage').trim() || 'homepage'
  return {
    page: slug,
    elements: {},
    mediaLibrary: [],
    updatedAt: null,
    backgroundMedia: { video: '', image: '' },
  }
}

async function fetchCmsFirstOk(pathAndQuery: string): Promise<Response | null> {
  const path = pathAndQuery.startsWith('/') ? pathAndQuery : `/${pathAndQuery}`
  const pageConfigAlias =
    path.startsWith('/api/cms') ? `/api/page-config${path.slice('/api/cms'.length)}` : null
  const targets = [...buildApiTargets(path), ...(pageConfigAlias ? buildApiTargets(pageConfigAlias) : [])]
  const seen = new Set<string>()
  for (const url of targets) {
    if (seen.has(url)) continue
    seen.add(url)
    try {
      const res = await fetchApi(url, { cache: 'no-store' })
      if (res.ok) return res
      warnThrottled(`cms:http:${path}:${res.status}`, '[CMS] request not OK', { url, status: res.status })
    } catch {
      /* network error */
    }
  }
  return null
}

export async function fetchCMS(section: string): Promise<CmsPageJson> {
  const sec = String(section ?? '').trim()
  if (!sec) return ensureBackgroundMediaFallback(emptyCmsPageJson('homepage') as CmsPageJson)
  const path = `/api/cms?section=${encodeURIComponent(sec)}`
  const res = await fetchCmsFirstOk(path)
  if (!res) {
    warnThrottled(`cms:section:${sec}`, '[CMS] fetchCMS: all bases failed, using empty fallback', sec)
    return ensureBackgroundMediaFallback(emptyCmsPageJson(sec || 'global') as CmsPageJson)
  }
  try {
    const json = (await res.json()) as CmsPageJson
    if (!cmsLoadedOkLogged) {
      cmsLoadedOkLogged = true
      console.info('[CMS] Loaded successfully', { section: sec })
    }
    return ensureBackgroundMediaFallback(json && typeof json === 'object' ? json : (emptyCmsPageJson(sec) as CmsPageJson))
  } catch {
    warnThrottled(`cms:section-json:${sec}`, '[CMS] fetchCMS: invalid JSON, using empty fallback', sec)
    return ensureBackgroundMediaFallback(emptyCmsPageJson(sec) as CmsPageJson)
  }
}

async function fetchCMSPageFromNetwork(slug: string): Promise<CmsPageJson> {
  const path = `/api/cms?page=${encodeURIComponent(slug)}`
  const res = await fetchCmsFirstOk(path)
  if (!res) {
    warnThrottled(`cms:page:${slug}`, '[CMS] fetchCMSPage: all bases failed, using fallback', slug)
    return cmsPageNetworkFallback(slug)
  }
  try {
    const json = (await res.json()) as CmsPageJson
    const out = (json && typeof json === 'object' ? json : emptyCmsPageJson(slug)) as CmsPageJson
    if (!cmsLoadedOkLogged) {
      cmsLoadedOkLogged = true
      console.info('[CMS] Loaded successfully', { page: slug })
    }
    return ensureBackgroundMediaFallback(out)
  } catch {
    warnThrottled(`cms:page-json:${slug}`, '[CMS] fetchCMSPage: invalid JSON, using empty fallback', slug)
    return cmsPageNetworkFallback(slug)
  }
}

export async function fetchCMSPage(page: string): Promise<CmsPageJson> {
  const slug = String(page || 'homepage').trim() || 'homepage'
  const key = cacheKeyForCmsPageQuery(slug)

  const hit = cmsPageMemoryCache.get(key)
  if (hit && hit.expires > Date.now()) {
    return clonePlainCmsJson(hit.data)
  }

  let inflight = cmsPageFetchInflight.get(key)
  if (!inflight) {
    inflight = (async () => {
      try {
        const data = await fetchCMSPageFromNetwork(slug)
        cmsPageMemoryCache.set(key, { data, expires: Date.now() + CMS_PAGE_CACHE_TTL_MS })
        return data
      } finally {
        cmsPageFetchInflight.delete(key)
      }
    })()
    cmsPageFetchInflight.set(key, inflight)
  }

  const raw = await inflight
  return clonePlainCmsJson(raw)
}

/** Same contract as {@link fetchCMSPage} but never throws (network-safe). */
export async function fetchCMSPageSafe(page: string): Promise<CmsPageJson> {
  try {
    return await fetchCMSPage(page)
  } catch (e) {
    warnThrottled(`cms:safe:${page}`, '[CMS] fetchCMSPageSafe unexpected error', e)
    return ensureBackgroundMediaFallback(emptyCmsPageJson(page) as CmsPageJson)
  }
}

/** Same as {@link fetchCMS} but never throws. */
export async function fetchCMSSectionSafe(section: string): Promise<CmsPageJson> {
  try {
    return await fetchCMS(section)
  } catch (e) {
    warnThrottled(`cms:safe-section:${section}`, '[CMS] fetchCMSSectionSafe unexpected error', e)
    return ensureBackgroundMediaFallback(emptyCmsPageJson(section) as CmsPageJson)
  }
}
