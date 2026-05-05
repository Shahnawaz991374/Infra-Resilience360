/// <reference path="../../../src/vite-env.d.ts" />

import { buildApiTargets, buildApiUrl } from '../../../src/services/apiBase'

type FolderRow = { video?: string; audio?: string; image?: string }

/** Matches server `s3CmsHelpers` default for rewriting direct object URLs to the app proxy. */
const DEFAULT_S3_PUBLIC_BASE = 'https://pak-population-data.s3.eu-north-1.amazonaws.com'

function absoluteProxyUrlForS3Key(canonicalKey: string): string {
  const segments = canonicalKey
    .split('/')
    .filter(Boolean)
    .map((s) => encodeURIComponent(s))
  const rel = `/api/media/s3/${segments.join('/')}`
  if (typeof window === 'undefined') return rel
  try {
    return buildApiUrl(rel)
  } catch {
    return rel
  }
}

/** Client template when manifest has no row: same keys as server `defaultS3MediaForHazardId`, via `/api/media/s3/`. */
function templateUrlsForFolderSlug(folderSlug: string): FolderRow {
  const id = folderSlug.trim().toLowerCase()
  if (!id) return {}
  const baseKey = `resilience360/disaster-dashboard/${id}`
  return {
    video: absoluteProxyUrlForS3Key(`${baseKey}/video.mp4`),
    audio: absoluteProxyUrlForS3Key(`${baseKey}/audio.m4a`),
    image: absoluteProxyUrlForS3Key(`${baseKey}/image.png`),
  }
}

/** Rewrite legacy direct HTTPS disaster-dashboard objects to the API proxy (private bucket / CORS safe). */
function rewriteDirectHttpsDisasterDashboard(trimmed: string): string | null {
  const base = DEFAULT_S3_PUBLIC_BASE.replace(/\/+$/, '')
  const lower = trimmed.toLowerCase()
  if (!lower.startsWith(`${base.toLowerCase()}/`)) return null
  const pathPart = trimmed.slice(base.length + 1).split('?')[0]
  let key: string
  try {
    key = decodeURIComponent(pathPart)
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
  } catch {
    return null
  }
  if (
    !key.startsWith('resilience360/disaster-dashboard/') &&
    !key.startsWith('disaster-dashboard/') &&
    !key.startsWith('for-disaster-dashboard/')
  ) {
    return null
  }
  return absoluteProxyUrlForS3Key(key)
}

/** Maps normalized UI disaster keys → folder slugs (must match GET /api/content/disasterdashboard keys). */
const DISASTER_TO_FOLDER: Record<string, string> = {
  flood: 'flood',
  earthquake: 'earthquake',
  cyclone: 'cyclone',
  'urban-fire': 'urban-fire',
  'crop-fire': 'crop-fire',
  heatwave: 'heatwave',
  loadshedding: 'loadshedding',
  'load-shedding': 'load-shedding',
  'storm-cyclone': 'storm-cyclone',
  landslide: 'landslide',
  'cold-wave': 'cold-wave',
  smog: 'smog',
}

/** Alternate Content/S3 folder keys for the same hazard (see server `s3FolderToHazardId`). */
function folderSlugCandidates(normalizedKey: string): string[] {
  const k = normalizedKey.toLowerCase()
  const folder = (DISASTER_TO_FOLDER[k] ?? 'earthquake').toLowerCase()
  if (k === 'storm-cyclone' || folder === 'storm-cyclone') {
    return ['storm-cyclone', 'cyclone']
  }
  if (k === 'load-shedding' || folder === 'load-shedding') {
    return ['load-shedding', 'loadshedding', 'loadscheduling']
  }
  return [folder]
}

/** Manifest rows may contain non-strings from legacy or bad CMS data; never propagate those to `.trim()` / URL code. */
function coerceFolderMediaUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const t = value.trim()
  return t.length > 0 ? t : undefined
}

function firstMediaUrl(
  arr: unknown,
  legacy?: unknown,
): string | undefined {
  if (Array.isArray(arr) && arr.length > 0) {
    const el = arr[0] as { url?: string } | string
    if (typeof el === 'string' && el.trim()) return el.trim()
    if (el && typeof el === 'object' && typeof (el as { url?: string }).url === 'string') {
      const u = String((el as { url: string }).url).trim()
      if (u) return u
    }
  }
  return coerceFolderMediaUrl(legacy)
}

let disasterFolderCache: Record<string, FolderRow> | null = null
let disasterLoadPromise: Promise<void> | null = null

export function resetDisasterDashboardMediaCache(): void {
  disasterFolderCache = null
  disasterLoadPromise = null
}

/**
 * Loads folder→media URLs from MongoDB via GET /content/disasterdashboard (or /api/content alias).
 */
export async function loadDisasterDashboardMediaFromApi(): Promise<void> {
  if (disasterLoadPromise) return disasterLoadPromise
  disasterLoadPromise = (async () => {
    try {
      const candidateUrls = [
        ...buildApiTargets('/api/disaster-dashboard'),
        ...buildApiTargets('/content/disasterdashboard'),
        ...buildApiTargets('/api/content/disasterdashboard'),
      ]
      const seen = new Set<string>()
      let res: Response | null = null
      for (const url of candidateUrls) {
        if (seen.has(url)) continue
        seen.add(url)
        const attempt = await fetch(url, { cache: 'no-store', headers: { 'Cache-Control': 'no-cache' } })
        if (attempt.ok) {
          res = attempt
          break
        }
      }
      if (!res || !res.ok) {
        console.warn(
          '[disaster-dashboard] manifest request failed:',
          res?.status ?? 'no response',
          res?.url ?? '(unknown URL)',
        )
        disasterFolderCache = {}
        return
      }

      let data: Record<string, unknown>
      try {
        data = (await res.json()) as Record<string, unknown>
      } catch (parseErr) {
        console.error('[disaster-dashboard] manifest JSON parse failed:', parseErr)
        disasterFolderCache = {}
        return
      }

      const next: Record<string, FolderRow> = {}
      const skipTop = new Set([
        'section',
        'updatedAt',
        'videos',
        'images',
        'audio',
        'documents',
        'groupedByFolder',
      ])

      const ingestFolderRow = (folderKey: string, row: unknown) => {
        if (!row || typeof row !== 'object' || Array.isArray(row)) return
        const slug = folderKey.toLowerCase()
        const r = row as FolderRow & {
          images?: unknown
          videos?: unknown
          audio?: unknown
        }
        if (Array.isArray(r.images) || Array.isArray(r.videos) || Array.isArray(r.audio)) {
          const legacy = row as FolderRow
          next[slug] = {
            image: firstMediaUrl(r.images, legacy.image),
            video: firstMediaUrl(r.videos, legacy.video),
            audio: firstMediaUrl(r.audio, legacy.audio),
          }
          return
        }
        next[slug] = {
          video: coerceFolderMediaUrl(r.video),
          audio: coerceFolderMediaUrl(r.audio),
          image: coerceFolderMediaUrl(r.image),
        }
      }

      for (const [k, v] of Object.entries(data)) {
        if (skipTop.has(k)) continue

        if (k === 'groupedByFolder' && v && typeof v === 'object' && !Array.isArray(v)) {
          for (const [folderKey, row] of Object.entries(v as Record<string, unknown>)) {
            ingestFolderRow(folderKey, row)
          }
          continue
        }

        if (Array.isArray(v)) continue

        if (v && typeof v === 'object') {
          ingestFolderRow(k, v)
        }
      }

      const pages = data.pages
      if (Array.isArray(pages)) {
        for (const p of pages) {
          if (!p || typeof p !== 'object') continue
          const hid = String((p as { hazardId?: string }).hazardId ?? '')
            .trim()
            .toLowerCase()
          if (!hid || hid === 'portal') continue
          const m = (p as { media?: unknown }).media
          if (!m || typeof m !== 'object' || Array.isArray(m)) continue
          const r = m as FolderRow
          const slug = hid
          const prev = next[slug] || {}
          next[slug] = {
            video: coerceFolderMediaUrl(r.video) ?? prev.video,
            audio: coerceFolderMediaUrl(r.audio) ?? prev.audio,
            image: coerceFolderMediaUrl(r.image) ?? prev.image,
          }
        }
      }

      if (Object.keys(next).length === 0) {
        console.info('[disaster-dashboard] manifest contained no folder media rows (empty or missing groupedByFolder)')
      }

      const mergeFolderRow = (toKey: string, fromKey: string) => {
        const from = next[fromKey]
        if (!from) return
        const to = next[toKey] || {}
        next[toKey] = {
          video: coerceFolderMediaUrl(to.video) ?? coerceFolderMediaUrl(from.video),
          audio: coerceFolderMediaUrl(to.audio) ?? coerceFolderMediaUrl(from.audio),
          image: coerceFolderMediaUrl(to.image) ?? coerceFolderMediaUrl(from.image),
        }
      }
      mergeFolderRow('load-shedding', 'loadshedding')
      mergeFolderRow('load-shedding', 'loadscheduling')
      mergeFolderRow('storm-cyclone', 'cyclone')

      disasterFolderCache = next
    } catch (err) {
      console.error('[disaster-dashboard] loadDisasterDashboardMediaFromApi failed:', err)
      disasterFolderCache = {}
    }
  })()
  return disasterLoadPromise
}

export function getDisasterFolderCache(): Record<string, FolderRow> | null {
  return disasterFolderCache
}

export const normalizeDisasterVideoKey = (raw: string): string =>
  raw
    .toLowerCase()
    .trim()
    .replace(/\s*\/\s*/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')

const appendCacheBust = (url: string, t: number): string => {
  const sep = url.includes('?') ? '&' : '?'
  return `${url}${sep}t=${t}`
}

/**
 * Map a path under the site `public/` root (no leading slash) to a full URL.
 * Absolute `https://` URLs are returned unchanged (then cache-busted separately).
 */
export const resolvePublicAssetUrl = (pathFromPublicRoot: string): string => {
  const normalized = pathFromPublicRoot.replace(/^\/+/, '')

  if (/^https?:\/\//i.test(normalized)) {
    return normalized
  }

  if (typeof window === 'undefined') {
    return `/${normalized}`
  }

  const path = window.location.pathname
  const marker = '/disaster-dashboard'
  const idx = path.indexOf(marker)
  const deployPathPrefix = idx >= 0 ? path.slice(0, idx) : ''
  const root = `${window.location.origin}${deployPathPrefix}`.replace(/\/$/, '')
  return `${root}/${normalized}`
}

export const resolveGuidanceVideoPath = (disasterKey: string): string => {
  const key = normalizeDisasterVideoKey(disasterKey)
  const slugs = folderSlugCandidates(key)
  for (const slug of slugs) {
    const row = disasterFolderCache?.[slug] ?? disasterFolderCache?.[key]
    const v = row?.video
    if (v) return v
  }
  for (const slug of slugs) {
    const tmpl = templateUrlsForFolderSlug(slug)
    if (tmpl.video) return tmpl.video
  }
  return ''
}

export const resolveGuidanceAudioPath = (disasterKey: string): string => {
  const key = normalizeDisasterVideoKey(disasterKey)
  const slugs = folderSlugCandidates(key)
  for (const slug of slugs) {
    const row = disasterFolderCache?.[slug] ?? disasterFolderCache?.[key]
    const a = row?.audio
    if (a) return a
  }
  for (const slug of slugs) {
    const tmpl = templateUrlsForFolderSlug(slug)
    if (tmpl.audio) return tmpl.audio
  }
  return ''
}

/** First guidance image URL for disaster (MongoDB / S3 via manifest). */
export const resolveGuidanceImagePath = (disasterKey: string): string => {
  const key = normalizeDisasterVideoKey(disasterKey)
  const slugs = folderSlugCandidates(key)
  for (const slug of slugs) {
    const row = disasterFolderCache?.[slug] ?? disasterFolderCache?.[key]
    const img = row?.image
    if (img) return img
  }
  for (const slug of slugs) {
    const tmpl = templateUrlsForFolderSlug(slug)
    if (tmpl.image) return tmpl.image
  }
  return ''
}

export const toWebSafeUrl = (value?: string | null): string | undefined => {
  if (value == null || typeof value !== 'string') {
    return undefined
  }

  const trimmed = value.trim()
  if (!trimmed) {
    return undefined
  }

  if (/^[a-zA-Z]:\\/.test(trimmed) || /^file:\/\//i.test(trimmed)) {
    return undefined
  }

  if (trimmed.startsWith('/api/media/s3/') && typeof window !== 'undefined') {
    try {
      return buildApiUrl(trimmed)
    } catch {
      return trimmed
    }
  }

  if (/^https?:\/\//i.test(trimmed)) {
    const proxied = rewriteDirectHttpsDisasterDashboard(trimmed)
    if (proxied) return proxied
    return trimmed
  }

  if (trimmed.startsWith('/')) {
    return trimmed
  }

  try {
    return new URL(trimmed, window.location.origin).toString()
  } catch {
    return undefined
  }
}

export const getResolvedGuidanceVideoSrc = (disasterKey: string): { primary: string; fallback: string } => {
  const primaryPath = resolveGuidanceVideoPath(disasterKey)
  return {
    primary: primaryPath,
    fallback: primaryPath,
  }
}

export const getGuidanceVideoCandidates = (disasterKey: string, cacheBustMs: number): string[] => {
  const key = normalizeDisasterVideoKey(disasterKey)
  const seen = new Set<string>()
  const out: string[] = []
  for (const slug of folderSlugCandidates(key)) {
    const row = disasterFolderCache?.[slug]
    const tmpl = templateUrlsForFolderSlug(slug)
    const raw = row?.video ?? tmpl.video ?? ''
    const safe = toWebSafeUrl(raw)
    if (!safe) continue
    const dedupeKey = safe.split('?')[0]
    if (seen.has(dedupeKey)) continue
    seen.add(dedupeKey)
    out.push(appendCacheBust(safe, cacheBustMs))
  }
  return out
}

export const getGuidanceAudioCandidates = (disasterKey: string, cacheBustMs: number): string[] => {
  const key = normalizeDisasterVideoKey(disasterKey)
  const seen = new Set<string>()
  const out: string[] = []
  for (const slug of folderSlugCandidates(key)) {
    const row = disasterFolderCache?.[slug]
    const tmpl = templateUrlsForFolderSlug(slug)
    const raw = row?.audio ?? tmpl.audio ?? ''
    const safe = toWebSafeUrl(raw)
    if (!safe) continue
    const dedupeKey = safe.split('?')[0]
    if (seen.has(dedupeKey)) continue
    seen.add(dedupeKey)
    out.push(appendCacheBust(safe, cacheBustMs))
  }
  return out
}

export type GuidanceVideoErrorUi = {
  unableToLoadVideo: string
  videoErrNetwork: string
  videoErrDecode: string
  videoErrFormat: string
  videoErrGeneric: string
  videoLoadErrorHint: string
}

export const formatGuidanceVideoErrorMessage = (
  ui: GuidanceVideoErrorUi,
  mediaErrorCode: number | undefined,
): string => {
  let detail = ui.videoErrGeneric
  if (mediaErrorCode === 2) {
    detail = ui.videoErrNetwork
  } else if (mediaErrorCode === 3) {
    detail = ui.videoErrDecode
  } else if (mediaErrorCode === 4) {
    detail = ui.videoErrFormat
  }
  return `${ui.unableToLoadVideo}\n\n${detail}\n\n${ui.videoLoadErrorHint}`
}
