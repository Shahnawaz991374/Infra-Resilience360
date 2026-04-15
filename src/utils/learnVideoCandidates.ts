import { buildApiUrl } from '../services/apiBase'
import { getS3FallbackUrlForInfraLayout, getS3FallbackUrlForLearnVideoId } from '../media/s3VideoMap'
import type { SectionMediaItem } from '../services/sectionContent'

export type LearnVideoLike = {
  id: string
  fileName: string
}

/**
 * Build filename variants (same rules as App.tsx) for static IAPD paths.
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

function resolveMediaUrl(maybeRelative: string): string {
  const u = String(maybeRelative ?? '').trim()
  if (!u) return ''
  if (/^https?:\/\//i.test(u)) return u
  const path = u.startsWith('/') ? u : `/${u}`
  try {
    return buildApiUrl(path)
  } catch {
    return path
  }
}

/** Bust caches for admin-served media so APK/WebView pick up uploads immediately. */
function withAdminMediaCacheBuster(url: string, contentUpdatedAt?: string): string {
  if (!contentUpdatedAt) return url
  if (!url.includes('/api/content/media')) return url
  const sep = url.includes('?') ? '&' : '?'
  return `${url}${sep}cv=${encodeURIComponent(contentUpdatedAt)}`
}

/**
 * Priority: admin API URLs for this video id → existing static candidates → S3 fallback (last).
 */
export function buildLearnVideoPlaybackCandidates(
  video: LearnVideoLike | null,
  normalizedBasePath: string,
  apiVideos: SectionMediaItem[] | undefined,
  contentUpdatedAt?: string,
): string[] {
  if (!video) return []

  const apiForId = (apiVideos ?? []).filter((item) => item.id === video.id && item.url)
  const apiUrls = apiForId
    .map((item) => withAdminMediaCacheBuster(resolveMediaUrl(item.url), contentUpdatedAt))
    .filter((u): u is string => Boolean(u))

  const relativePaths = buildLearnVideoFileNameVariants(video.fileName).map(
    (candidateFileName) => `videos/iapd-web/${encodeURIComponent(candidateFileName)}`,
  )

  const cacheBypassQuery = '?play=1'
  const staticCandidates = relativePaths.flatMap((relativePath) => [
    `${normalizedBasePath}${relativePath}${cacheBypassQuery}`,
    `/${relativePath}${cacheBypassQuery}`,
    `${relativePath}${cacheBypassQuery}`,
    `${normalizedBasePath}${relativePath}`,
    `/${relativePath}`,
    relativePath,
  ])

  const uniqueStatic = [...new Set(staticCandidates)].filter((u): u is string => typeof u === 'string' && u.length > 0)
  const s3 = getS3FallbackUrlForLearnVideoId(video.id)

  return [...new Set([...apiUrls, ...uniqueStatic, s3].filter((u): u is string => typeof u === 'string' && u.length > 0))]
}

export function buildInfraLayoutPlaybackCandidates(
  normalizedBasePath: string,
  apiLayoutUrl: string | undefined,
  contentUpdatedAt?: string,
): string[] {
  const apiFirst = apiLayoutUrl
    ? [withAdminMediaCacheBuster(resolveMediaUrl(apiLayoutUrl), contentUpdatedAt)].filter(Boolean)
    : []
  const relativePaths = ['videos/layout.mp4', 'videos/iapd-web/video-3.mp4']
  const cacheBypassQuery = '?play=1'
  const staticCandidates = relativePaths.flatMap((relativePath) => [
    `${normalizedBasePath}${relativePath}${cacheBypassQuery}`,
    `/${relativePath}${cacheBypassQuery}`,
    `${relativePath}${cacheBypassQuery}`,
    `${normalizedBasePath}${relativePath}`,
    `/${relativePath}`,
    relativePath,
  ])
  const s3 = getS3FallbackUrlForInfraLayout()
  return [
    ...new Set(
      [...apiFirst, ...staticCandidates, s3].filter((u): u is string => typeof u === 'string' && u.length > 0),
    ),
  ]
}
