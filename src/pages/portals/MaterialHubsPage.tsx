import { EmbeddedPortalFrame } from '../../components/portals/EmbeddedPortalFrame'
import type { Language } from '../../types/sectionKeys'

export function MaterialHubsPage({
  src,
  title,
  language,
  isAdminMode,
  isEditMode,
}: {
  src: string
  title: string
  language: Language
  isAdminMode?: boolean
  isEditMode?: boolean
}) {
  const isUrdu = language === 'ur'
  return (
    <div
      className="portal-page-root portal-page-material-hubs"
      data-admin-mode={isAdminMode ? 'true' : 'false'}
      data-edit-mode={isEditMode ? 'true' : 'false'}
      data-r360-admin-skip-capture={isAdminMode && isEditMode ? 'true' : undefined}
    >
      <EmbeddedPortalFrame frameKey="material-hubs" src={src} title={title} isUrdu={isUrdu} />
    </div>
  )
}
