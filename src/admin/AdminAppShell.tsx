import './adminShell.css'

export function AdminAppShell({
  editMode,
  onEdit,
  onExitEdit,
  onSave,
  saving,
}: {
  editMode: boolean
  onEdit: () => void
  onExitEdit: () => void
  onSave: () => void
  saving?: boolean
}) {
  return (
    <header className="r360-admin-app-shell">
      <div className="r360-admin-app-shell-inner">
        <strong className="r360-admin-app-title">Resilience360 Admin</strong>
        <div className="r360-admin-app-actions">
          {editMode ?
            <button type="button" className="r360-admin-btn secondary" onClick={onExitEdit}>
              Done editing
            </button>
          : <button type="button" className="r360-admin-btn secondary" onClick={onEdit}>
              Edit
            </button>}
          <button type="button" className="r360-admin-btn primary" disabled={saving} onClick={onSave}>
            {saving ? 'Saving…' : 'Save'}
          </button>
          <a className="r360-admin-app-link" href={import.meta.env.BASE_URL || '/'}>
            View public app
          </a>
        </div>
      </div>
    </header>
  )
}
