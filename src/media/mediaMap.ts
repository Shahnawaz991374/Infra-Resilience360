import { buildApiUrl } from '../services/apiBase'
import { getS3FolderName } from '../utils/mediaPath'

const buildS3ApiPath = (segments: string[]): string =>
  `/api/media/s3/${segments.map((s) => encodeURIComponent(s)).join('/')}`

/**
 * Disaster Dashboard clips on S3: `For disaster dashboard/{Folder}/Video.mp4` and `.../Audio.m4a`
 */
export const disasterMedia = (type: string) => {
  const folder = getS3FolderName(type)

  return {
    video: buildApiUrl(buildS3ApiPath(['For disaster dashboard', folder, 'Video.mp4'])),
    audio: buildApiUrl(buildS3ApiPath(['For disaster dashboard', folder, 'Audio.m4a'])),
  }
}

/** Learn section training clips: `learn/{filename}` on S3 */
export const learnVideos = {
  floodProtection: buildApiUrl(buildS3ApiPath(['learn', 'flood-protection.mp4'])),
  monsoon: buildApiUrl(buildS3ApiPath(['learn', 'monsoon-damages.mp4'])),
  global: buildApiUrl(buildS3ApiPath(['learn', 'global-best.mp4'])),
  audit: buildApiUrl(buildS3ApiPath(['learn', 'infra-audit.mp4'])),
  recovery: buildApiUrl(buildS3ApiPath(['learn', 'flood-recovery.mp4'])),
  damages: buildApiUrl(buildS3ApiPath(['learn', 'infra-damages.mp4'])),
  innovative: buildApiUrl(buildS3ApiPath(['learn', 'innovative-tech.mp4'])),
  innovativeAudio: buildApiUrl(buildS3ApiPath(['learn', 'innovative-tech-audio.mp4'])),
  modular: buildApiUrl(buildS3ApiPath(['learn', 'modular-bridge.mp4'])),
  resilient: buildApiUrl(buildS3ApiPath(['learn', 'resilient-structures.mp4'])),
  stormwater: buildApiUrl(buildS3ApiPath(['learn', 'stormwater.mp4'])),
  arc: buildApiUrl(buildS3ApiPath(['learn', 'arc.mp4'])),
  field: buildApiUrl(buildS3ApiPath(['learn', 'field-training.mp4'])),
} as const

export type LearnVideoKey = keyof typeof learnVideos

/** Maps Learn & Train card ids to `learnVideos` keys (S3 filenames). */
export const learnVideoIdToLearnKey: Record<string, LearnVideoKey> = {
  'flood-barriers': 'floodProtection',
  'monsoon-damages': 'monsoon',
  'global-best-practice': 'global',
  'building-resilience-audit': 'audit',
  'floodplain-recovery': 'recovery',
  'infra-damages': 'damages',
  'innovative-tech': 'innovative',
  'innovative-tech-sound': 'innovativeAudio',
  'modular-bridge': 'modular',
  'resilient-structures': 'resilient',
  'stormwater-management': 'stormwater',
  'arc-overview': 'arc',
  'video-3': 'field',
}

export function getS3FallbackUrlForLearnVideoId(videoId: string): string {
  const key = learnVideoIdToLearnKey[videoId]
  return key ? learnVideos[key] : learnVideos.floodProtection
}

/** Infra Models layout overview — same bucket layout as learn clips. */
export function getS3FallbackUrlForInfraLayout(): string {
  return learnVideos.audit
}

/** Hazard buckets for dashboards / legacy callers (video only). */
export const hazardVideoUrls = {
  earthquake: disasterMedia('earthquake').video,
  flood: disasterMedia('flood').video,
  cyclone: disasterMedia('cyclone').video,
  smog: disasterMedia('smog').video,
  urbanfire: disasterMedia('urban-fire').video,
} as const
