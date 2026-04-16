import { getS3FallbackUrlForInfraLayout, getS3FallbackUrlForLearnVideoId } from '../media/s3VideoMap'
import type { SectionMediaItem } from '../services/sectionContent'
import { finalizeRemoteMediaUrl, resolveSectionMediaUrl } from './sectionMediaUrl'

export type LearnVideoLike = {
  id: string
  fileName: string
}

/**
 * Build filename variants (same rules as App.tsx) for admin/API path matching only.
 */
export const buildLearnVideoFileNameVariants = (fileName: string): string[] => {
  const extensionMatch = /\.([a-z0-9]+)$/i.exec(fileName)
  const extension = extensionMatch ? `.${extensionMatch[1].toLowerCase()}` : ''
  const stem = extension ? fileName.slice(0, -extension.length) : fileName
  const slugStem = stem
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()

  const slugFileName = slugStem ? `${slugStem}${extension || '.mp4'}` : fileName
  return [...new Set([fileName, slugFileName])]
}

/**
 * Priority: admin API URLs → S3 (MP4 H.264). No bundled/local video paths.
 */
export function buildLearnVideoPlaybackCandidates(
  video: LearnVideoLike | null,
  _normalizedBasePath: string,
  apiVideos: SectionMediaItem[] | undefined,
  playbackTimestamp: number,
  contentUpdatedAt?: string,
): string[] {
  if (!video) return []

  const apiForId = (apiVideos ?? []).filter((item) => item.id === video.id && item.url)
  const apiUrls = apiForId
    .map((item) => resolveSectionMediaUrl(item.url))
    .filter((u): u is string => Boolean(u))

  const s3 = getS3FallbackUrlForLearnVideoId(video.id)
  const raw = [...apiUrls, s3].filter((u): u is string => typeof u === 'string' && u.length > 0)
  return [...new Set(raw.map((u) => finalizeRemoteMediaUrl(u, playbackTimestamp, contentUpdatedAt)))]
}

export function buildInfraLayoutPlaybackCandidates(
  _normalizedBasePath: string,
  apiLayoutUrl: string | undefined,
  playbackTimestamp: number,
  contentUpdatedAt?: string,
): string[] {
  const apiFirst = apiLayoutUrl ? [resolveSectionMediaUrl(apiLayoutUrl)].filter(Boolean) : []
  const s3 = getS3FallbackUrlForInfraLayout()
  const raw = [...apiFirst, s3].filter((u): u is string => typeof u === 'string' && u.length > 0)
  return [...new Set(raw.map((u) => finalizeRemoteMediaUrl(u, playbackTimestamp, contentUpdatedAt)))]
}
