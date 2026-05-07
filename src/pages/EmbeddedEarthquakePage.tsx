import './embeddedEarthquakePage.css'
import { useEffect, useMemo, useState } from 'react'
import { CmsSectionHeading } from '../components/cms/CmsSectionHeading'
import { CmsText } from '../components/cms/CmsText'
import { CMS_PORTAL_IFRAME_IDS, useCmsContent } from '../hooks/useCmsContent'
import { appendPortalLangAndApiHint } from '../utils/appendPortalLangParam'
import type { Language } from '../types/sectionKeys'
import { openInSystemBrowser } from '../utils/portalNavigation'

/** Same-origin static experience — `embed=1` fixes layout inside iframe (avoid outer-viewport `dvh` bugs). */
const LIVE_EARTHQUAKE_EMBED_SRC = `${import.meta.env.BASE_URL}live-earthquake-alerts.html?embed=1`

function normalizeLiveEarthquakeIframeSrc(raw: string, language: Language): string {
  const fallback = LIVE_EARTHQUAKE_EMBED_SRC
  const original = String(raw || '').trim()
  let src = original || fallback

  // Fix malformed CMS entries like "...live-earthquake-alerts.html?html?embed=1".
  src = src.replace(/\.html\?html\?/gi, '.html?')
  // Fix malformed CMS entries like "...live-earthquake-alerts?html?embed=1".
  src = src.replace(/live-earthquake-alerts\?html\?/gi, 'live-earthquake-alerts.html?')
  // Ensure ".html" exists for "live-earthquake-alerts" page links coming from CMS.
  src = src.replace(/live-earthquake-alerts(?!\.html)(?=[?#]|$)/gi, 'live-earthquake-alerts.html')

  // Ensure embedded mode is always enabled for in-app iframe layout.
  if (/live-earthquake-alerts\.html/i.test(src) && !/[?&]embed=/.test(src)) {
    src = `${src}${src.includes('?') ? '&' : '?'}embed=1`
  }

  const apiHint = String(import.meta.env.VITE_API_BASE_URL ?? import.meta.env.VITE_API_URL ?? '')
    .trim()
    .replace(/\/+$/, '')
  return appendPortalLangAndApiHint(src, language === 'ur' ? 'ur' : 'en', apiHint)
}

function buildLiveEarthquakeIframeCandidates(raw: string, language: Language): string[] {
  const normalizedBase = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`
  const localRelative = `${normalizedBase}live-earthquake-alerts.html?embed=1`
  const localAbsolute =
    typeof window !== 'undefined' ? new URL(localRelative, window.location.origin).toString() : localRelative
  const localRelativeCandidate = normalizeLiveEarthquakeIframeSrc(localRelative, language)
  const localAbsoluteCandidate = normalizeLiveEarthquakeIframeSrc(localAbsolute, language)
  const cmsCandidate = normalizeLiveEarthquakeIframeSrc(raw, language)
  const canUseCmsCandidate = (() => {
    if (!cmsCandidate) return false
    // Keep this embed deterministic: prefer local same-origin document and only accept
    // CMS override when it still targets the same live-earthquake page.
    if (!/live-earthquake-alerts\.html/i.test(cmsCandidate)) return false
    if (typeof window === 'undefined') return true
    try {
      const parsed = new URL(cmsCandidate, window.location.origin)
      return parsed.origin === window.location.origin
    } catch {
      return false
    }
  })()
  return [...new Set([localRelativeCandidate, localAbsoluteCandidate, canUseCmsCandidate ? cmsCandidate : ''].filter(Boolean))]
}

type EmbeddedEarthquakePageProps = {
  /** Localized label (e.g. risk map panel title). */
  title: string
  language?: Language
}

export default function EmbeddedEarthquakePage({ title, language = 'en' }: EmbeddedEarthquakePageProps) {
  const cms = useCmsContent('liveEarthquakeMap', { language: language === 'ur' ? 'ur' : 'en' })
  const cmsIframeUrl = cms.iframeUrl(CMS_PORTAL_IFRAME_IDS.liveEarthquakeEmbed, LIVE_EARTHQUAKE_EMBED_SRC)
  const iframeCandidates = useMemo(
    () => buildLiveEarthquakeIframeCandidates(cmsIframeUrl, language),
    [cmsIframeUrl, language],
  )
  const [candidateIndex, setCandidateIndex] = useState(0)
  const [hasLoaded, setHasLoaded] = useState(false)
  const iframeSrc = iframeCandidates[candidateIndex] ?? LIVE_EARTHQUAKE_EMBED_SRC

  useEffect(() => {
    setCandidateIndex(0)
    setHasLoaded(false)
  }, [iframeCandidates])

  useEffect(() => {
    if (hasLoaded) return
    if (candidateIndex + 1 >= iframeCandidates.length) return
    const timeoutId = window.setTimeout(() => {
      setCandidateIndex((prev) => (prev + 1 < iframeCandidates.length ? prev + 1 : prev))
    }, 7000)
    return () => window.clearTimeout(timeoutId)
  }, [candidateIndex, iframeCandidates, hasLoaded])

  useEffect(() => {
    setHasLoaded(false)
  }, [iframeSrc])

  return (
    <div className="embedded-earthquake-page panel section-panel" role="region" aria-label={title}>
      <div className="embedded-earthquake-page__bar">
        <CmsSectionHeading as="div" fallback={title} />
      </div>
      <CmsText id="sectionIntro" fallback="" hideIfEmpty className="embedded-earthquake-page__intro" />
      <div className="embedded-earthquake-page__frame-wrap">
        <iframe
          key={`${candidateIndex}-${iframeSrc}`}
          className="embedded-earthquake-page__frame"
          src={iframeSrc}
          title={title}
          referrerPolicy="no-referrer-when-downgrade"
          onLoad={() => setHasLoaded(true)}
          onError={() => {
            setCandidateIndex((prev) => (prev + 1 < iframeCandidates.length ? prev + 1 : prev))
          }}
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
