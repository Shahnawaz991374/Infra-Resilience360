import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App.tsx'

const SW_UPDATE_CHECK_INTERVAL_MS = 60 * 1000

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

function setupFastSwUpdateChecks() {
  if (!('serviceWorker' in navigator)) {
    return
  }

  const runUpdateCheck = () => {
    void navigator.serviceWorker
      .getRegistration()
      .then((registration) => {
        if (!registration) return
        return registration.update()
      })
      .catch(() => {
        /* ignore transient update check failures */
      })
  }

  // Check shortly after bootstrap and then poll while app is active.
  window.setTimeout(runUpdateCheck, 2000)
  window.setInterval(runUpdateCheck, SW_UPDATE_CHECK_INTERVAL_MS)
  window.addEventListener('focus', runUpdateCheck)
  window.addEventListener('online', runUpdateCheck)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      runUpdateCheck()
    }
  })
}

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
  setupFastSwUpdateChecks()

  root.render(
    <StrictMode>
      <div className="app-container">
        <App isAdminMode={false} />
      </div>
    </StrictMode>,
  )
}
