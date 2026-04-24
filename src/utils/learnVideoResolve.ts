import type { SectionMediaItem } from '../services/sectionContent'
import { finalizeRemoteMediaUrl, resolveSectionMediaUrl } from './sectionMediaUrl'
import { describeInvalidVideoSource, isValidS3VideoSource } from './videoSourceValidation'
import type { LearnVideoLike } from './learnVideoCandidates'
import { findLearnVideoMatches } from './learnVideoCandidates'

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

/**
 * Resolve playback URLs for a Learn catalog card from Mongo-backed section videos.
 * Single source of truth: `apiVideos` from GET /api/media → section learn filter.
 */
export type ResolveLearnVideoPlaybackOptions = {
  /** When true and video.cmsDirectUrl is set+valid, use only that URL (no Mongo filename/folder matching). */
  cmsPriority?: boolean
  /** When true, disable all heuristic fallback paths and require matchedId rows only. */
  isCmsFullyMapped?: boolean
}

export function resolveLearnVideoPlayback(
  video: LearnVideoLike | null,
  apiVideos: SectionMediaItem[] | undefined,
  playbackTimestamp: number,
  contentUpdatedAt?: string,
  options?: ResolveLearnVideoPlaybackOptions,
): LearnPlaybackResolution {
  if (!video) {
    return {
      urls: [],
      matchedItems: [],
      failureReason: 'No catalog video selected.',
    }
  }

  const useDirect =
    Boolean(options?.cmsPriority) &&
    typeof video.cmsDirectUrl === 'string' &&
    String(video.cmsDirectUrl).trim().length > 0

  if (useDirect) {
    const rawUrl = resolveSectionMediaUrl(String(video.cmsDirectUrl).trim())
    const finalized = finalizeRemoteMediaUrl(rawUrl, playbackTimestamp, contentUpdatedAt)
    const { kept, dropped } = filterUrlsWithReason([finalized])
    if (kept.length > 0) {
      return {
        urls: [...new Set(kept)],
        matchedItems: [],
        failureReason: null,
      }
    }
    return {
      urls: [],
      matchedItems: [],
      failureReason:
        dropped.length > 0 ?
          `CMS video URL failed validation: ${dropped.map((d) => d.reason).join('; ')}`
        : 'CMS direct video URL was empty.',
      detail: JSON.stringify(dropped.slice(0, 3)),
    }
  }

  let matches = pickLearnVideosByMatchedId(video.id, apiVideos ?? [])
  const learnRows = (apiVideos ?? []).filter((i) => String(i.url || '').trim() && (i.type === 'video' || String(i.kind) === 'video'))
  const anyLearnHasMatchedId = learnRows.some((i) => String(i.matchedId || '').trim().length > 0)
  if (matches.length === 0 && !options?.isCmsFullyMapped && !anyLearnHasMatchedId && learnRows.length > 0) {
    matches = findLearnVideoMatches(video, apiVideos ?? [])
  }
  if (matches.length === 0) {
    const n = learnRows
    return {
      urls: [],
      matchedItems: [],
      failureReason:
        n.length === 0 ?
          'No learn-section video rows with URLs in Mongo for this app build.'
        : anyLearnHasMatchedId ?
          `No active Learn video in Mongo with matchedId="${video.id}". Use admin upload with matchedId or run server AI S3 map.`
        : `No Mongo row matched catalog fileName="${video.fileName}" and card id="${video.id}". Upload with matchedId or run AI S3 map.`,
      detail: `learn videos in manifest: ${n.length}`,
    }
  }

  const rawUrls = matches
    .map((item) => resolveSectionMediaUrl(String(item.url ?? '').trim()))
    .filter((u): u is string => Boolean(u))

  const uniqueRaw = [...new Set(rawUrls)]
  const finalized = uniqueRaw.map((u) => finalizeRemoteMediaUrl(u, playbackTimestamp, contentUpdatedAt))
  const { kept, dropped } = filterUrlsWithReason(finalized)

  if (import.meta.env.DEV && dropped.length > 0) {
    console.warn('[learn-video] dropped invalid candidate URL(s)', { matchedId: video.id, dropped })
  }

  if (kept.length === 0) {
    return {
      urls: [],
      matchedItems: matches,
      failureReason:
        dropped.length > 0 ?
          `Resolved match(es) but all URLs failed validation: ${dropped.map((d) => d.reason).join('; ')}`
        : 'Matched Mongo row(s) but URL field was empty.',
      detail: JSON.stringify(dropped.slice(0, 3)),
    }
  }

  return {
    urls: [...new Set(kept)],
    matchedItems: matches,
    failureReason: null,
  }
}
