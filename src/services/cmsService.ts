/**
 * Global CMS reads for Mongo-backed `page_config` (GET /api/cms).
 * When `VITE_API_BASE_URL` / `VITE_API_URL` is set (Vercel + remote API), that origin is tried **first**,
 * then the page origin as fallback. Never throws on HTTP or JSON errors — returns an empty page
 * payload so hooks do not spin on failures.
 */
import API_BASE_FROM_CONFIG from '../config/api'

const stripTrailingSlash = (value: string) => value.replace(/\/+$/, '')

export type CmsPageJson = Record<string, unknown>

/** Client fallbacks when CMS HTTP fails — mirror server `PUBLIC_CMS_PAGE_DEFAULTS` (no 404 UX). */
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
  const base = emptyCmsPageJson(slug)
  const extra = PUBLIC_CMS_PAGE_FALLBACKS[slug]
  return extra ? { ...base, ...extra, page: slug } : base
}

function cmsFetchBases(): string[] {
  const env = stripTrailingSlash(String(API_BASE_FROM_CONFIG ?? '').trim())
  const origin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : ''
  const bases: string[] = []
  if (env) bases.push(env)
  if (origin && origin !== env) bases.push(origin)
  if (bases.length === 0) bases.push('')
  return [...new Set(bases)]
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
  }
}

async function fetchCmsFirstOk(pathAndQuery: string): Promise<Response | null> {
  for (const base of cmsFetchBases()) {
    const url = base ? `${base}${pathAndQuery}` : pathAndQuery
    try {
      const res = await fetch(url, { cache: 'no-store' })
      if (res.ok) return res
      warnThrottled(`cms:http:${pathAndQuery}:${res.status}`, '[CMS] request not OK, trying next base', res.status)
    } catch {
      /* try next base */
    }
  }
  return null
}

export async function fetchCMS(section: string): Promise<CmsPageJson> {
  const sec = String(section ?? '').trim()
  if (!sec) return emptyCmsPageJson('homepage')
  const path = `/api/cms?section=${encodeURIComponent(sec)}`
  const res = await fetchCmsFirstOk(path)
  if (!res) {
    warnThrottled(`cms:section:${sec}`, '[CMS] fetchCMS: all bases failed, using empty fallback', sec)
    return emptyCmsPageJson(sec || 'global')
  }
  try {
    const json = (await res.json()) as CmsPageJson
    if (!cmsLoadedOkLogged) {
      cmsLoadedOkLogged = true
      console.info('[CMS] Loaded successfully', { section: sec })
    }
    return json && typeof json === 'object' ? json : emptyCmsPageJson(sec)
  } catch {
    warnThrottled(`cms:section-json:${sec}`, '[CMS] fetchCMS: invalid JSON, using empty fallback', sec)
    return emptyCmsPageJson(sec)
  }
}

export async function fetchCMSPage(page: string): Promise<CmsPageJson> {
  const slug = String(page || 'homepage').trim() || 'homepage'
  const path = `/api/cms?page=${encodeURIComponent(slug)}`
  const res = await fetchCmsFirstOk(path)
  if (!res) {
    warnThrottled(`cms:page:${slug}`, '[CMS] fetchCMSPage: all bases failed, using fallback', slug)
    return cmsPageNetworkFallback(slug)
  }
  try {
    const json = (await res.json()) as CmsPageJson
    const out = json && typeof json === 'object' ? json : emptyCmsPageJson(slug)
    if (!cmsLoadedOkLogged) {
      cmsLoadedOkLogged = true
      console.info('[CMS] Loaded successfully', { page: slug })
    }
    return out
  } catch {
    warnThrottled(`cms:page-json:${slug}`, '[CMS] fetchCMSPage: invalid JSON, using empty fallback', slug)
    return cmsPageNetworkFallback(slug)
  }
}

/** Same contract as {@link fetchCMSPage} but never throws (network-safe). */
export async function fetchCMSPageSafe(page: string): Promise<CmsPageJson> {
  try {
    return await fetchCMSPage(page)
  } catch (e) {
    warnThrottled(`cms:safe:${page}`, '[CMS] fetchCMSPageSafe unexpected error', e)
    return emptyCmsPageJson(page)
  }
}

/** Same as {@link fetchCMS} but never throws. */
export async function fetchCMSSectionSafe(section: string): Promise<CmsPageJson> {
  try {
    return await fetchCMS(section)
  } catch (e) {
    warnThrottled(`cms:safe-section:${section}`, '[CMS] fetchCMSSectionSafe unexpected error', e)
    return emptyCmsPageJson(section)
  }
}
