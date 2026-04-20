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
 * Priority: admin API URLs from MongoDB (GET /api/content/learn) only.
 */
export function buildLearnVideoPlaybackCandidates(
  video: LearnVideoLike | null,
  _normalizedBasePath: string,
  apiVideos: SectionMediaItem[] | undefined,
  playbackTimestamp: number,
  contentUpdatedAt?: string,
): string[] {
  if (!video) return []

  const token = String(video.id || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
  const folderTokens = new Set<string>()
  if (token.includes('flood')) folderTokens.add('flood')
  if (token.includes('earthquake') || token.includes('eq')) folderTokens.add('earthquake')

  const apiMatches = (apiVideos ?? []).filter((item) => {
    if (!item.url) return false
    if (item.id === video.id) return true
    const folder = String(item.folder ?? '').toLowerCase()
    const key = String(item.s3Key ?? '').toLowerCase()
    if ([...folderTokens].some((t) => folder.includes(t) || key.includes(`/${t}/`) || key.includes(t))) return true
    const name = String(item.fileName ?? item.title ?? '').toLowerCase()
    return name.includes(String(video.fileName || '').toLowerCase())
  })
  const apiUrls = apiMatches
    .map((item) => resolveSectionMediaUrl(item.url))
    .filter((u): u is string => Boolean(u))

  const raw = apiUrls.filter((u): u is string => typeof u === 'string' && u.length > 0)
  return [...new Set(raw.map((u) => finalizeRemoteMediaUrl(u, playbackTimestamp, contentUpdatedAt)))]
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
