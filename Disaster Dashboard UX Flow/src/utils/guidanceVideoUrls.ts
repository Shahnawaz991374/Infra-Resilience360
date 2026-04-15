/** Root-relative paths under `public/assets/for-disaster-dashboard/` (flat filenames). */
export const DEFAULT_GUIDANCE_VIDEO_PATH = '/assets/for-disaster-dashboard/default.mp4'

export const disasterVideos: Record<string, string> = {
  flood: '/assets/for-disaster-dashboard/flood.mp4',
  earthquake: '/assets/for-disaster-dashboard/earthquake.mp4',
  'urban-fire': '/assets/for-disaster-dashboard/urban-fire.mp4',
  'crop-fire': '/assets/for-disaster-dashboard/crop-fire.mp4',
  heatwave: '/assets/for-disaster-dashboard/heatwave.mp4',
  'load-shedding': '/assets/for-disaster-dashboard/load-shedding.mp4',
  'storm-cyclone': '/assets/for-disaster-dashboard/storm-cyclone.mp4',
  landslide: '/assets/for-disaster-dashboard/landslide.mp4',
  'cold-wave': '/assets/for-disaster-dashboard/cold-wave.mp4',
  smog: '/assets/for-disaster-dashboard/smog.mp4'
}

/**
 * Normalize disaster id or label for lookup: lowercase, trim, spaces/slashes → hyphen.
 */
export const normalizeDisasterVideoKey = (raw: string): string =>
  raw
    .toLowerCase()
    .trim()
    .replace(/\s*\/\s*/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')

const pathToPublicRoot = (rootRelative: string): string => rootRelative.replace(/^\/+/, '')

/**
 * Map a path under the site `public/` root (no leading slash) to a full URL.
 * Repo static files live at `<deploy-root>/assets/...` (e.g. `public/assets/`).
 * Derive deploy root as the pathname before `/disaster-dashboard`, or the origin when absent.
 */
export const resolvePublicAssetUrl = (pathFromPublicRoot: string): string => {
  const normalized = pathFromPublicRoot.replace(/^\/+/, '')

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

/** Primary video path for a disaster id (falls back to default). */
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

/** Resolved absolute URLs for the HTML video `src` (deploy-root aware). */
export const getResolvedGuidanceVideoSrc = (disasterKey: string): { primary: string; fallback: string } => {
  const primaryPath = resolveGuidanceVideoPath(disasterKey)
  const fallbackPath = DEFAULT_GUIDANCE_VIDEO_PATH
  return {
    primary: resolvePublicAssetUrl(pathToPublicRoot(primaryPath)),
    fallback: resolvePublicAssetUrl(pathToPublicRoot(fallbackPath))
  }
}

/**
 * Ordered URLs for legacy callers: primary + default when different (deduped).
 */
export const getGuidanceVideoCandidates = (disasterKey: string): string[] => {
  const { primary, fallback } = getResolvedGuidanceVideoSrc(disasterKey)
  const paths = primary === fallback ? [fallback] : [primary, fallback]

  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of paths) {
    const safe = toWebSafeUrl(raw)
    if (!safe || seen.has(safe)) continue
    seen.add(safe)
    out.push(safe)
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
  mediaErrorCode: number | undefined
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
