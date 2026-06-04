import type { SyntheticEvent } from 'react'
import { EmbeddedPortalFrame } from '../../components/portals/EmbeddedPortalFrame'
import type { Language } from '../../types/sectionKeys'
import { buildDisasterDashboardPortalCandidates, openInSystemBrowser } from '../../utils/portalNavigation'

export function DisasterDashboardPage({
  src,
  title,
  language,
  isAdminMode,
  isEditMode,
  onFrameError,
}: {
  src: string
  title: string
  language: Language
  isAdminMode?: boolean
  isEditMode?: boolean
  onFrameError?: (e: SyntheticEvent<HTMLIFrameElement, Event>) => void
}) {
  const isUrdu = language === 'ur'
  const safeSrc = String(src ?? '').trim()
  const fallbackSrc = buildDisasterDashboardPortalCandidates()[0] ?? ''

  if (!safeSrc) {
    console.warn('[disaster-dashboard] iframe src empty — showing fallback; check CMS portalIframe.disasterDashboard and portals mapping.')
    return (
      <div
        className="portal-page-root portal-page-disaster-dashboard portal-page-disaster-dashboard--fallback"
        data-admin-mode={isAdminMode ? 'true' : 'false'}
        data-edit-mode={isEditMode ? 'true' : 'false'}
        role="region"
        aria-label={title}
      >
        <div className="portal-fallback-card">
          <h2 className="portal-fallback-title">{title}</h2>
          <p className="portal-fallback-lead">
            {isUrdu ?
              'ایمرجنسی ڈیش بورڈ لوڈ نہیں ہو سکا۔ ذیل میں “نئے ٹیب میں کھولیں” دبائیں یا CMS میں پورٹل URL چیک کریں۔'
            : 'The emergency dashboard could not be embedded (missing URL). Use “Open in new tab” below or set portal URL in CMS.'}
          </p>
          {fallbackSrc ?
            <p className="portal-fallback-actions">
              <button
                type="button"
                className="portal-fallback-open-btn"
                onClick={() => {
                  const abs =
                    fallbackSrc.startsWith('http') || fallbackSrc.startsWith('file:') ?
                      fallbackSrc
                    : new URL(fallbackSrc, window.location.href).href
                  void openInSystemBrowser(abs).then((ok) => {
                    if (!ok) window.open(abs, '_blank', 'noopener,noreferrer')
                  })
                }}
              >
                {isUrdu ? 'نئے ٹیب میں کھولیں' : 'Open in new tab'}
              </button>
            </p>
          : null}
        </div>
      </div>
    )
  }

  return (
    <div
      className="portal-page-root portal-page-disaster-dashboard"
      data-admin-mode={isAdminMode ? 'true' : 'false'}
      data-edit-mode={isEditMode ? 'true' : 'false'}
    >
      <EmbeddedPortalFrame
        frameKey="disaster-dashboard"
        src={safeSrc}
        title={title}
        isUrdu={isUrdu}
        onError={onFrameError}
        loading="eager"
      />
    </div>
  )
}
