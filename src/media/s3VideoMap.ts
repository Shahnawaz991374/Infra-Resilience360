/**
 * Centralized S3 object URLs (HTTPS) for hazard-themed video. No bundled media.
 */
export const mediaMap = {
  earthquake: 'https://pak-population-data.s3.amazonaws.com/videos/earthquake/earthquake.mp4',
  flood: 'https://pak-population-data.s3.amazonaws.com/videos/flood/flood.mp4',
  cyclone: 'https://pak-population-data.s3.amazonaws.com/videos/cyclone/cyclone.mp4',
  smog: 'https://pak-population-data.s3.amazonaws.com/videos/smog/smog.mp4',
  urbanfire: 'https://pak-population-data.s3.amazonaws.com/videos/urban-fire/video.mp4',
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
  return hazard ? mediaMap[hazard] : mediaMap.earthquake
}

/** Infra Models layout / generic intro video. */
export function getS3FallbackUrlForInfraLayout(): string {
  return mediaMap.earthquake
}
