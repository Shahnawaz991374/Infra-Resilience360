import './embeddedEarthquakePage.css'
import { CmsSectionHeading } from '../components/cms/CmsSectionHeading'
import { CmsText } from '../components/cms/CmsText'
import { CMS_PORTAL_IFRAME_IDS, useCmsContent } from '../hooks/useCmsContent'
import type { Language } from '../types/sectionKeys'

/** Same-origin static experience — `embed=1` fixes layout inside iframe (avoid outer-viewport `dvh` bugs). */
const LIVE_EARTHQUAKE_EMBED_SRC = `${import.meta.env.BASE_URL}live-earthquake-alerts.html?embed=1`

type EmbeddedEarthquakePageProps = {
  /** Localized label (e.g. risk map panel title). */
  title: string
  language?: Language
}

export default function EmbeddedEarthquakePage({ title, language = 'en' }: EmbeddedEarthquakePageProps) {
  const cms = useCmsContent('liveEarthquakeMap', { language: language === 'ur' ? 'ur' : 'en' })
  const iframeSrc = cms.iframeUrl(CMS_PORTAL_IFRAME_IDS.liveEarthquakeEmbed, LIVE_EARTHQUAKE_EMBED_SRC)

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
