import type { CmsEditableType } from './cmsUiPolicy'
import type { VisualElementEditorType } from './visualCms/visualElementTypes'
import { mergeBilingual, type BilingualOrString } from '../utils/bilingualText'
import type { MediaType } from '../types/media'

/** Stored under page_config.elements[id]. MongoDB is the source of truth; URLs come from S3 uploads. */
export type CmsMediaPayload = {
  /** Primary file URL (image/video/audio or background image URL). */
  src?: string
  /** Mongo / CMS canonical URL (prefer over src for playback). */
  url?: string
  /** S3 object key when known (library / upload). */
  s3Key?: string
  type?: MediaType | 'icon'
  /** Direct child `<video>` only — never inserts nodes. */
  backgroundVideoSrc?: string
  /** Button/link child `<img>` src. */
  iconSrc?: string
}

/** Per-element payload stored under page_config.elements[id] — UI presentation only. */
export type UniversalElementPayload = {
  /** Strict visual CMS family (optional; inferred when missing). */
  visualEditorType?: VisualElementEditorType
  cmsType?: CmsEditableType | string
  tag?: string
  /** Legacy: plain string treated as English-only; prefer `{ en, ur }`. */
  text?: BilingualOrString
  styles?: {
    backgroundColor?: string
    color?: string
    opacity?: string
    borderRadius?: string
    padding?: string
    margin?: string
    /** `null` clears background image layer (Mongo-driven empty state). */
    backgroundImage?: string | null
    /** Full CSS background shorthand (e.g. gradients). Applied after backgroundColor when present. */
    background?: string
    fontSize?: string
    fontWeight?: string
    fontFamily?: string
    fontStyle?: string
    textDecoration?: string
    textAlign?: string
    lineHeight?: string
    letterSpacing?: string
    textShadow?: string
    backdropFilter?: string
    border?: string
    width?: string
    height?: string
    boxShadow?: string
    /** Object-fit for strict `media` type (e.g. cover / contain). */
    objectFit?: string
  }
  /** `null` means media explicitly cleared (persisted in Mongo). */
  media?: CmsMediaPayload | null
  /** Embedded portal iframe: placeholder (EN/UR; legacy string = EN-only). */
  placeholder?: BilingualOrString
}

export type UniversalEditedByPage = Record<string, Record<string, UniversalElementPayload>>

/**
 * Merge a Mongo/API element with local draft overlay. Local wins for overlapping fields so
 * refetches never revert unsynced inline edits.
 */
export function mergeServerElementOverLocal(
  local: UniversalElementPayload | undefined,
  server: UniversalElementPayload,
): UniversalElementPayload {
  const L = local ?? {}
  return {
    visualEditorType: L.visualEditorType !== undefined ? L.visualEditorType : server.visualEditorType,
    cmsType: L.cmsType !== undefined ? L.cmsType : server.cmsType,
    tag: L.tag !== undefined ? L.tag : server.tag,
    text: L.text !== undefined ? mergeBilingual(L.text, server.text) : server.text,
    placeholder:
      L.placeholder !== undefined ? mergeBilingual(L.placeholder, server.placeholder) : server.placeholder,
    styles: { ...(server.styles ?? {}), ...(L.styles ?? {}) },
    media:
      L.media === null ?
        null
      : L.media !== undefined ?
        {
          ...((server.media && typeof server.media === 'object') ? server.media : {}),
          ...L.media,
        }
      : server.media,
  }
}

/** Full page map: server keys merged under local; ids only in local are kept. */
export function mergePageLocalWithServer(
  localMap: Record<string, UniversalElementPayload>,
  serverMap: Record<string, UniversalElementPayload>,
): Record<string, UniversalElementPayload> {
  const next: Record<string, UniversalElementPayload> = {}
  for (const [id, sp] of Object.entries(serverMap)) {
    next[id] = mergeServerElementOverLocal(localMap[id], sp)
  }
  for (const [id, lp] of Object.entries(localMap)) {
    if (next[id] === undefined) next[id] = lp
  }
  return next
}
