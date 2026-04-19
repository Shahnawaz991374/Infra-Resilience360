/**
 * Strict UI-only CMS: only explicitly marked presentation nodes may be edited.
 * Application logic, API-driven values, and functional controls stay protected.
 */

export const EDITABLE_TYPES = [
  'text-static',
  'background',
  'image',
  'video',
  'audio',
  'card',
  'container',
  'section',
] as const

export type CmsEditableType = (typeof EDITABLE_TYPES)[number]

/** Safe inline style keys only (presentation). */
export const ALLOWED_STYLE_KEYS = [
  'backgroundColor',
  'color',
  'opacity',
  'borderRadius',
  'padding',
  'margin',
  'backgroundImage',
] as const

/**
 * Do not offer universal CMS on functional / data / map surfaces even if mis-tagged.
 * Uses selectors valid in querySelector; checked with matches() and closest().
 */
export const BLOCKED_SELECTORS = [
  'button',
  'a[href]',
  '[type="submit"]',
  'input',
  'textarea',
  'select',
  'option',
  'form',
  'label',
  '[data-api]',
  '[data-dynamic]',
  '[data-cms-dynamic]',
  '.leaflet-container',
  '.leaflet',
  '.map',
  'canvas',
] as const

export function getCmsType(el: Element): string {
  return (el.getAttribute('data-cms-type') || '').trim().toLowerCase()
}

export function isBlockedFunctionalSurface(el: Element): boolean {
  for (const sel of BLOCKED_SELECTORS) {
    try {
      if (el.matches(sel)) return true
      if (el.closest(sel)) return true
    } catch {
      /* ignore invalid selector in older engines */
    }
  }
  return false
}

/** True only for explicitly marked, typed, non-dynamic, non-functional UI nodes. */
export function isEditableUiElement(el: Element | null): el is HTMLElement {
  if (!el || !(el instanceof HTMLElement)) return false
  if (el.getAttribute('data-cms-editable') !== 'true') return false
  if (el.hasAttribute('data-cms-dynamic')) return false
  const t = getCmsType(el)
  if (!t || !(EDITABLE_TYPES as readonly string[]).includes(t)) return false
  if (isBlockedFunctionalSurface(el)) return false
  return true
}
