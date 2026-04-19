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
  }
  media?: {
    src?: string
  }
}

export type UniversalEditedByPage = Record<string, Record<string, UniversalElementPayload>>
