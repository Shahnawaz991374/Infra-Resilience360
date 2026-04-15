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
 * 1) Next to the built app: videos/<slug>/video.webm | video.mp4 (Vite public/ + subpath deploys)
 * 2) Monorepo root static host: /videos/<slug>.webm | /videos/<slug>.mp4
 */
export const getGuidanceVideoCandidates = (disasterKey: string): string[] => {
  const slug = GUIDANCE_VIDEO_SLUG_BY_DISASTER[disasterKey] ?? 'earthquake'
  const ordered: string[] = []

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

  ordered.push(`/videos/${slug}.webm`, `/videos/${slug}.mp4`)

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
