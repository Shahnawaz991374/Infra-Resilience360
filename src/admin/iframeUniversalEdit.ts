/**
 * Same-origin iframe support for universal UI editing: injected styles (parent CSS
 * does not cascade into iframe documents) and attachment bookkeeping.
 */

const IFRAME_STYLE_ID = 'r360-universal-edit-iframe-css'

const IFRAME_EDIT_CSS = `
.cms-active-scope {
  outline: 2px solid #00d4ff;
  outline-offset: 2px;
}
html.r360-iframe-edit-mode body.r360-iframe-edit-mode [data-cms-id]:hover {
  outline: 2px solid #00d4ff;
  outline-offset: 2px;
  cursor: pointer;
}
`

/** Injected once per iframe document so active-scope outline works (no parent stylesheet). */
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
