/// <reference path="../../../src/vite-env.d.ts" />

import { disasterMedia } from '../../../src/media/mediaMap'

/** Maps normalized UI disaster keys → slugs for `getS3FolderName` / `disasterMedia`. */
const DISASTER_TO_FOLDER: Record<string, string> = {
  flood: 'flood',
  earthquake: 'earthquake',
  'urban-fire': 'urban-fire',
  'crop-fire': 'crop-fire',
  heatwave: 'heatwave',
  'load-shedding': 'load-shedding',
  'storm-cyclone': 'storm-cyclone',
  landslide: 'landslide',
  'cold-wave': 'cold-wave',
  smog: 'smog',
}

export const DEFAULT_GUIDANCE_VIDEO_PATH = disasterMedia('earthquake').video

/** Per-disaster guidance video. Unmapped hazards reuse earthquake. */
export const disasterVideos: Record<string, string> = Object.fromEntries(
  Object.entries(DISASTER_TO_FOLDER).map(([k, folder]) => [k, disasterMedia(folder).video]),
) as Record<string, string>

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
  return disasterVideos[key] ?? DEFAULT_GUIDANCE_VIDEO_PATH
}

export const resolveGuidanceAudioPath = (disasterKey: string): string => {
  const key = normalizeDisasterVideoKey(disasterKey)
  const folder = DISASTER_TO_FOLDER[key] ?? 'earthquake'
  return disasterMedia(folder).audio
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
    primary: primaryPath,
    fallback: fallbackPath,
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

export const getGuidanceAudioCandidates = (disasterKey: string, cacheBustMs: number): string[] => {
  const raw = resolveGuidanceAudioPath(disasterKey)
  const safe = toWebSafeUrl(raw)
  if (!safe) return []
  return [appendCacheBust(safe, cacheBustMs)]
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
