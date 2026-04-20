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

  const idToken = String(video.id || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
  const folderTokens = new Set<string>()
  if (idToken.includes('flood')) folderTokens.add('flood')
  if (idToken.includes('earthquake') || idToken.includes('eq')) folderTokens.add('earthquake')
  const apiForMatch = (apiVideos ?? []).filter((item) => {
    if (!item.url) return false
    if (item.id === video.id) return true
    const folder = String(item.folder ?? '').toLowerCase()
    if (folderTokens.size > 0 && [...folderTokens].some((token) => folder.includes(token))) return true
    const key = String(item.s3Key ?? '').toLowerCase()
    if (folderTokens.size > 0 && [...folderTokens].some((token) => key.includes(`/${token}/`) || key.includes(token))) return true
    const name = String(item.fileName || item.title || '').toLowerCase()
    if (name && idToken && name.includes(idToken.replace(/-/g, ' '))) return true
    return false
  })
  const apiUrls = apiForMatch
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
