import type { SectionMediaItem } from '../services/sectionContent'
import { finalizeRemoteMediaUrl, resolveSectionMediaUrl } from './sectionMediaUrl'

export type LearnVideoLike = {
  id: string
  fileName: string
}

/** Alphanumeric-only key for loose folder / filename matching (Mongo uses ObjectIds, not card ids). */
function compactKey(s: string): string {
  return String(s ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
}

function isVideoLikeItem(item: SectionMediaItem): boolean {
  const t = String(item.type ?? item.kind ?? '').toLowerCase()
  if (t === 'video') return true
  const u = String(item.url ?? '').split(/[?#]/)[0]
  return /\.(mp4|webm|mov|m4v)$/i.test(u)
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
 * True when a Mongo `SectionMediaItem` row belongs to this catalog card (Mongo id is not the card id).
 */
export function learnVideoMatchesApiItem(video: LearnVideoLike, item: SectionMediaItem): boolean {
  if (!item.url || !isVideoLikeItem(item)) return false

  const idKey = compactKey(video.id)
  const folder = String(item.folder ?? '').toLowerCase()
  const key = String(item.s3Key ?? '').toLowerCase()
  const urlPath = String(item.url ?? '')
    .split(/[?#]/)[0]
    .toLowerCase()

  const vid = video.id.toLowerCase()
  if (idKey && compactKey(folder) === idKey) {
    return true
  }
  if (vid && (key.includes(`/${vid}/`) || key.includes(`/${vid}.`) || urlPath.includes(`/${vid}/`) || urlPath.includes(`/${vid}.`))) {
    return true
  }

  const vf = String(video.fileName || '').toLowerCase()
  const variants = buildLearnVideoFileNameVariants(video.fileName).map((v) => v.toLowerCase())
  const name = String(item.fileName ?? item.title ?? '').toLowerCase()
  const nameKey = compactKey(item.fileName ?? item.title ?? '')
  const vfKey = compactKey(video.fileName.replace(/\.[a-z0-9]+$/i, ''))

  if (variants.some((v) => name.includes(v) || urlPath.includes(v) || key.includes(v.replace(/\s/g, '-')))) {
    return true
  }
  if (vfKey.length >= 6 && (nameKey.includes(vfKey) || vfKey.includes(nameKey))) {
    return true
  }
  if (vf && name.includes(vf)) {
    return true
  }

  return false
}

/**
 * Priority: Mongo `url` for the learn section (GET /api/media?section=learn → `videos` list).
 */
export function buildLearnVideoPlaybackCandidates(
  video: LearnVideoLike | null,
  _normalizedBasePath: string,
  apiVideos: SectionMediaItem[] | undefined,
  playbackTimestamp: number,
  contentUpdatedAt?: string,
): string[] {
  if (!video) return []

  const apiMatches = (apiVideos ?? []).filter((item) => learnVideoMatchesApiItem(video, item))
  const apiUrls = apiMatches
    .map((item) => resolveSectionMediaUrl(String(item.url ?? '').trim()))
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
