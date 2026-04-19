/**
 * Same-origin iframe support for universal UI editing: injected styles (parent CSS
 * does not cascade into iframe documents) and attachment bookkeeping.
 */

const IFRAME_STYLE_ID = 'r360-universal-edit-iframe-css'

const IFRAME_EDIT_CSS = `
.r360-admin-edit-mode .r360-admin-edit-highlight,
.r360-iframe-edit-mode .r360-admin-edit-highlight {
  cursor: pointer;
}
.r360-admin-edit-mode .r360-admin-edit-highlight:hover,
.r360-iframe-edit-mode .r360-admin-edit-highlight:hover {
  outline: 2px solid #00d4ff;
  outline-offset: 1px;
}
`

/** Injected once per iframe document so hover/feedback works (no parent stylesheet). */
export function injectUniversalEditIframeStyles(doc: Document): void {
  try {
    if (doc.getElementById(IFRAME_STYLE_ID)) return
    const el = doc.createElement('style')
    el.id = IFRAME_STYLE_ID
    el.textContent = IFRAME_EDIT_CSS
    ;(doc.head || doc.documentElement).appendChild(el)
  } catch {
    /* */
  }
}

export function syncIframeDocumentsEditMode(doc: Document | null | undefined, isEditMode: boolean): void {
  if (!doc?.body) return
  try {
    doc.documentElement.classList.toggle('r360-admin-edit-mode', isEditMode)
    doc.documentElement.classList.toggle('r360-iframe-edit-mode', isEditMode)
    doc.body.classList.toggle('r360-admin-edit-mode', isEditMode)
    doc.body.classList.toggle('r360-iframe-edit-mode', isEditMode)
  } catch {
    /* */
  }
}
