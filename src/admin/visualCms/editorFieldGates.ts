import type { VisualElementEditorType } from './visualElementTypes'

/** Which top-level editor tabs are available under strict schema. */
export function strictEditorShowContentTab(t: VisualElementEditorType, isPortalFormField: boolean): boolean {
  return isPortalFormField || t === 'button' || t === 'text'
}

export function strictEditorShowMediaTab(t: VisualElementEditorType): boolean {
  return t === 'media' || t === 'section'
}

export function strictEditorShowLayoutTab(_t: VisualElementEditorType): boolean {
  return false
}

export type StrictStyleGate = {
  backgroundColor: boolean
  color: boolean
  fontSize: boolean
  objectFit: boolean
}

export function strictStyleFieldGate(t: VisualElementEditorType): StrictStyleGate {
  switch (t) {
    case 'button':
      return { backgroundColor: true, color: true, fontSize: true, objectFit: false }
    case 'text':
      return { backgroundColor: false, color: true, fontSize: true, objectFit: false }
    case 'section':
      return { backgroundColor: true, color: false, fontSize: false, objectFit: false }
    case 'media':
      return { backgroundColor: false, color: false, fontSize: false, objectFit: true }
    default:
      return { backgroundColor: false, color: false, fontSize: false, objectFit: false }
  }
}

/** Extra typography controls (family, weight, align, …) — not in strict button/text schema. */
export function strictHideTypographyExtras(t: VisualElementEditorType): boolean {
  return t === 'button' || t === 'text'
}

/** Opacity, gradient, radius, shadows, glass — not in strict schema for any visual family. */
export function strictHideLayoutStyleExtras(t: VisualElementEditorType): boolean {
  return t === 'button' || t === 'text' || t === 'section' || t === 'media'
}
