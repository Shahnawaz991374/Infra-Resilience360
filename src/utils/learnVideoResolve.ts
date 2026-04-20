import type { SectionMediaItem } from '../services/sectionContent'
import { finalizeRemoteMediaUrl, resolveSectionMediaUrl } from './sectionMediaUrl'
import { describeInvalidVideoSource, isValidS3VideoSource } from './videoSourceValidation'
import type { LearnVideoLike } from './learnVideoCandidates'
import { findLearnVideoMatches } from './learnVideoCandidates'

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
export function resolveLearnVideoPlayback(
  video: LearnVideoLike | null,
  apiVideos: SectionMediaItem[] | undefined,
  playbackTimestamp: number,
  contentUpdatedAt?: string,
): LearnPlaybackResolution {
  if (!video) {
    return {
      urls: [],
      matchedItems: [],
      failureReason: 'No catalog video selected.',
    }
  }

  const matches = findLearnVideoMatches(video, apiVideos ?? [])
  if (matches.length === 0) {
    const n = (apiVideos ?? []).filter((i) => String(i.url || '').trim() && (i.type === 'video' || String(i.kind) === 'video'))
    return {
      urls: [],
      matchedItems: [],
      failureReason:
        n.length === 0 ?
          'No learn-section video rows with URLs in Mongo for this app build.'
        : `No Mongo row matched catalog fileName="${video.fileName}" and card id="${video.id}". Upload with matching name or targetId=card id.`,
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
    console.warn('[learn-video] dropped invalid candidate URL(s)', { fileName: video.fileName, dropped })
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
