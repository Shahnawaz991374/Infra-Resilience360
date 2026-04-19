import type { CmsEditableType } from './cmsUiPolicy'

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
    backgroundImage?: string
    /** Full CSS background shorthand (e.g. gradients). Applied after backgroundColor when present. */
    background?: string
    fontSize?: string
    fontWeight?: string
    width?: string
    height?: string
    boxShadow?: string
  }
  media?: {
    src?: string
    /** Existing direct child `<video>` only — never inserts nodes. */
    backgroundVideoSrc?: string
  }
}

export type UniversalEditedByPage = Record<string, Record<string, UniversalElementPayload>>
