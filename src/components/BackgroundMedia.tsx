import { useEffect, useRef, useState } from 'react'
import { fetchCMSPageSafe } from '../services/cmsService'
import { fetchSectionContent } from '../services/sectionContent'
import { CMS_UPDATED_EVENT } from '../constants/cmsEvents'
import { resolveSectionMediaUrl } from '../utils/sectionMediaUrl'
import { inferVideoMime } from '../utils/mediaMime'

const UNIVERSAL_BG_VIDEO =
  'https://pak-population-data.s3.amazonaws.com/resilience360/homepage/background-video-1776585309531.mp4'
const UNIVERSAL_BG_IMAGE_CANDIDATES = [
  'https://pak-population-data.s3.amazonaws.com/resilience360/homepage/background%20image%20.png',
  'https://pak-population-data.s3.amazonaws.com/resilience360/homepage/background%20image.png',
]
const UNIVERSAL_BG_IMAGE = UNIVERSAL_BG_IMAGE_CANDIDATES[0]

export type HomepageBackgroundSeed = { video: string; poster: string }

export type BackgroundMediaProps = {
  /** Canonical CMS page slug (`homepage`, `learn`, …). */
  pageSlug: string
  /** Skip when embedded portal chrome should not stack another layer. */
  disabled?: boolean
  /** Homepage-config URLs — applied immediately while CMS fetch runs (homepage only). */
  homepageSeed?: HomepageBackgroundSeed | null
}

function cloneBgHints(seed?: HomepageBackgroundSeed | null): { video: string; image: string } {
  if (!seed) return { video: '', image: '' }
  return {
    video: String(seed.video ?? '').trim(),
    image: String(seed.poster ?? '').trim(),
  }
}

function uniqNonEmpty(list: string[]): string[] {
  const out: string[] = []
  for (const item of list) {
    const s = String(item ?? '').trim()
    if (!s) continue
    if (!out.includes(s)) out.push(s)
  }
  return out
}

function isHomeFallbackVideo(url: string): boolean {
  const u = String(url || '').toLowerCase()
  return u.includes('/resilience360/background/home.mp4')
}

function pickShellPageBackgroundMedia(data: {
  elements?: Record<string, { media?: Record<string, unknown> }>
}): { video: string; image: string } {
  const shell = data?.elements?.['shell.pageBackground']
  const media = shell?.media
  if (!media || typeof media !== 'object') return { video: '', image: '' }
  const bgVideo = String(media.backgroundVideoSrc ?? '').trim()
  const bgImage = String(media.url ?? media.src ?? '').trim()
  const hasVideo = /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i.test(bgVideo) || /\/video(\.|\/|$)/i.test(bgVideo)
  const hasImage = /\.(png|jpe?g|webp|gif|svg|avif)(\?|#|$)/i.test(bgImage) || /\/image(\.|\/|$)/i.test(bgImage)
  return {
    video: hasVideo ? bgVideo : '',
    image: hasImage ? bgImage : '',
  }
}

function scoreBackgroundVideoCandidate(row: {
  matchedId?: unknown
  folder?: unknown
  title?: unknown
  fileName?: unknown
  url?: unknown
  section?: unknown
  externalKey?: unknown
}): number {
  const joined = `${String(row.matchedId ?? '')} ${String(row.folder ?? '')} ${String(row.title ?? '')} ${String(row.fileName ?? '')} ${String(row.url ?? '')} ${String(row.section ?? '')} ${String(row.externalKey ?? '')}`.toLowerCase()
  if (/\bshell\.pagebackground\b/.test(joined)) return 14
  if (/\b(pagebackground|page-background)\b/.test(joined)) return 13
  if (/\b(backgroundvideo|background-video|bgvideo|bg-video)\b/.test(joined)) return 12
  if (/\b(background|bg|hero)\b/.test(joined)) return 10
  if (/\b(section|page)\b/.test(joined)) return 8
  return 1
}

/**
 * Global full-viewport background from bundled static page config → `backgroundMedia` (S3 URLs via media proxy).
 * Seeds homepage URLs from `homepage-config` when provided so video starts loading immediately.
 */
export function BackgroundMedia({ pageSlug, disabled, homepageSeed }: BackgroundMediaProps) {
  const slug = String(pageSlug || 'homepage').trim() || 'homepage'
  const hints = cloneBgHints(homepageSeed)
  const [videoCandidates, setVideoCandidates] = useState<string[]>(() =>
    uniqNonEmpty([hints.video, UNIVERSAL_BG_VIDEO]),
  )
  const [videoIndex, setVideoIndex] = useState(0)
  const [imageResolved, setImageResolved] = useState(hints.image || UNIVERSAL_BG_IMAGE)
  const [videoFailed, setVideoFailed] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const playAttemptsRef = useRef(0)
  const videoResolved = videoCandidates[videoIndex] ?? ''

  useEffect(() => {
    const { video, image } = cloneBgHints(homepageSeed)
    setVideoCandidates(uniqNonEmpty([video, UNIVERSAL_BG_VIDEO]))
    setVideoIndex(0)
    setVideoFailed(false)
    setImageResolved(image || UNIVERSAL_BG_IMAGE)
  }, [homepageSeed?.video, homepageSeed?.poster])

  useEffect(() => {
    if (disabled) return
    let alive = true
    const load = async () => {
      const [data, sectionPayload] = await Promise.all([
        fetchCMSPageSafe(slug),
        fetchSectionContent(slug).catch(() => ({
          videos: [],
          images: [],
        })),
      ])
      const pageData = data as {
        backgroundMedia?: { video?: unknown; image?: unknown }
        backgroundVideo?: unknown
        backgroundImage?: unknown
        elements?: Record<string, { media?: Record<string, unknown> }>
      }
      if (!alive) return
      const shellBackground = pickShellPageBackgroundMedia(pageData)
      const rawV = String(
        shellBackground.video || pageData?.backgroundMedia?.video || pageData?.backgroundVideo || '',
      ).trim()
      const rawI = String(
        shellBackground.image || pageData?.backgroundMedia?.image || pageData?.backgroundImage || '',
      ).trim()
      const cmsVideo = rawV ? resolveSectionMediaUrl(rawV) : ''
      const sectionRows = (sectionPayload as { videos?: Array<{ url?: unknown }> })?.videos
      const rankedSectionRows = Array.isArray(sectionRows) ?
          [...sectionRows].sort((a, b) => {
            return scoreBackgroundVideoCandidate(b) - scoreBackgroundVideoCandidate(a)
          })
        : []
      const sectionVideos = rankedSectionRows.length > 0 ?
          rankedSectionRows
            .map((row) => resolveSectionMediaUrl(String(row?.url ?? '').trim()))
            .filter(Boolean)
        : []

      const orderedVideos =
        slug !== 'homepage' && cmsVideo && isHomeFallbackVideo(cmsVideo) ?
          uniqNonEmpty([UNIVERSAL_BG_VIDEO, ...sectionVideos, cmsVideo])
        : uniqNonEmpty([UNIVERSAL_BG_VIDEO, cmsVideo, ...sectionVideos])
      const i = rawI ? resolveSectionMediaUrl(rawI) : ''
      setVideoCandidates(orderedVideos.length > 0 ? orderedVideos : [UNIVERSAL_BG_VIDEO])
      setVideoIndex(0)
      setImageResolved(i || UNIVERSAL_BG_IMAGE)
      setVideoFailed(false)
    }
    void load()
    const on = () => {
      void load()
    }
    window.addEventListener(CMS_UPDATED_EVENT, on as EventListener)
    return () => {
      alive = false
      window.removeEventListener(CMS_UPDATED_EVENT, on as EventListener)
    }
  }, [pageSlug, disabled])

  useEffect(() => {
    if (disabled || !videoResolved) return
    const v = videoRef.current
    if (!v) return
    let cancelled = false
    playAttemptsRef.current = 0

    const tryPlay = () => {
      if (cancelled || !videoRef.current) return
      const el = videoRef.current
      el.muted = true
      el.defaultMuted = true
      el.setAttribute('muted', '')
      el.playsInline = true
      void el.play().catch(() => {})
      playAttemptsRef.current += 1
    }

    v.addEventListener('canplay', tryPlay)
    v.addEventListener('loadeddata', tryPlay)
    v.addEventListener('playing', tryPlay)
    v.addEventListener('waiting', tryPlay)
    v.addEventListener('stalled', tryPlay)

    try {
      v.load()
    } catch {
      /* ignore */
    }
    tryPlay()
    const raf = requestAnimationFrame(tryPlay)

    const onVis = () => {
      if (document.visibilityState === 'visible') tryPlay()
    }
    document.addEventListener('visibilitychange', onVis)

    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) tryPlay()
    }
    window.addEventListener('pageshow', onPageShow)

    const burst = window.setInterval(() => {
      if (cancelled || playAttemptsRef.current >= 12) return
      tryPlay()
    }, 900)
    const fallbackWatchdog = window.setTimeout(() => {
      if (cancelled) return
      const el = videoRef.current
      if (!el) return
      if (el.paused && el.currentTime < 0.01) {
        setVideoFailed(true)
      }
    }, 12000)

    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      window.clearInterval(burst)
      window.clearTimeout(fallbackWatchdog)
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('pageshow', onPageShow)
      v.removeEventListener('canplay', tryPlay)
      v.removeEventListener('loadeddata', tryPlay)
      v.removeEventListener('playing', tryPlay)
      v.removeEventListener('waiting', tryPlay)
      v.removeEventListener('stalled', tryPlay)
    }
  }, [videoResolved, videoIndex, disabled])

  useEffect(() => {
    if (disabled || !videoResolved) return
    const id = 'r360-global-bg-video-preload'
    const prev = document.getElementById(id)
    prev?.remove()
    try {
      const link = document.createElement('link')
      link.id = id
      link.rel = 'preload'
      link.as = 'video'
      link.href = videoResolved
      document.head.appendChild(link)
      return () => {
        link.remove()
      }
    } catch {
      return undefined
    }
  }, [videoResolved, videoIndex, disabled])

  if (disabled) return null

  const showImage = Boolean(imageResolved) && (!videoResolved || videoFailed)
  const webkitPlaysInline = { 'webkit-playsinline': '' } as const
  const posterUrl = imageResolved.trim() || UNIVERSAL_BG_IMAGE
  const mime = inferVideoMime(videoResolved)
  const imageSrc = showImage ? imageResolved || UNIVERSAL_BG_IMAGE : ''

  return (
    <div className="global-bg-root" aria-hidden>
      {videoResolved && !videoFailed ?
        <video
          ref={videoRef}
          key={videoResolved || 'no-video'}
          className="global-bg-video"
          poster={posterUrl}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          {...webkitPlaysInline}
          onError={() => {
            if (videoIndex + 1 < videoCandidates.length) {
              setVideoIndex((i) => i + 1)
              setVideoFailed(false)
            } else {
              setVideoFailed(true)
            }
          }}
        >
          {mime ?
            <source src={videoResolved} type={mime} />
          : <source src={videoResolved} />}
        </video>
      : null}
      {imageSrc ?
        <img
          className="global-bg-image"
          src={imageSrc}
          alt=""
          loading="lazy"
          decoding="async"
          fetchPriority="high"
        />
      : null}
      {!imageSrc && !videoResolved ?
        <div className="global-bg-fallback" />
      : null}
    </div>
  )
}
