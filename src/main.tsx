import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import 'leaflet/dist/leaflet.css'
import './index.css'
import App from './App.tsx'

/**
 * Full Resilience360 shell must not run embedded in a third-party iframe.
 * Portal bundles (e.g. disaster-dashboard) use their own entry and may run in iframes.
 */
function shouldRenderMainAppShell(): boolean {
  try {
    if (window.self === window.top) {
      return true
    }
    // Same-origin admin iframe: visual CMS editor for Retrofit Guide (?adminEdit=1).
    try {
      if (new URLSearchParams(window.location.search).get('adminEdit') === '1') {
        return true
      }
    } catch {
      /* ignore */
    }
    window.top!.location.replace(window.location.href)
    return false
  } catch {
    return false
  }
}

const root = createRoot(document.getElementById('root')!)

if (!shouldRenderMainAppShell()) {
  root.render(<StrictMode>{null}</StrictMode>)
} else {
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      updateSW(true)
    },
  })

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (sessionStorage.getItem('r360_sw_reloaded') === '1') {
        return
      }
      sessionStorage.setItem('r360_sw_reloaded', '1')
      window.location.reload()
    })
  }

  root.render(
    <StrictMode>
      <div className="app-container">
        <App isAdminMode={false} />
      </div>
    </StrictMode>,
  )
}
