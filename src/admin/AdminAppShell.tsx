import { useEffect, useState } from 'react'
import './adminShell.css'
import { fetchGlobalShellConfig } from '../services/globalShellConfig'
import { CMS_UPDATED_EVENT } from './cmsEditorScope'
import { subscribeUiUpdated } from '../services/uiRealtimeSocket'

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
  const [labels, setLabels] = useState({
    title: 'Resilience360 Admin',
    navigationMode: 'Navigation mode',
    editMode: 'Edit mode',
    sync: 'Sync',
  })

  useEffect(() => {
    let alive = true
    const load = async () => {
      const cfg = await fetchGlobalShellConfig()
      if (!alive) return
      setLabels({
        title: cfg.adminTitle || 'Resilience360 Admin',
        navigationMode: cfg.adminNavigationModeLabel || 'Navigation mode',
        editMode: cfg.adminEditModeLabel || 'Edit mode',
        sync: cfg.adminSyncLabel || 'Sync',
      })
    }
    void load()
    const onCms = () => {
      void load().catch(() => {})
    }
    window.addEventListener(CMS_UPDATED_EVENT, onCms as EventListener)
    const unsubscribeSocket = subscribeUiUpdated(() => {
      void load().catch(() => {})
    })
    return () => {
      unsubscribeSocket()
      window.removeEventListener(CMS_UPDATED_EVENT, onCms as EventListener)
      alive = false
    }
  }, [])

  return (
    <header className="r360-admin-app-shell" role="banner">
      <div className="r360-admin-app-shell-inner">
        <div className="r360-admin-app-brand">
          <strong className="r360-admin-app-title">{labels.title}</strong>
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
            {labels.navigationMode}
          </button>
          <button
            type="button"
            className={`r360-admin-btn mode-toggle ${mode === 'edit' ? 'r360-admin-btn--active' : ''}`}
            aria-pressed={mode === 'edit'}
            onClick={onEditMode}
          >
            {labels.editMode}
          </button>
          <button type="button" className="r360-admin-btn primary" disabled={saving} onClick={onSave}>
            {saving ? 'Syncing…' : labels.sync}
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
