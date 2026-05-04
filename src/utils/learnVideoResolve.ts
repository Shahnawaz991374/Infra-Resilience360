import type { SectionMediaItem } from '../services/sectionContent'
import { describeInvalidVideoSource, isValidS3VideoSource } from './videoSourceValidation'
import type { LearnVideoLike } from './learnVideoCandidates'

export type LearnPlaybackResolution = {
  urls: string[]
  matchedItems: SectionMediaItem[]
  failureReason: string | null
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

/** @deprecated No filename fallbacks — Learn playback uses `video.url` from Mongo only. */
export type ResolveLearnVideoPlaybackOptions = {
  cmsPriority?: boolean
  isCmsFullyMapped?: boolean
}

/**
 * Learn playback uses the catalog card's Mongo/CMS `url` only (no slug matching or generated filenames).
 */
export function resolveLearnVideoPlayback(
  video: LearnVideoLike | null,
  _apiVideos?: SectionMediaItem[],
  _playbackTimestamp?: number,
  _contentUpdatedAt?: string,
  _options?: ResolveLearnVideoPlaybackOptions,
): LearnPlaybackResolution {
  if (!video) {
    return {
      urls: [],
      matchedItems: [],
      failureReason: 'No catalog video selected.',
    }
  }

  const raw = String(video.url ?? '').trim()
  if (!raw) {
    return {
      urls: [],
      matchedItems: [],
      failureReason: 'No video URL on catalog card (expected Mongo `url`).',
    }
  }

  const { kept, dropped } = filterUrlsWithReason([raw])
  if (kept.length === 0) {
    return {
      urls: [],
      matchedItems: [],
      failureReason: 'Video URL from catalog failed validation.',
      detail: dropped.length > 0 ? JSON.stringify(dropped.slice(0, 3)) : undefined,
    }
  }

  const urls = [...new Set(kept)]
  if (import.meta.env.DEV) {
    console.info('[learn-video] resolve (Mongo url only)', {
      cardId: video.id,
      url: urls[0]?.slice(0, 200),
    })
  }
  console.log('Resolved video URL:', urls[0])

  return {
    urls,
    matchedItems: [],
    failureReason: null,
  }
}
