import '../../disaster-dashboard-portal/styles/portal.css'
import { DisasterDashboardPortalApp } from '../../disaster-dashboard-portal/DisasterDashboardPortalApp'
import type { Language } from '../../types/sectionKeys'

export function DisasterDashboardPage({
  language: _language,
  isAdminMode,
  isEditMode,
}: {
  language: Language
  isAdminMode?: boolean
  isEditMode?: boolean
}) {
  return (
    <div
      className="disaster-dashboard-page-host"
      data-admin-mode={isAdminMode ? 'true' : 'false'}
      data-edit-mode={isEditMode ? 'true' : 'false'}
    >
      <DisasterDashboardPortalApp />
    </div>
  )
}
