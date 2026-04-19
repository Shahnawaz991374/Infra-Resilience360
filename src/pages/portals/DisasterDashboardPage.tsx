import type { SyntheticEvent } from 'react'
import { EmbeddedPortalFrame } from '../../components/portals/EmbeddedPortalFrame'
import type { Language } from '../../types/sectionKeys'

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
  return (
    <div
      className="portal-page-root portal-page-disaster-dashboard"
      data-admin-mode={isAdminMode ? 'true' : 'false'}
      data-edit-mode={isEditMode ? 'true' : 'false'}
      data-r360-admin-skip-capture={isAdminMode && isEditMode ? 'true' : undefined}
    >
      <EmbeddedPortalFrame
        frameKey="disaster-dashboard"
        src={src}
        title={title}
        isUrdu={isUrdu}
        onError={onFrameError}
      />
    </div>
  )
}
