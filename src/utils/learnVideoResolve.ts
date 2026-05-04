import type { SectionMediaItem } from '../services/sectionContent'
import { finalizeRemoteMediaUrl, resolveSectionMediaUrl } from './sectionMediaUrl'
import { describeInvalidVideoSource, isValidS3VideoSource } from './videoSourceValidation'
import type { LearnVideoLike } from './learnVideoCandidates'
import { findLearnVideoMatches, learnMatchSlugKey, matchLearnVideoToItem } from './learnVideoCandidates'

function pickLearnVideosByMatchedId(videoId: string, apiVideos: SectionMediaItem[]): SectionMediaItem[] {
  const id = String(videoId || '').trim()
  if (!id) return []
  const rows = (apiVideos ?? []).filter((item) => {
    const matched = String(item.matchedId || '').trim() === id
    const isVid = item.type === 'video' || String(item.kind) === 'video'
    return matched && isVid && String(item.url || '').trim()
  })
  return rows.sort((a, b) => {
    const ta = Date.parse(String(a.updatedAt || '')) || 0
    const tb = Date.parse(String(b.updatedAt || '')) || 0
    return tb - ta
  })
}

export type LearnPlaybackResolution = {
  urls: string[]
  matchedItems: SectionMediaItem[]
  /** Human-readable reason when urls is empty */
  failureReason: string | null
  /** Dev-only detail */
  detail?: string
}

function filterUrlsWithReason(
  rawUrls: string[],
): { kept: string[]; dropped: { url: string; reason: string }[] } {
  const kept: string[] = []
  const dropped: { url: string; reason: string }[] = []
  for (const u of rawUrls) {
    const trimmed = String(u ?? '').trim()
    if (!trimmed) {
      dropped.push({ url: u, reason: 'empty after trim' })
      continue
    }
    if (!isValidS3VideoSource(trimmed)) {
      dropped.push({ url: trimmed.slice(0, 200), reason: describeInvalidVideoSource(trimmed) })
      continue
    }
    kept.push(trimmed)
  }
  return { kept, dropped }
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

function isVideoLikeLearnRow(item: SectionMediaItem): boolean {
  const t = String(item.type ?? item.kind ?? '').toLowerCase()
  if (t === 'video') return true
  const u = String(item.url ?? '').split(/[?#]/)[0]
  return /\.(mp4|webm|mov|m4v)$/i.test(u)
}

/** Relative proxy path (caller should pass through `resolveSectionMediaUrl` + `finalizeRemoteMediaUrl` for native / cache-bust). */
function buildFallbackLearnPlaybackUrl(video: LearnVideoLike): string {
  const fromFile = learnMatchSlugKey(basenameFromPathOrUrl(video.fileName))
  const stem = fromFile || learnMatchSlugKey(video.id)
  const file = stem ? `${stem}.mp4` : 'video.mp4'
  return `/api/media/s3/learn-and-train/${file}`
}

/** Absolute (when configured) learn fallback — always safe for `<video src>` so the browser issues a request. */
export function buildGuaranteedLearnFallbackUrl(
  video: LearnVideoLike,
  playbackTimestamp: number,
  contentUpdatedAt?: string,
): string {
  const rel = buildFallbackLearnPlaybackUrl(video)
  return finalizeRemoteMediaUrl(resolveSectionMediaUrl(rel), playbackTimestamp, contentUpdatedAt)
}

function cardSlugSet(video: LearnVideoLike): string[] {
  const out = new Set<string>()
  const add = (s: string) => {
    const k = learnMatchSlugKey(s)
    if (k.length >= 2) out.add(k)
  }
  add(video.id)
  add(String(video.title ?? ''))
  add(basenameFromPathOrUrl(video.fileName))
  add(video.fileName)
  return [...out]
}

function slugOverlap(a: string, b: string): boolean {
  if (!a || !b) return false
  if (a === b) return true
  const [short, long] = a.length <= b.length ? [a, b] : [b, a]
  return short.length >= 8 && long.includes(short)
}

type Scored = { item: SectionMediaItem; score: number; reason: string }

function scoreLearnVideoItem(video: LearnVideoLike, item: SectionMediaItem): Scored | null {
  if (!String(item.url ?? '').trim() || !isVideoLikeLearnRow(item)) return null

  const cardSlugs = cardSlugSet(video)
  const idSlug = learnMatchSlugKey(video.id)

  const matchedId = String(item.matchedId || '').trim()
  if (matchedId && matchedId === video.id) {
    return { item, score: 1000, reason: 'matchedId' }
  }

  const extSlug = learnMatchSlugKey(String(item.externalKey || ''))
  if (extSlug) {
    if (extSlug === idSlug) return { item, score: 920, reason: 'externalKey===cardId' }
    if (cardSlugs.includes(extSlug)) return { item, score: 900, reason: 'externalKey===cardSlug' }
  }

  const titleSlug = learnMatchSlugKey(String(item.title || ''))
  if (titleSlug) {
    const titleCard = learnMatchSlugKey(String(video.title || ''))
    if (titleCard && titleSlug === titleCard) return { item, score: 880, reason: 'mongoTitle===cardTitle' }
    if (cardSlugs.includes(titleSlug)) return { item, score: 860, reason: 'mongoTitle===cardSlug' }
  }

  const fileSlug = learnMatchSlugKey(String(item.fileName || ''))
  if (fileSlug && cardSlugs.includes(fileSlug)) {
    return { item, score: 840, reason: 'mongoFileName===cardSlug' }
  }

  const urlBaseSlug = learnMatchSlugKey(basenameFromPathOrUrl(String(item.url || '')))
  if (urlBaseSlug) {
    for (const c of cardSlugs) {
      if (c && (urlBaseSlug === c || slugOverlap(c, urlBaseSlug))) {
        return { item, score: 780, reason: 'urlBasename~~cardSlug' }
      }
    }
  }

  const s3BaseSlug = learnMatchSlugKey(basenameFromPathOrUrl(String(item.s3Key || '')))
  if (s3BaseSlug) {
    for (const c of cardSlugs) {
      if (c && (s3BaseSlug === c || slugOverlap(c, s3BaseSlug))) {
        return { item, score: 760, reason: 's3KeyBasename~~cardSlug' }
      }
    }
    const s3PathSlug = learnMatchSlugKey(String(item.s3Key || '').replace(/\//g, '-'))
    for (const c of cardSlugs) {
      if (c.length >= 6 && s3PathSlug.includes(c)) {
        return { item, score: 620, reason: 's3KeyPathContainsCardSlug' }
      }
    }
  }

  const legacyTier = matchLearnVideoToItem(video, item)
  if (legacyTier) {
    const add = legacyTier === 'exact-filename' ? 150 : legacyTier === 'variant-filename' ? 100 : 50
    return { item, score: 300 + add, reason: `legacy:${legacyTier}` }
  }

  return null
}

function rankLearnMatches(video: LearnVideoLike, apiVideos: SectionMediaItem[]): Scored[] {
  const byKey = new Map<string, Scored>()
  for (const item of apiVideos ?? []) {
    const scored = scoreLearnVideoItem(video, item)
    if (!scored) continue
    const k = `${String(item.s3Key || '').trim()}|${String(item.url || '').trim()}`
    const prev = byKey.get(k)
    if (!prev || scored.score > prev.score) byKey.set(k, scored)
  }
  return [...byKey.values()].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score
    const ta = Date.parse(String(a.item.updatedAt || '')) || 0
    const tb = Date.parse(String(b.item.updatedAt || '')) || 0
    return tb - ta
  })
}

function logLearnCatalogAndPick(
  video: LearnVideoLike,
  learnRows: SectionMediaItem[],
  ranked: Scored[],
  picked: SectionMediaItem[],
  urls: string[],
  extra?: string,
): void {
  const payload = {
    cardId: video.id,
    cardTitle: video.title,
    cardFile: video.fileName,
    mongoVideoCount: learnRows.length,
    mongoVideos: learnRows.map((r) => ({
      section: r.section,
      url: String(r.url || '').slice(0, 120),
      title: r.title,
      fileName: r.fileName,
      matchedId: r.matchedId,
      externalKey: r.externalKey,
      s3Key: r.s3Key?.slice(0, 100),
    })),
    rankedTop: ranked.slice(0, 5).map((r) => ({ score: r.score, reason: r.reason, url: r.item.url?.slice(0, 100) })),
    selectedMatch: ranked[0] ? { score: ranked[0].score, reason: ranked[0].reason, url: ranked[0].item.url } : null,
    /** Items that survived URL validation / ordering for this resolve (same as resolver `matchedItems` when success). */
    pickedPreview:
      picked.length > 0 ?
        picked.slice(0, 5).map((p) => ({
          url: String(p.url || '').slice(0, 100),
          matchedId: p.matchedId,
          fileName: p.fileName,
        }))
      : [],
    finalUrls: urls.slice(0, 4),
    note: extra,
  }
  console.info('[learn-video] resolve', payload)
  if (urls.length === 0) {
    console.warn('[learn-video] no playable URL after matching', payload)
  }
}

/**
 * Resolve playback URLs for a Learn catalog card from Mongo-backed section videos.
 * `apiVideos` comes from `sectionContentBySection.learn`, which merges Mongo `section` `learn` and `learn-and-train`.
 */
export type ResolveLearnVideoPlaybackOptions = {
  /** When true and video.cmsDirectUrl is set+valid, use only that URL (no Mongo filename/folder matching). */
  cmsPriority?: boolean
  /** When true, still use matchedId first if present; otherwise identical to default. */
  isCmsFullyMapped?: boolean
}

export function resolveLearnVideoPlayback(
  video: LearnVideoLike | null,
  apiVideos: SectionMediaItem[] | undefined,
  playbackTimestamp: number,
  contentUpdatedAt?: string,
  _options?: ResolveLearnVideoPlaybackOptions,
): LearnPlaybackResolution {
  if (!video) {
    return {
      urls: [],
      matchedItems: [],
      failureReason: 'No catalog video selected.',
    }
  }

  const useDirect =
    Boolean(_options?.cmsPriority) &&
    typeof video.cmsDirectUrl === 'string' &&
    String(video.cmsDirectUrl).trim().length > 0

  if (useDirect) {
    const rawUrl = resolveSectionMediaUrl(String(video.cmsDirectUrl).trim())
    const finalized = finalizeRemoteMediaUrl(rawUrl, playbackTimestamp, contentUpdatedAt)
    const { kept, dropped } = filterUrlsWithReason([finalized])
    if (kept.length > 0) {
      const urls = [...new Set(kept)]
      console.log('Resolved video URL:', urls[0])
      return {
        urls,
        matchedItems: [],
        failureReason: null,
      }
    }
    const fb = buildGuaranteedLearnFallbackUrl(video, playbackTimestamp, contentUpdatedAt)
    console.log('Resolved video URL (cms direct invalid, using fallback):', fb)
    return {
      urls: [fb],
      matchedItems: [],
      failureReason: null,
      detail: dropped.length > 0 ? JSON.stringify(dropped.slice(0, 3)) : undefined,
    }
  }

  const learnRows = (apiVideos ?? []).filter((i) => String(i.url || '').trim() && isVideoLikeLearnRow(i))
  const ranked = rankLearnMatches(video, apiVideos ?? [])

  let ordered: SectionMediaItem[] = pickLearnVideosByMatchedId(video.id, apiVideos ?? [])
  if (ordered.length === 0 && ranked.length > 0) {
    ordered = ranked.map((r) => r.item)
  }
  if (ordered.length === 0) {
    ordered = findLearnVideoMatches(video, apiVideos ?? [])
  }

  const finalizeOne = (u: string) =>
    finalizeRemoteMediaUrl(resolveSectionMediaUrl(String(u).trim()), playbackTimestamp, contentUpdatedAt)

  const rawUrls = ordered.map((item) => resolveSectionMediaUrl(String(item.url ?? '').trim())).filter((u): u is string => Boolean(u))
  const uniqueRaw = [...new Set(rawUrls)]
  const finalized = uniqueRaw.map((u) => finalizeOne(u))
  let { kept, dropped } = filterUrlsWithReason(finalized)

  if (kept.length === 0) {
    const fb = buildFallbackLearnPlaybackUrl(video)
    const fbTry = filterUrlsWithReason([finalizeOne(fb)])
    if (fbTry.kept.length > 0) {
      logLearnCatalogAndPick(video, learnRows, ranked, [], fbTry.kept, 'usedFilenameFallback')
      console.log('Resolved video URL:', fbTry.kept[0])
      return {
        urls: fbTry.kept,
        matchedItems: [],
        failureReason: null,
      }
    }
  }

  if (import.meta.env.DEV && dropped.length > 0) {
    console.warn('[learn-video] dropped invalid candidate URL(s)', { matchedId: video.id, dropped })
  }

  if (kept.length === 0) {
    const fb = buildGuaranteedLearnFallbackUrl(video, playbackTimestamp, contentUpdatedAt)
    logLearnCatalogAndPick(
      video,
      learnRows,
      ranked,
      ordered,
      [fb],
      learnRows.length === 0 ? 'forcedFallbackNoLearnRows' : 'forcedFallbackNoValidMatch',
    )
    console.log('Resolved video URL (forced fallback):', fb)
    return {
      urls: [fb],
      matchedItems: [],
      failureReason: null,
    }
  }

  const keptSet = new Set(kept)
  const matchedItems = ordered.filter((it) => keptSet.has(finalizeOne(String(it.url ?? '').trim())))

  logLearnCatalogAndPick(video, learnRows, ranked, matchedItems, kept)
  const outUrls = [...new Set(kept)]
  console.log('Resolved video URL:', outUrls[0])

  return {
    urls: outUrls,
    matchedItems: matchedItems.length > 0 ? matchedItems : ordered,
    failureReason: null,
  }
}
