import './embeddedEarthquakePage.css'
import { CmsSectionHeading } from '../components/cms/CmsSectionHeading'
import { CmsText } from '../components/cms/CmsText'
import { CMS_PORTAL_IFRAME_IDS, useCmsContent } from '../hooks/useCmsContent'
import { appendPortalLangAndApiHint } from '../utils/appendPortalLangParam'
import type { Language } from '../types/sectionKeys'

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

type EmbeddedEarthquakePageProps = {
  /** Localized label (e.g. risk map panel title). */
  title: string
  language?: Language
}

export default function EmbeddedEarthquakePage({ title, language = 'en' }: EmbeddedEarthquakePageProps) {
  const cms = useCmsContent('liveEarthquakeMap', { language: language === 'ur' ? 'ur' : 'en' })
  const iframeSrc = normalizeLiveEarthquakeIframeSrc(
    cms.iframeUrl(CMS_PORTAL_IFRAME_IDS.liveEarthquakeEmbed, LIVE_EARTHQUAKE_EMBED_SRC),
    language,
  )

  return (
    <div className="embedded-earthquake-page panel section-panel" role="region" aria-label={title}>
      <div className="embedded-earthquake-page__bar">
        <CmsSectionHeading as="div" fallback={title} />
      </div>
      <CmsText id="sectionIntro" fallback="" hideIfEmpty className="embedded-earthquake-page__intro" />
      <div className="embedded-earthquake-page__frame-wrap">
        <iframe
          className="embedded-earthquake-page__frame"
          src={iframeSrc}
          title={title}
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
    </div>
  )
}
