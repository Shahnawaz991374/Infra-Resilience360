import type { SectionMediaItem } from '../services/sectionContent'
import type { LearnVideoLike } from './learnVideoCandidates'

export type LearnPlaybackResolution = {
  urls: string[]
  matchedItems: SectionMediaItem[]
  failureReason: string | null
  detail?: string
}

/** @deprecated Options ignored — Learn uses Mongo `url` only. */
export type ResolveLearnVideoPlaybackOptions = {
  cmsPriority?: boolean
  isCmsFullyMapped?: boolean
}

/**
 * Learn playback: use the catalog card `url` from Mongo only (no path guessing or ranking).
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

  if (import.meta.env.DEV) {
    console.info('[learn-video] resolve (Mongo url only)', {
      cardId: video.id,
      url: raw.slice(0, 200),
    })
  }
  console.log('Resolved video URL:', raw)

  return {
    urls: [raw],
    matchedItems: [],
    failureReason: null,
  }
}
