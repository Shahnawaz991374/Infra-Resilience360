import type { CmsEditableType } from './cmsUiPolicy'

/** Stored under page_config.elements[id]. MongoDB is the source of truth; URLs come from S3 uploads. */
export type CmsMediaPayload = {
  /** Primary file URL (image/video/audio or background image URL). */
  src?: string
  /** Alias for src (APIs may persist either). */
  url?: string
  type?: 'image' | 'video' | 'audio' | 'pdf' | 'icon'
  /** Direct child `<video>` only — never inserts nodes. */
  backgroundVideoSrc?: string
  /** Button/link child `<img>` src. */
  iconSrc?: string
}

/** Per-element payload stored under page_config.elements[id] — UI presentation only. */
export type UniversalElementPayload = {
  cmsType?: CmsEditableType | string
  tag?: string
  text?: string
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
    width?: string
    height?: string
    boxShadow?: string
  }
  /** `null` means media explicitly cleared (persisted in Mongo). */
  media?: CmsMediaPayload | null
}

export type UniversalEditedByPage = Record<string, Record<string, UniversalElementPayload>>
