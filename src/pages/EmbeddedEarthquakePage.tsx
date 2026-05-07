import './embeddedEarthquakePage.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CmsSectionHeading } from '../components/cms/CmsSectionHeading'
import { CmsText } from '../components/cms/CmsText'
import { appendPortalLangAndApiHint } from '../utils/appendPortalLangParam'
import type { Language } from '../types/sectionKeys'
import { openInSystemBrowser } from '../utils/portalNavigation'

/** Same-origin static experience — `embed=1` fixes layout inside iframe (avoid outer-viewport `dvh` bugs). */
const LIVE_EARTHQUAKE_EMBED_SRC = `${import.meta.env.BASE_URL}live-earthquake-alerts.html?embed=1`

function buildLiveEarthquakeIframeSrc(language: Language): string {
  const apiHint = String(import.meta.env.VITE_API_BASE_URL ?? import.meta.env.VITE_API_URL ?? '')
    .trim()
    .replace(/\/+$/, '')
  return appendPortalLangAndApiHint(LIVE_EARTHQUAKE_EMBED_SRC, language === 'ur' ? 'ur' : 'en', apiHint)
}

type EmbeddedEarthquakePageProps = {
  /** Localized label (e.g. risk map panel title). */
  title: string
  language?: Language
}

export default function EmbeddedEarthquakePage({ title, language = 'en' }: EmbeddedEarthquakePageProps) {
  const iframeSrc = useMemo(() => buildLiveEarthquakeIframeSrc(language), [language])
  const [hasLoaded, setHasLoaded] = useState(false)
  const fallbackRedirectedRef = useRef(false)

  useEffect(() => {
    setHasLoaded(false)
    fallbackRedirectedRef.current = false
  }, [iframeSrc, language])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (hasLoaded || fallbackRedirectedRef.current) return
      fallbackRedirectedRef.current = true
      window.location.assign(iframeSrc)
    }, 2200)
    return () => window.clearTimeout(timer)
  }, [iframeSrc, hasLoaded])

  return (
    <div className="embedded-earthquake-page panel section-panel" role="region" aria-label={title}>
      <div className="embedded-earthquake-page__bar">
        <CmsSectionHeading as="div" fallback={title} />
      </div>
      <CmsText id="sectionIntro" fallback="" hideIfEmpty className="embedded-earthquake-page__intro" />
      <div className="embedded-earthquake-page__frame-wrap">
        <iframe
          key={iframeSrc}
          className="embedded-earthquake-page__frame"
          src={iframeSrc}
          title={title}
          referrerPolicy="no-referrer-when-downgrade"
          onLoad={() => {
            fallbackRedirectedRef.current = false
            setHasLoaded(true)
          }}
          onError={() => setHasLoaded(false)}
        />
      </div>
      {!hasLoaded ?
        <div className="embedded-earthquake-page__fallback">
          <button
            type="button"
            className="embedded-earthquake-page__open-btn"
            onClick={() => {
              void openInSystemBrowser(iframeSrc).then((ok) => {
                if (!ok) window.open(iframeSrc, '_blank', 'noopener,noreferrer')
              })
            }}
          >
            Open live earthquake alerts
          </button>
        </div>
      : null}
    </div>
  )
}
