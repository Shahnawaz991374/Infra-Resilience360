/**
 * Centralized S3 fallback URLs for hazard-themed training media.
 * Used only when primary (app/static/API) sources fail or are empty.
 */
export const s3VideoMap = {
  earthquake: 'https://pak-population-data.s3.amazonaws.com/videos/earthquake/earthquake.mp4',
  flood: 'https://pak-population-data.s3.amazonaws.com/videos/flood/flood.mp4',
  cyclone: 'https://pak-population-data.s3.amazonaws.com/videos/cyclone/cyclone.mp4',
  smog: 'https://pak-population-data.s3.amazonaws.com/videos/smog/smog.mp4',
  urbanfire: 'https://pak-population-data.s3.amazonaws.com/videos/urban-fire/video.mp4',
} as const

export type S3VideoHazardKey = keyof typeof s3VideoMap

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
  return hazard ? s3VideoMap[hazard] : s3VideoMap.earthquake
}

/** Infra Models layout / generic intro video: use earthquake bucket when static fails. */
export function getS3FallbackUrlForInfraLayout(): string {
  return s3VideoMap.earthquake
}
