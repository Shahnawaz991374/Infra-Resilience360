/// <reference path="../../../src/vite-env.d.ts" />

/**
 * Hazard videos are streamed via the Resilience360 API (`/api/media/s3/...`) so private S3
 * objects work when the server has AWS credentials. Override base with VITE_API_BASE_URL.
 */
const FALLBACK_API_BASE = 'https://resilience360-backend.onrender.com'

export function getBackendApiBase(): string {
  const primary =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL
      ? String(import.meta.env.VITE_API_BASE_URL).trim().replace(/\/$/, '')
      : ''
  const secondary =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_PRODUCTION_API_FALLBACK
      ? String(import.meta.env.VITE_PRODUCTION_API_FALLBACK).trim().replace(/\/$/, '')
      : ''
  return primary || secondary || FALLBACK_API_BASE
}

const objectKeys = {
  earthquake: 'videos/earthquake/earthquake.mp4',
  flood: 'videos/flood/flood.mp4',
  cyclone: 'videos/cyclone/cyclone.mp4',
  smog: 'videos/smog/smog.mp4',
  urbanfire: 'videos/urban-fire/video.mp4',
} as const

function mediaProxyUrl(key: string): string {
  const base = getBackendApiBase()
  const segments = key.split('/').map((p) => encodeURIComponent(p))
  return `${base}/api/media/s3/${segments.join('/')}`
}

export const mediaMap = {
  earthquake: mediaProxyUrl(objectKeys.earthquake),
  flood: mediaProxyUrl(objectKeys.flood),
  cyclone: mediaProxyUrl(objectKeys.cyclone),
  smog: mediaProxyUrl(objectKeys.smog),
  urbanfire: mediaProxyUrl(objectKeys.urbanfire),
} as const

export const DEFAULT_GUIDANCE_VIDEO_PATH = mediaMap.earthquake

/** Per-disaster guidance video. Unmapped hazards reuse earthquake. */
export const disasterVideos: Record<string, string> = {
  flood: mediaMap.flood,
  earthquake: mediaMap.earthquake,
  'urban-fire': mediaMap.urbanfire,
  'crop-fire': mediaMap.urbanfire,
  heatwave: mediaMap.earthquake,
  'load-shedding': mediaMap.earthquake,
  'storm-cyclone': mediaMap.cyclone,
  landslide: mediaMap.earthquake,
  'cold-wave': mediaMap.earthquake,
  smog: mediaMap.smog,
}

export const normalizeDisasterVideoKey = (raw: string): string =>
  raw
    .toLowerCase()
    .trim()
    .replace(/\s*\/\s*/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')

const pathToPublicRoot = (rootRelative: string): string => rootRelative.replace(/^\/+/, '')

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
  return disasterVideos[key] ?? DEFAULT_GUIDANCE_VIDEO_PATH
}

export const toWebSafeUrl = (value?: string): string | undefined => {
  if (!value) {
    return undefined
  }

  const trimmed = value.trim()
  if (!trimmed) {
    return undefined
  }

  if (/^[a-zA-Z]:\\/.test(trimmed) || /^file:\/\//i.test(trimmed)) {
    return undefined
  }

  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/')) {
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
  const fallbackPath = DEFAULT_GUIDANCE_VIDEO_PATH
  return {
    primary: resolvePublicAssetUrl(pathToPublicRoot(primaryPath)),
    fallback: resolvePublicAssetUrl(pathToPublicRoot(fallbackPath)),
  }
}

export const getGuidanceVideoCandidates = (disasterKey: string, cacheBustMs: number): string[] => {
  const { primary, fallback } = getResolvedGuidanceVideoSrc(disasterKey)
  const paths = primary === fallback ? [fallback] : [primary, fallback]

  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of paths) {
    const safe = toWebSafeUrl(raw)
    if (!safe || seen.has(safe)) continue
    seen.add(safe)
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
