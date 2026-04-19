import { useEffect } from 'react'
import { isAdminNavigationBypassActive } from './adminNavigationBypass'

/**
 * In admin edit mode, blocks most in-app navigation (buttons/links) so clicks open editors instead.
 * Excludes: admin bar, floating editor, `.hp-edit-target`, form controls, Leaflet map, bypass window.
 */
export function AdminEditNavigationCapture() {
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return
      const el = e.target
      if (!(el instanceof Element)) return

      if (isAdminNavigationBypassActive()) return

      if (el.closest('[data-cms-id]')) return

      if (el.closest('.r360-admin-app-shell')) return
      if (el.closest('.hp-wysiwyg-pop')) return
      if (el.closest('[data-r360-admin-skip-capture="true"]')) return
      if (el.closest('.hp-edit-target')) return
      if (el.closest('input, textarea, select, option, label')) return
      if (el.closest('[contenteditable="true"]')) return
      if (el.closest('.leaflet-container, .leaflet-control')) return

      const nav =
        el.closest('button, a[href], [role="button"]') ||
        (el.matches('button, a[href], [role="button"]') ? el : null)
      if (!nav) return

      e.preventDefault()
      e.stopPropagation()
    }

    document.addEventListener('pointerdown', onPointerDown, true)
    return () => document.removeEventListener('pointerdown', onPointerDown, true)
  }, [])

  return null
}
