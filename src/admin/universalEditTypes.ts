/** Per-element payload stored under page_config.elements[id] */
export type UniversalElementPayload = {
  tag?: string
  text?: string
  styles?: {
    backgroundColor?: string
    color?: string
    opacity?: string
    padding?: string
    margin?: string
    backgroundImage?: string
  }
  media?: {
    src?: string
  }
}

export type UniversalEditedByPage = Record<string, Record<string, UniversalElementPayload>>
