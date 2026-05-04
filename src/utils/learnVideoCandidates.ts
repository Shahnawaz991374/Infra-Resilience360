import { finalizeRemoteMediaUrl, resolveSectionMediaUrl } from './sectionMediaUrl'

/** Official NDMA–IAPD overview MP4 in S3 (`pak-population-data` / resilient-infra-models). Proxied for Range playback. */
export const INFRA_OFFICIAL_OVERVIEW_MEDIA_PATH = '/api/media/s3/resilient-infra-models/fullvideo.mp4'

/** Catalog card shape; `url` is the canonical playback URL from Mongo when CMS mapping is present. */
export type LearnVideoLike = {
  id: string
  fileName: string
  title?: string
  url?: string
}

export function buildInfraLayoutPlaybackCandidates(
  _normalizedBasePath: string,
  apiLayoutUrl: string | undefined,
  playbackTimestamp: number,
  contentUpdatedAt?: string,
): string[] {
  const official = finalizeRemoteMediaUrl(
    resolveSectionMediaUrl(INFRA_OFFICIAL_OVERVIEW_MEDIA_PATH),
    playbackTimestamp,
    contentUpdatedAt,
  )
  const apiFirst = apiLayoutUrl ? [resolveSectionMediaUrl(apiLayoutUrl)].filter(Boolean) : []
  const raw = apiFirst.filter((u): u is string => typeof u === 'string' && u.length > 0)
  const fromLibrary = raw.map((u) => finalizeRemoteMediaUrl(u, playbackTimestamp, contentUpdatedAt))
  /** Prefer the dedicated overview file; keep library URL(s) as fallbacks if S3 key is missing or fails. */
  return [...new Set([official, ...fromLibrary])]
}
