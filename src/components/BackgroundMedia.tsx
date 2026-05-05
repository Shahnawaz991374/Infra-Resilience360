import { useEffect, useRef, useState } from 'react'
import { fetchCMSPageSafe } from '../services/cmsService'
import { CMS_UPDATED_EVENT } from '../admin/cmsEditorScope'
import { resolveSectionMediaUrl } from '../utils/sectionMediaUrl'

export type BackgroundMediaProps = {
  /** Canonical CMS page slug (`homepage`, `learn`, …). */
  pageSlug: string
  /** Skip when embedded portal chrome should not stack another layer. */
  disabled?: boolean
}

/**
 * Global full-viewport background from `GET /api/cms` → `backgroundMedia` (Mongo URLs, direct HTTPS).
 */
export function BackgroundMedia({ pageSlug, disabled }: BackgroundMediaProps) {
  const [videoResolved, setVideoResolved] = useState('')
  const [imageResolved, setImageResolved] = useState('')
  const [videoFailed, setVideoFailed] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)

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
    const tryPlay = () => {
      if (cancelled || !videoRef.current) return
      const el = videoRef.current
      el.muted = true
      el.defaultMuted = true
      el.setAttribute('muted', '')
      el.playsInline = true
      void el.play().catch(() => {})
    }
    v.addEventListener('canplay', tryPlay)
    v.addEventListener('loadeddata', tryPlay)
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
    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      document.removeEventListener('visibilitychange', onVis)
      v.removeEventListener('canplay', tryPlay)
      v.removeEventListener('loadeddata', tryPlay)
    }
  }, [videoResolved, disabled])

  if (disabled) return null

  const showImage = Boolean(imageResolved) && (!videoResolved || videoFailed)
  const webkitPlaysInline = { 'webkit-playsinline': '' } as const

  return (
    <div className="global-bg-root" aria-hidden>
      <video
        ref={videoRef}
        key={videoResolved || 'no-video'}
        className="global-bg-video"
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        {...webkitPlaysInline}
        onError={() => setVideoFailed(true)}
      >
        {videoResolved ? <source src={videoResolved} type="video/mp4" /> : null}
      </video>
      {showImage ?
        <img className="global-bg-image" src={imageResolved} alt="" decoding="async" fetchPriority="low" />
      : null}
      {!videoResolved && !imageResolved ?
        <div className="global-bg-fallback" />
      : null}
    </div>
  )
}
