import type { UniversalElementPayload } from './universalEditTypes'

/** Stable id from DOM position under root (survives text edits). */
export function computeStableCmsId(el: Element, root: Element): string {
  const parts: string[] = []
  let n: Element | null = el
  while (n && n !== root) {
    const parentEl: HTMLElement | null = n.parentElement
    if (!parentEl) break
    const idx = Array.prototype.indexOf.call(parentEl.children, n)
    const tag = n.tagName.toLowerCase()
    const cls = (n.getAttribute('class') || '').split(/\s+/).slice(0, 2).join('.')
    parts.push(`${tag}:${idx}${cls ? `:${cls}` : ''}`)
    n = parentEl
  }
  parts.reverse()
  const raw = parts.join('>')
  return `cms_${djb2Hash(raw).toString(16).padStart(8, '0')}`
}

export function djb2Hash(str: string): number {
  let hash = 5381
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 33) ^ str.charCodeAt(i)
  }
  return hash >>> 0
}

function defaultView(el: Element): Window & typeof globalThis {
  return (el.ownerDocument.defaultView ?? window) as Window & typeof globalThis
}

/** Iframe portals: prefix ids so they never collide with main document on the same page slug. */
export function computeStableCmsIdForIframe(iframe: HTMLIFrameElement, el: Element, root: Element): string {
  const base = computeStableCmsId(el, root)
  const key = iframe.src || iframe.name || 'inline'
  const prefix = `if${djb2Hash(key).toString(16).padStart(8, '0')}`
  return `${prefix}_${base.replace(/^cms_/, '')}`
}

const EDITABLE_SELECTOR =
  'main,section,div,article,aside,p,h1,h2,h3,h4,h5,h6,span,button,a,label,li,figure,img,video'

export function isSkippableTag(tag: string): boolean {
  const t = tag.toLowerCase()
  return (
    t === 'script' ||
    t === 'style' ||
    t === 'noscript' ||
    t === 'svg' ||
    t === 'path' ||
    t === 'defs' ||
    t === 'g' ||
    t === 'link' ||
    t === 'meta' ||
    t === 'head' ||
    t === 'html' ||
    t === 'template' ||
    t === 'iframe'
  )
}

export function shouldSkipElement(el: Element, root: Element): boolean {
  if (!root.contains(el)) return true
  if (isSkippableTag(el.tagName)) return true
  if (el.closest('.r360-admin-app-shell')) return true
  if (el.closest('.hp-wysiwyg-pop')) return true
  if (el.closest('.r360-universal-editor')) return true
  if (el.closest('.hp-edit-target')) return true
  if (el.hasAttribute('data-cms-skip')) return true
  if (el === root) return true
  const st = defaultView(el).getComputedStyle(el)
  if (st.display === 'none' || st.visibility === 'hidden') return true
  const r = el.getBoundingClientRect()
  if (r.width < 2 && r.height < 2 && el.tagName !== 'IMG' && el.tagName !== 'VIDEO') return true
  return false
}

export function collectEditableElements(root: Element): Element[] {
  try {
    const list = root.querySelectorAll(EDITABLE_SELECTOR)
    const out: Element[] = []
    list.forEach((el) => {
      if (shouldSkipElement(el, root)) return
      out.push(el)
    })
    return out
  } catch {
    return []
  }
}

export function extractPayload(el: Element): UniversalElementPayload {
  const cs = defaultView(el).getComputedStyle(el)
  const tag = el.tagName.toLowerCase()
  const bgImage = cs.backgroundImage && cs.backgroundImage !== 'none' ? cs.backgroundImage : undefined
  let text: string | undefined
  if (el instanceof HTMLImageElement) {
    /* image */
  } else if (el instanceof HTMLVideoElement) {
    /* video */
  } else {
    text = 'innerText' in el ? String((el as HTMLElement).innerText ?? '') : undefined
  }
  return {
    tag,
    text,
    styles: {
      backgroundColor: cs.backgroundColor,
      color: cs.color,
      opacity: cs.opacity,
      padding: `${cs.paddingTop} ${cs.paddingRight} ${cs.paddingBottom} ${cs.paddingLeft}`,
      margin: `${cs.marginTop} ${cs.marginRight} ${cs.marginBottom} ${cs.marginLeft}`,
      backgroundImage: bgImage,
    },
    media:
      el instanceof HTMLImageElement ? { src: el.currentSrc || el.src }
      : el instanceof HTMLVideoElement ? { src: el.currentSrc || el.src }
      : undefined,
  }
}

/** Map element rect through nested same-origin iframes into the top browsing context viewport. */
export function getBoundingRectInOuterViewport(el: HTMLElement): DOMRect {
  const r = el.getBoundingClientRect()
  let win: Window | null = el.ownerDocument.defaultView
  let frameEl = win?.frameElement as HTMLElement | null
  let x = r.left
  let y = r.top
  while (frameEl && win) {
    const fr = frameEl.getBoundingClientRect()
    x += fr.left
    y += fr.top
    win = frameEl.ownerDocument.defaultView
    frameEl = (win?.frameElement as HTMLElement | null) ?? null
  }
  return new DOMRect(x, y, r.width, r.height)
}

export function applyPayloadToElement(el: HTMLElement, p: UniversalElementPayload): void {
  try {
    if (p.text !== undefined && !(el instanceof HTMLImageElement) && !(el instanceof HTMLVideoElement)) {
      el.innerText = p.text
    }
    const s = p.styles
    if (s?.backgroundColor) el.style.backgroundColor = s.backgroundColor
    if (s?.color) el.style.color = s.color
    if (s?.opacity) el.style.opacity = s.opacity
    if (s?.padding) el.style.padding = s.padding
    if (s?.margin) el.style.margin = s.margin
    if (s?.backgroundImage && s.backgroundImage !== 'none') el.style.backgroundImage = s.backgroundImage
    const src = p.media?.src
    if (src) {
      if (el instanceof HTMLImageElement) el.src = src
      else if (el instanceof HTMLVideoElement) el.src = src
    }
  } catch {
    /* never break UI */
  }
}
