/**
 * UI-only universal CMS: auto-detect safe presentation nodes.
 * No app logic, API-driven values, forms, maps, or dynamic markers.
 */

export const EDITABLE_TYPES = [
  'text-static',
  'background',
  'image',
  'video',
  'audio',
  'pdf',
  'card',
  'container',
  'section',
] as const

export type CmsEditableType = (typeof EDITABLE_TYPES)[number]

/** Tags eligible for auto-detection (presentation). */
export const ALLOWED_UI_TAGS = [
  'div',
  'section',
  'span',
  'p',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'button',
  'a',
  'img',
  'video',
  'audio',
  'embed',
] as const

/** Safe inline style keys only (presentation). */
export const ALLOWED_STYLE_KEYS = [
  'backgroundColor',
  'color',
  'opacity',
  'borderRadius',
  'padding',
  'margin',
  'backgroundImage',
  'background',
  'fontSize',
  'fontWeight',
  'width',
  'height',
  'boxShadow',
] as const

/** Comma selector for collectSafeEditableElements */
export const ALLOWED_UI_SELECTOR: string = [...ALLOWED_UI_TAGS].join(',')

/**
 * True if changing innerText will not remove nested element structure.
 * Required for safe text edits (no add/remove of nodes).
 */
export function canEditElementText(el: HTMLElement): boolean {
  return el.children.length === 0
}

export function inferCmsType(el: HTMLElement): CmsEditableType {
  const tag = el.tagName.toLowerCase()
  if (tag === 'img') return 'image'
  if (tag === 'video') return 'video'
  if (tag === 'audio') return 'audio'
  if (tag === 'embed') return 'pdf'
  if (tag === 'section') return 'section'
  if (['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p'].includes(tag)) {
    return canEditElementText(el) ? 'text-static' : 'container'
  }
  if (tag === 'button' || tag === 'a') {
    return canEditElementText(el) ? 'text-static' : 'container'
  }
  if (tag === 'span') {
    return canEditElementText(el) ? 'text-static' : 'container'
  }
  return 'container'
}

export function getCmsType(el: Element): string {
  const attr = (el.getAttribute('data-cms-type') || '').trim().toLowerCase()
  if (attr && (EDITABLE_TYPES as readonly string[]).includes(attr)) return attr
  if (el instanceof HTMLElement) return inferCmsType(el)
  return 'container'
}

export function isBlockedFunctionalSurface(el: Element): boolean {
  try {
    if (el.closest('.leaflet-container, .leaflet, .map')) return true
    if (el.matches('canvas') || el.closest('canvas')) return true
    if (el.matches('input, textarea, select, option')) return true
    if (el.closest('form')) return true
    if (el.hasAttribute('data-api') || el.hasAttribute('data-dynamic') || el.hasAttribute('data-cms-dynamic')) {
      return true
    }
  } catch {
    /* ignore */
  }
  return false
}

/** Auto-detected safe UI node: allowed tag, not blocked, not dynamic. */
export function isEditableUiElement(el: Element | null): el is HTMLElement {
  if (!el || !(el instanceof HTMLElement)) return false
  const tag = el.tagName.toLowerCase()
  if (!(ALLOWED_UI_TAGS as readonly string[]).includes(tag)) return false
  if (isBlockedFunctionalSurface(el)) return false
  return true
}
