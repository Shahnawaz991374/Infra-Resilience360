import type { SectionMediaItem } from '../services/sectionContent'
import { finalizeRemoteMediaUrl, resolveSectionMediaUrl } from './sectionMediaUrl'

export type LearnVideoLike = {
  id: string
  fileName: string
  /** Catalog title (English) — used to match Mongo `title` / slugified filenames when `matchedId` is missing. */
  title?: string
  /** When Learn CMS priority mode: play this URL directly (matchedId + url), no filename/folder heuristics. */
  cmsDirectUrl?: string
}

/** Slug for cross-matching card id/title/filename ↔ Mongo externalKey, title, fileName, s3Key, URL basename. */
export function learnMatchSlugKey(s: string): string {
  return String(s ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\.(mp4|webm|mov|m4v)$/i, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/** Normalize for case-insensitive filename comparison (spaces, unicode). */
export function normalizeLearnFileName(s: string): string {
  return String(s ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function basenameFromPathOrUrl(pathOrUrl: string): string {
  const clean = String(pathOrUrl ?? '').split(/[?#]/)[0]
  const last = clean.split('/').filter(Boolean).pop() || ''
  try {
    return decodeURIComponent(last)
  } catch {
    return last
  }
}

function isVideoLikeItem(item: SectionMediaItem): boolean {
  const t = String(item.type ?? item.kind ?? '').toLowerCase()
  if (t === 'video') return true
  const u = String(item.url ?? '').split(/[?#]/)[0]
  return /\.(mp4|webm|mov|m4v)$/i.test(u)
}

/**
 * Build filename variants for admin/API path matching (slugified uploads).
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

const folderMatchesCardId = (folder: string, cardId: string): boolean => {
  const f = normalizeLearnFileName(folder).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  const c = normalizeLearnFileName(cardId).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  return Boolean(f && c && f === c)
}

type MatchTier = 'exact-filename' | 'variant-filename' | 'card-folder'

function tierScore(t: MatchTier): number {
  if (t === 'exact-filename') return 3
  if (t === 'variant-filename') return 2
  if (t === 'card-folder') return 1
  return 0
}

/**
 * How a Mongo row maps to a Learn catalog card (strict; no random fuzzy contains).
 */
export function matchLearnVideoToItem(video: LearnVideoLike, item: SectionMediaItem): MatchTier | null {
  if (!item.url?.trim() || !isVideoLikeItem(item)) return null

  const catalogNorm = normalizeLearnFileName(video.fileName)
  const folder = String(item.folder ?? '').trim()

  if (folder && folderMatchesCardId(folder, video.id)) {
    return 'card-folder'
  }

  const nameCandidates = [
    String(item.fileName ?? '').trim(),
    String(item.title ?? '').trim(),
    basenameFromPathOrUrl(item.url),
    basenameFromPathOrUrl(String(item.s3Key ?? '')),
  ].filter(Boolean)

  for (const n of nameCandidates) {
    if (normalizeLearnFileName(n) === catalogNorm) {
      return 'exact-filename'
    }
  }

  const variants = buildLearnVideoFileNameVariants(video.fileName).map((v) => normalizeLearnFileName(v))
  for (const n of nameCandidates) {
    const nn = normalizeLearnFileName(n)
    if (variants.some((v) => v === nn)) {
      return 'variant-filename'
    }
  }

  return null
}

/**
 * All Mongo rows that map to this catalog card, best matches first.
 */
export function findLearnVideoMatches(video: LearnVideoLike, items: SectionMediaItem[]): SectionMediaItem[] {
  const scored: { item: SectionMediaItem; tier: MatchTier }[] = []
  for (const item of items) {
    const tier = matchLearnVideoToItem(video, item)
    if (tier) scored.push({ item, tier })
  }
  scored.sort((a, b) => tierScore(b.tier) - tierScore(a.tier))
  const seen = new Set<string>()
  const out: SectionMediaItem[] = []
  for (const { item } of scored) {
    const k = `${item.s3Key ?? ''}|${item.url ?? ''}`
    if (seen.has(k)) continue
    seen.add(k)
    out.push(item)
  }
  return out
}

/**
 * @deprecated use matchLearnVideoToItem — kept for any external imports
 */
export function learnVideoMatchesApiItem(video: LearnVideoLike, item: SectionMediaItem): boolean {
  return matchLearnVideoToItem(video, item) !== null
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

  const matches = findLearnVideoMatches(video, apiVideos ?? [])
  const raw = matches
    .map((item) => resolveSectionMediaUrl(String(item.url ?? '').trim()))
    .filter((u): u is string => Boolean(u))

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
