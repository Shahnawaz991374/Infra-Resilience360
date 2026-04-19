import { useEffect } from 'react'

/**
 * Strict edit-mode lock on the main document: blocks buttons, links, and form submit.
 * Universal CMS selection uses `[data-cms-id]` (excluded). Homepage tiles use `.hp-edit-target` (excluded).
 * Same-origin iframe documents install their own listeners inside `AdminEditableWrapper`.
 */
export function AdminEditNavigationCapture() {
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return
      const el = e.target
      if (!(el instanceof Element)) return

      if (el.closest('.r360-admin-app-shell')) return
      if (el.closest('.r360-universal-editor')) return
      if (el.closest('.hp-wysiwyg-pop')) return
      if (el.closest('[data-r360-admin-skip-capture="true"]')) return
      if (el.closest('.hp-edit-target')) return
      if (el.closest('input, textarea, select, option, label')) return
      if (el.closest('[contenteditable="true"]')) return
      if (el.closest('.leaflet-container, .leaflet-control')) return

      if (el.closest('[data-cms-editable="true"]')) return

      const interactive =
        el.closest(
          'a[href], button, [role="button"], input[type="submit"], input[type="button"], input[type="reset"]',
        ) ||
        (el.matches(
          'a[href], button, [role="button"], input[type="submit"], input[type="button"], input[type="reset"]',
        ) ?
          el
        : null)
      if (interactive) {
        e.preventDefault()
        e.stopPropagation()
      }
    }

    const onSubmitCapture = (ev: Event) => {
      ev.preventDefault()
      ev.stopPropagation()
    }

    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('submit', onSubmitCapture, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('submit', onSubmitCapture, true)
    }
  }, [])

  return null
}
