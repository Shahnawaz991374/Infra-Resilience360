import { useEffect, useRef, useState } from 'react'
import { fetchCMSPageSafe } from '../services/cmsService'
import { CMS_UPDATED_EVENT } from '../admin/cmsEditorScope'
import { resolveSectionMediaUrl } from '../utils/sectionMediaUrl'
import { resolveShellVideoPoster } from '../utils/shellHeroPoster'

export type HomepageBackgroundSeed = { video: string; poster: string }

export type BackgroundMediaProps = {
  /** Canonical CMS page slug (`homepage`, `learn`, …). */
  pageSlug: string
  /** Skip when embedded portal chrome should not stack another layer. */
  disabled?: boolean
  /** Homepage-config URLs — applied immediately while CMS fetch runs (homepage only). */
  homepageSeed?: HomepageBackgroundSeed | null
}

function inferVideoMime(src: string): string | undefined {
  const p = src.split(/[?#]/)[0].toLowerCase()
  if (p.endsWith('.webm')) return 'video/webm'
  if (p.endsWith('.mp4') || p.endsWith('.m4v')) return 'video/mp4'
  if (p.endsWith('.mov')) return 'video/quicktime'
  if (p.endsWith('.ogg') || p.endsWith('.ogv')) return 'video/ogg'
  return undefined
}

function cloneBgHints(seed?: HomepageBackgroundSeed | null): { video: string; image: string } {
  if (!seed) return { video: '', image: '' }
  return {
    video: String(seed.video ?? '').trim(),
    image: String(seed.poster ?? '').trim(),
  }
}

/**
 * Global full-viewport background from `GET /api/cms` → `backgroundMedia` (Mongo URLs, direct HTTPS).
 * Seeds homepage URLs from `homepage-config` when provided so video starts loading immediately.
 */
export function BackgroundMedia({ pageSlug, disabled, homepageSeed }: BackgroundMediaProps) {
  const hints = cloneBgHints(homepageSeed)
  const [videoResolved, setVideoResolved] = useState(hints.video)
  const [imageResolved, setImageResolved] = useState(hints.image)
  const [videoFailed, setVideoFailed] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const playAttemptsRef = useRef(0)

  useEffect(() => {
    const { video, image } = cloneBgHints(homepageSeed)
    if (video) {
      setVideoResolved(video)
      setVideoFailed(false)
    }
    if (image) setImageResolved(image)
  }, [homepageSeed?.video, homepageSeed?.poster])

  useEffect(() => {
    if (disabled) return
    let alive = true
    const load = async () => {
      const slug = String(pageSlug || 'homepage').trim() || 'homepage'
      const data = (await fetchCMSPageSafe(slug)) as {
        backgroundMedia?: { video?: unknown; image?: unknown }
        backgroundVideo?: unknown
        backgroundImage?: unknown
      }
      if (!alive) return
      const rawV = String(
        data?.backgroundMedia?.video ?? data?.backgroundVideo ?? '',
      ).trim()
      const rawI = String(
        data?.backgroundMedia?.image ?? data?.backgroundImage ?? '',
      ).trim()
      const v = rawV ? resolveSectionMediaUrl(rawV) : ''
      const i = rawI ? resolveSectionMediaUrl(rawI) : ''
      setVideoResolved(v)
      setImageResolved(i)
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

    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      window.clearInterval(burst)
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('pageshow', onPageShow)
      v.removeEventListener('canplay', tryPlay)
      v.removeEventListener('loadeddata', tryPlay)
      v.removeEventListener('playing', tryPlay)
      v.removeEventListener('waiting', tryPlay)
      v.removeEventListener('stalled', tryPlay)
    }
  }, [videoResolved, disabled])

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
  }, [videoResolved, disabled])

  if (disabled) return null

  const showImage = Boolean(imageResolved) && (!videoResolved || videoFailed)
  const webkitPlaysInline = { 'webkit-playsinline': '' } as const
  const posterUrl = imageResolved.trim() ? imageResolved : resolveShellVideoPoster('')
  const mime = inferVideoMime(videoResolved)

  return (
    <div className="global-bg-root" aria-hidden>
      <video
        ref={videoRef}
        key={videoResolved || 'no-video'}
        className="global-bg-video"
        poster={posterUrl}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        {...webkitPlaysInline}
        onError={() => setVideoFailed(true)}
      >
        {videoResolved ?
          mime ?
            <source src={videoResolved} type={mime} />
          : <source src={videoResolved} />
        : null}
      </video>
      {showImage ?
        <img
          className="global-bg-image"
          src={imageResolved}
          alt=""
          decoding="async"
          fetchPriority="high"
        />
      : null}
      {!videoResolved && !imageResolved ?
        <div className="global-bg-fallback" />
      : null}
    </div>
  )
}
