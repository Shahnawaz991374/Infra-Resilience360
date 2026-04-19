import './embeddedEarthquakePage.css'
import { CmsSectionHeading } from '../components/cms/CmsSectionHeading'
import { CmsText } from '../components/cms/CmsText'

/** Same-origin static experience previously opened via window.open — embedded in the main shell. */
const LIVE_EARTHQUAKE_EMBED_SRC = `${import.meta.env.BASE_URL}live-earthquake-alerts.html`

type EmbeddedEarthquakePageProps = {
  /** Localized label (e.g. risk map panel title). */
  title: string
}

export default function EmbeddedEarthquakePage({ title }: EmbeddedEarthquakePageProps) {
  return (
    <div className="embedded-earthquake-page panel section-panel" role="region" aria-label={title}>
      <div className="embedded-earthquake-page__bar">
        <CmsSectionHeading as="div" fallback={title} />
      </div>
      <CmsText id="sectionIntro" fallback="" hideIfEmpty className="embedded-earthquake-page__intro" />
      <div className="embedded-earthquake-page__frame-wrap">
        <iframe
          className="embedded-earthquake-page__frame"
          src={LIVE_EARTHQUAKE_EMBED_SRC}
          title={title}
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
    </div>
  )
}
