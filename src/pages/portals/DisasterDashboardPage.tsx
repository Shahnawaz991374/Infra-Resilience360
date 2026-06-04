import type { SyntheticEvent } from 'react'
import { EmbeddedPortalFrame } from '../../components/portals/EmbeddedPortalFrame'
import type { Language } from '../../types/sectionKeys'
import { buildDisasterDashboardPortalCandidates } from '../../utils/portalNavigation'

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
  const effectiveSrc = safeSrc || fallbackSrc

  if (!safeSrc) {
    console.warn('[disaster-dashboard] iframe src empty — using packaged fallback portal source.')
  }

  return (
    <div
      className="portal-page-root portal-page-disaster-dashboard"
      data-admin-mode={isAdminMode ? 'true' : 'false'}
      data-edit-mode={isEditMode ? 'true' : 'false'}
    >
      <EmbeddedPortalFrame
        frameKey="disaster-dashboard"
        src={effectiveSrc}
        title={title}
        isUrdu={isUrdu}
        onError={onFrameError}
        loading="eager"
      />
    </div>
  )
}
