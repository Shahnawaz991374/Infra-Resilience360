import { StrictMode, useCallback, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import 'leaflet/dist/leaflet.css'
import './index.css'
import './admin/homepage-wysiwyg.css'
import App from './App'
import { AdminAppShell } from './admin/AdminAppShell'

function AdminRoot() {
  const [editMode, setEditMode] = useState(false)
  const [saving, setSaving] = useState(false)
  const saveRef = useRef<() => Promise<void>>(async () => {})

  const registerSave = useCallback((fn: () => Promise<void>) => {
    saveRef.current = fn
  }, [])

  const onSave = useCallback(async () => {
    setSaving(true)
    try {
      await saveRef.current()
    } finally {
      setSaving(false)
    }
  }, [])

  return (
    <>
      <AdminAppShell
        editMode={editMode}
        onEdit={() => setEditMode(true)}
        onExitEdit={() => setEditMode(false)}
        onSave={onSave}
        saving={saving}
      />
      <div className="r360-admin-app-pad">
        <App isAdminMode adminEditMode={editMode} registerAdminSave={registerSave} />
      </div>
    </>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AdminRoot />
  </StrictMode>,
)
