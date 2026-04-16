/**
 * Centralized S3 MP4 (H.264) URLs — same buckets as main Resilience360 app.
 */
export const mediaMap = {
  earthquake: 'https://pak-population-data.s3.amazonaws.com/videos/earthquake/earthquake.mp4',
  flood: 'https://pak-population-data.s3.amazonaws.com/videos/flood/flood.mp4',
  cyclone: 'https://pak-population-data.s3.amazonaws.com/videos/cyclone/cyclone.mp4',
  smog: 'https://pak-population-data.s3.amazonaws.com/videos/smog/smog.mp4',
  urbanfire: 'https://pak-population-data.s3.amazonaws.com/videos/urban-fire/video.mp4',
} as const

export const DEFAULT_GUIDANCE_VIDEO_PATH = mediaMap.earthquake

/** Per-disaster guidance video (S3). Unmapped hazards reuse earthquake. */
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
