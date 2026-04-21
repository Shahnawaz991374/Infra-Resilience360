import { StrictMode, useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import 'leaflet/dist/leaflet.css'
import './index.css'
import './admin/homepage-wysiwyg.css'
import App from './App'
import { AdminAppShell, type AdminShellMode } from './admin/AdminAppShell'
import { AdminAppErrorBoundary } from './admin/AdminAppErrorBoundary'
import { AdminEditStateProvider } from './admin/AdminEditStateContext'
import { AdminUniversalPageProvider } from './admin/AdminUniversalPageContext'
import { UniversalEditProvider } from './admin/UniversalEditContext'
import { CMS_FLUSH_DRAFT_EVENT, CMS_UPDATED_EVENT } from './admin/cmsEditorScope'
import { postAdminCmsSyncS3 } from './services/cmsMediaApi'
import { AdminEditableWrapper } from './admin/AdminEditableWrapper'
import { shouldActivateAdminShell } from './utils/adminMode'

function AdminRoot() {
  const [cmsUiLanguage, setCmsUiLanguage] = useState<'en' | 'ur'>('en')
  const [mode, setMode] = useState<AdminShellMode>('navigation')
  const [selectedElement, setSelectedElement] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [syncNotice, setSyncNotice] = useState<string | null>(null)
  const saveRef = useRef<() => Promise<void>>(async () => {})
  const universalSaveRef = useRef<() => Promise<void>>(async () => {})
  const saveLockRef = useRef(false)
  const syncNoticeTimerRef = useRef<number | null>(null)

  const registerSave = useCallback((fn: () => Promise<void>) => {
    saveRef.current = fn
  }, [])

  const registerUniversalSave = useCallback((fn: () => Promise<void>) => {
    universalSaveRef.current = fn
  }, [])

  useEffect(() => {
    if (!shouldActivateAdminShell()) return
    console.info('[Admin] Admin mode active')
  }, [])

  useEffect(() => {
    if (!shouldActivateAdminShell()) return
    if (mode === 'edit') console.info('[Admin] Edit mode enabled')
  }, [mode])

  const onSave = useCallback(async () => {
    if (saveLockRef.current) return
    saveLockRef.current = true
    setSaving(true)
    if (syncNoticeTimerRef.current !== null) {
      window.clearTimeout(syncNoticeTimerRef.current)
      syncNoticeTimerRef.current = null
    }
    setSyncNotice(null)
    try {
      // Flush any open editor local draft state before sending API requests.
      window.dispatchEvent(new CustomEvent(CMS_FLUSH_DRAFT_EVENT, { detail: {} }))
      const [homepageSave, universalSave] = await Promise.allSettled([saveRef.current(), universalSaveRef.current()])
      const hasSuccess = homepageSave.status === 'fulfilled' || universalSave.status === 'fulfilled'
      const hasFailure = homepageSave.status === 'rejected' || universalSave.status === 'rejected'
      const failedScopes = [
        homepageSave.status === 'rejected' ? 'homepage' : null,
        universalSave.status === 'rejected' ? 'section editor' : null,
      ].filter(Boolean) as string[]

      if (hasFailure) {
        console.error('[Admin] Sync partial/full failure:', {
          homepage: homepageSave.status,
          universal: universalSave.status,
          failedScopes,
        })
      }

      if (hasSuccess) {
        void postAdminCmsSyncS3().catch(() => {})
        window.dispatchEvent(new CustomEvent(CMS_UPDATED_EVENT, { detail: {} }))
      }

      if (hasSuccess && !hasFailure) {
        setSyncNotice('Synced successfully')
      } else if (hasSuccess && hasFailure) {
        setSyncNotice(`Some changes failed to save (${failedScopes.join(', ')}). Successful changes were synced.`)
      } else {
        setSyncNotice('Sync failed. Please try again.')
      }

      if (hasFailure) {
        const reasons = [
          homepageSave.status === 'rejected' ? `homepage: ${String(homepageSave.reason)}` : null,
          universalSave.status === 'rejected' ? `universal: ${String(universalSave.reason)}` : null,
        ].filter(Boolean)
        throw new Error(`One or more saves failed (${reasons.join('; ')})`)
      }
    } catch (e) {
      console.error('[Admin] Save failed:', e)
    } finally {
      syncNoticeTimerRef.current = window.setTimeout(() => {
        syncNoticeTimerRef.current = null
        setSyncNotice(null)
      }, 4500)
      setSaving(false)
      saveLockRef.current = false
    }
  }, [])

  if (!shouldActivateAdminShell()) {
    return (
      <AdminAppErrorBoundary>
        <div className="r360-admin-app-pad">
          <App />
        </div>
      </AdminAppErrorBoundary>
    )
  }

  return (
    <AdminUniversalPageProvider>
      <UniversalEditProvider>
        <AdminEditStateProvider initialPage="homepage">
          <AdminAppErrorBoundary>
            <>
              <AdminAppShell
                mode={mode}
                onNavigationMode={() => setMode('navigation')}
                onEditMode={() => setMode('edit')}
                onSave={onSave}
                saving={saving}
                selectedElement={selectedElement}
                syncNotice={syncNotice}
              />
              <div className="r360-admin-app-pad">
                <AdminEditableWrapper
                  isEditMode={mode === 'edit'}
                  registerUniversalSave={registerUniversalSave}
                  uiLanguage={cmsUiLanguage}
                >
                  <App
                    isAdminMode
                    isEditMode={mode === 'edit'}
                    registerAdminSave={registerSave}
                    onAdminSelectionChange={setSelectedElement}
                    reportUiLanguage={setCmsUiLanguage}
                  />
                </AdminEditableWrapper>
              </div>
            </>
          </AdminAppErrorBoundary>
        </AdminEditStateProvider>
      </UniversalEditProvider>
    </AdminUniversalPageProvider>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AdminRoot />
  </StrictMode>,
)
