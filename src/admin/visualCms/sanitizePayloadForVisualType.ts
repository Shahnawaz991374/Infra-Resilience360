import type { VisualElementEditorType } from './visualElementTypes'
import type { CmsMediaPayload, UniversalElementPayload } from '../universalEditTypes'

const ALL_STYLE_KEYS = [
  'backgroundColor',
  'color',
  'fontSize',
  'objectFit',
  'opacity',
  'borderRadius',
  'padding',
  'margin',
  'backgroundImage',
  'background',
  'fontWeight',
  'fontFamily',
  'fontStyle',
  'textDecoration',
  'textAlign',
  'lineHeight',
  'letterSpacing',
  'textShadow',
  'backdropFilter',
  'border',
  'width',
  'height',
  'boxShadow',
] as const

function pickStyles(t: VisualElementEditorType, styles: UniversalElementPayload['styles'] | undefined) {
  if (!styles || typeof styles !== 'object') return undefined
  const s = { ...styles }
  const allow = new Set<string>()
  if (t === 'button') {
    ;['backgroundColor', 'color', 'fontSize'].forEach((k) => allow.add(k))
  } else if (t === 'text') {
    ;['color', 'fontSize'].forEach((k) => allow.add(k))
  } else if (t === 'section') {
    allow.add('backgroundColor')
  } else if (t === 'media') {
    allow.add('objectFit')
  }
  for (const k of ALL_STYLE_KEYS) {
    if (!allow.has(k)) {
      delete (s as Record<string, unknown>)[k]
    }
  }
  return Object.keys(s).length ? s : undefined
}

function pickMedia(t: VisualElementEditorType, media: UniversalElementPayload['media']) {
  if (t === 'text') {
    return undefined
  }
  if (t === 'button') {
    if (media === null) return null
    if (!media || typeof media !== 'object') return undefined
    const m = media as CmsMediaPayload
    const icon = m.iconSrc || m.url || m.src
    if (!icon) return undefined
    return {
      iconSrc: m.iconSrc ?? icon,
      url: m.url ?? m.iconSrc ?? icon,
      src: m.src ?? m.iconSrc ?? icon,
      type: 'image' as const,
      ...(m.s3Key ? { s3Key: m.s3Key } : {}),
    }
  }
  if (t === 'section') {
    return media === null ? null : media
  }
  if (t === 'media') {
    if (media === null) return null
    if (!media || typeof media !== 'object') return media
    const m = media as CmsMediaPayload
    const next: CmsMediaPayload = {
      type: m.type,
      url: m.url,
      src: m.src,
      s3Key: m.s3Key,
    }
    if (!next.url && !next.src && !next.s3Key && media !== null) return undefined
    return next
  }
  return media
}

export type SanitizeVisualOptions = {
  /** Portal inputs keep bilingual placeholder in `text` mode. */
  isPortalFormField?: boolean
}

/**
 * Merges patch over base, then drops properties not allowed for the strict visual type (validate before save).
 */
export function sanitizePayloadForVisualType(
  t: VisualElementEditorType,
  patch: UniversalElementPayload,
  base: UniversalElementPayload | null,
  opts?: SanitizeVisualOptions,
): UniversalElementPayload {
  const merged: UniversalElementPayload = {
    cmsType: patch.cmsType ?? base?.cmsType,
    tag: patch.tag ?? base?.tag,
    text: patch.text !== undefined ? patch.text : base?.text,
    placeholder: patch.placeholder !== undefined ? patch.placeholder : base?.placeholder,
    styles: { ...(base?.styles ?? {}), ...(patch.styles ?? {}) },
    media: patch.media !== undefined ? patch.media : base?.media,
  }

  const styles = pickStyles(t, merged.styles)

  const out: UniversalElementPayload = {
    visualEditorType: t,
    cmsType: merged.cmsType,
    tag: merged.tag,
    ...(styles ? { styles } : {}),
  }

  const media = pickMedia(t, merged.media)
  if (media !== undefined) out.media = media

  if ((t === 'button' || t === 'text') && merged.text !== undefined) {
    out.text = merged.text
  }
  if (opts?.isPortalFormField && merged.placeholder !== undefined) {
    out.placeholder = merged.placeholder
  }

  return out
}
