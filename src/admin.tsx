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
import { AdminEditableWrapper } from './admin/AdminEditableWrapper'
import { shouldActivateAdminShell } from './utils/adminMode'

function AdminRoot() {
  const [mode, setMode] = useState<AdminShellMode>('navigation')
  const [selectedElement, setSelectedElement] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const saveRef = useRef<() => Promise<void>>(async () => {})
  const universalSaveRef = useRef<() => Promise<void>>(async () => {})
  const saveLockRef = useRef(false)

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
    try {
      await saveRef.current()
      await universalSaveRef.current()
    } catch (e) {
      console.error('[Admin] Save failed:', e)
    } finally {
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
              />
              <div className="r360-admin-app-pad">
                <AdminEditableWrapper isEditMode={mode === 'edit'} registerUniversalSave={registerUniversalSave}>
                  <App
                    isAdminMode
                    isEditMode={mode === 'edit'}
                    registerAdminSave={registerSave}
                    onAdminSelectionChange={setSelectedElement}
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
