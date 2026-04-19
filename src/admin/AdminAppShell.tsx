import './adminShell.css'

export type AdminShellMode = 'navigation' | 'edit'

export function AdminAppShell({
  mode,
  onNavigationMode,
  onEditMode,
  onSave,
  saving,
  selectedElement,
  syncNotice,
}: {
  mode: AdminShellMode
  onNavigationMode: () => void
  onEditMode: () => void
  onSave: () => void
  saving?: boolean
  /** Optional label for current edit selection (e.g. `card:retrofit`, `hero`) */
  selectedElement?: string | null
  /** Brief message after a successful top-bar sync (cleared by caller). */
  syncNotice?: string | null
}) {
  return (
    <header className="r360-admin-app-shell" role="banner">
      <div className="r360-admin-app-shell-inner">
        <div className="r360-admin-app-brand">
          <strong className="r360-admin-app-title">Resilience360 Admin</strong>
          {selectedElement ?
            <span className="r360-admin-app-selection" title="Current selection">
              {selectedElement}
            </span>
          : null}
        </div>
        <div className="r360-admin-app-actions" role="toolbar" aria-label="Admin modes">
          <button
            type="button"
            className={`r360-admin-btn mode-toggle ${mode === 'navigation' ? 'r360-admin-btn--active' : ''}`}
            aria-pressed={mode === 'navigation'}
            onClick={onNavigationMode}
          >
            Navigation mode
          </button>
          <button
            type="button"
            className={`r360-admin-btn mode-toggle ${mode === 'edit' ? 'r360-admin-btn--active' : ''}`}
            aria-pressed={mode === 'edit'}
            onClick={onEditMode}
          >
            Edit mode
          </button>
          <button type="button" className="r360-admin-btn primary" disabled={saving} onClick={onSave}>
            {saving ? 'Syncing…' : 'Sync'}
          </button>
          {syncNotice ?
            <span className="r360-admin-sync-notice" role="status">
              {syncNotice}
            </span>
          : null}
          <a className="r360-admin-app-link" href={import.meta.env.BASE_URL || '/'}>
            View public app
          </a>
        </div>
      </div>
    </header>
  )
}
