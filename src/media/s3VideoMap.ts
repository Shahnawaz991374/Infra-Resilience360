import { buildApiUrl } from '../services/apiBase'

/** API-relative paths; resolved to absolute URLs on web and native (see buildApiUrl). */
export const mediaApiPaths = {
  earthquake: '/api/media/s3/videos/earthquake/earthquake.mp4',
  flood: '/api/media/s3/videos/flood/flood.mp4',
  cyclone: '/api/media/s3/videos/cyclone/cyclone.mp4',
  smog: '/api/media/s3/videos/smog/smog.mp4',
  urbanfire: '/api/media/s3/videos/urban-fire/video.mp4',
} as const

/**
 * Absolute playback URLs via the backend S3 proxy (works for private buckets when the API has AWS credentials).
 */
export const mediaMap = {
  earthquake: buildApiUrl(mediaApiPaths.earthquake),
  flood: buildApiUrl(mediaApiPaths.flood),
  cyclone: buildApiUrl(mediaApiPaths.cyclone),
  smog: buildApiUrl(mediaApiPaths.smog),
  urbanfire: buildApiUrl(mediaApiPaths.urbanfire),
} as const

/** @deprecated Use `mediaMap` */
export const s3VideoMap = mediaMap

export type S3VideoHazardKey = keyof typeof mediaMap

/** Maps each Learn & Train video id to a hazard bucket for S3 fallback. */
export const learnVideoIdToS3Hazard: Record<string, S3VideoHazardKey> = {
  'flood-barriers': 'flood',
  'monsoon-damages': 'flood',
  'floodplain-recovery': 'flood',
  'stormwater-management': 'flood',
  'resilient-structures': 'earthquake',
  'global-best-practice': 'earthquake',
  'building-resilience-audit': 'earthquake',
  'infra-damages': 'earthquake',
  'innovative-tech': 'earthquake',
  'innovative-tech-sound': 'earthquake',
  'modular-bridge': 'earthquake',
  'arc-overview': 'earthquake',
  'video-3': 'earthquake',
}

export function getS3FallbackUrlForLearnVideoId(videoId: string): string | undefined {
  const hazard = learnVideoIdToS3Hazard[videoId]
  const path = hazard ? mediaApiPaths[hazard] : mediaApiPaths.earthquake
  return buildApiUrl(path)
}

/** Infra Models layout / generic intro video. */
export function getS3FallbackUrlForInfraLayout(): string {
  return buildApiUrl(mediaApiPaths.earthquake)
}
