import { finalizeRemoteMediaUrl, resolveSectionMediaUrl } from './sectionMediaUrl'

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
  const apiFirst = apiLayoutUrl ? [resolveSectionMediaUrl(apiLayoutUrl)].filter(Boolean) : []
  const raw = apiFirst.filter((u): u is string => typeof u === 'string' && u.length > 0)
  return [...new Set(raw.map((u) => finalizeRemoteMediaUrl(u, playbackTimestamp, contentUpdatedAt)))]
}
