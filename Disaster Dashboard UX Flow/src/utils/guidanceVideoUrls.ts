/** Slug segment used under public/videos/... for each disaster id. */
export const GUIDANCE_VIDEO_SLUG_BY_DISASTER: Record<string, string> = {
  flood: 'flood',
  earthquake: 'earthquake',
  'urban-fire': 'urban-fire',
  'crop-fire': 'crop-fire',
  heatwave: 'heatwave',
  'load-shedding': 'load-shedding',
  'storm-cyclone': 'storm-cyclone',
  landslide: 'landslide',
  'cold-wave': 'cold-wave',
  smog: 'smog'
}

/**
 * Canonical videos shipped under repo `public/assets/for disaster dashboard/<Folder>/...`
 * (URL-encoded path segments; matches Windows folder names.)
 */
const DASHBOARD_ASSET_VIDEO: Record<string, { folder: string; file: string }> = {
  flood: { folder: 'Flood', file: 'video.mp4' },
  earthquake: { folder: 'Earthquake', file: 'video.mp4' },
  'urban-fire': { folder: 'Urban fire', file: 'Video.mp4' },
  'crop-fire': { folder: 'Crop Fire', file: 'Video.mp4' },
  heatwave: { folder: 'Heatwave', file: 'video.mp4' },
  'load-shedding': { folder: 'Loadshedding', file: 'video.mp4' },
  'storm-cyclone': { folder: 'Storm Cyclone', file: 'Video.mp4' },
  landslide: { folder: 'Landslide', file: 'video.mp4' },
  'cold-wave': { folder: 'Cold wave', file: 'Video.mp4' },
  smog: { folder: 'Smog', file: 'video.mp4' }
}

/**
 * Map a path under the site `public/` root (no leading slash) to a full URL.
 * When the dashboard is embedded (iframe) or served under `.../disaster-dashboard/`,
 * root-absolute `/assets/...` would miss the deploy base (e.g. GitHub Pages /repo/).
 * Resolve via `../` from the current document so assets load next to `disaster-dashboard/`.
 */
export const resolvePublicAssetUrl = (pathFromPublicRoot: string): string => {
  const normalized = pathFromPublicRoot.replace(/^\/+/, '')

  if (typeof window === 'undefined') {
    return `/${normalized}`
  }

  let embedded = false
  try {
    embedded = window.self !== window.top
  } catch {
    embedded = true
  }

  const underDisasterDashboardPath = window.location.pathname.includes('/disaster-dashboard')

  if (underDisasterDashboardPath || embedded) {
    try {
      return new URL(`../${normalized}`, window.location.href).href
    } catch {
      return `/${normalized}`
    }
  }

  return `/${normalized}`
}

/** e.g. /Repo/assets/for%20disaster%20dashboard/Flood/video.mp4 when nested under disaster-dashboard */
export const buildDashboardAssetVideoUrl = (disasterKey: string): string => {
  const meta = DASHBOARD_ASSET_VIDEO[disasterKey] ?? DASHBOARD_ASSET_VIDEO.earthquake
  const segments = ['assets', 'for disaster dashboard', meta.folder, meta.file]
  const encodedPath = segments.map((s) => encodeURIComponent(s)).join('/')
  return resolvePublicAssetUrl(encodedPath)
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

/**
 * Resolves every place guidance videos may live:
 * 1) Primary: /assets/for disaster dashboard/<Folder>/video.mp4 (repo public/)
 * 2) Next to the built app: videos/<slug>/video.webm | video.mp4 (Vite public/ + subpath deploys)
 * 3) Monorepo root static host: /videos/<slug>.webm | /videos/<slug>.mp4
 */
export const getGuidanceVideoCandidates = (disasterKey: string): string[] => {
  const slug = GUIDANCE_VIDEO_SLUG_BY_DISASTER[disasterKey] ?? 'earthquake'
  const ordered: string[] = []

  ordered.push(buildDashboardAssetVideoUrl(disasterKey))

  if (typeof window !== 'undefined') {
    try {
      const baseHref = new URL(import.meta.env.BASE_URL || '/', window.location.href).href
      ordered.push(
        new URL(`videos/${slug}/video.webm`, baseHref).href,
        new URL(`videos/${slug}/video.mp4`, baseHref).href
      )
    } catch {
      // ignore invalid base
    }
  }

  ordered.push(resolvePublicAssetUrl(`videos/${slug}.webm`), resolvePublicAssetUrl(`videos/${slug}.mp4`))

  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of ordered) {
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
