import type { EditorUiKind } from '../cmsEditorScope'

/**
 * Strict visual editor families (Webflow-style): each maps to an allowed-property schema.
 * Stored in Mongo as {@link UniversalElementPayload} plus optional `visualEditorType` for audits.
 */
export type VisualElementEditorType = 'button' | 'text' | 'section' | 'media'

export type VisualEditorInferenceInput = {
  uiKind: EditorUiKind
  cmsType: string
  isTagMedia: boolean
  isSectionLikeBackground: boolean
  isPortalFormField: boolean
}

export function inferVisualElementEditorType(input: VisualEditorInferenceInput): VisualElementEditorType {
  if (input.isTagMedia) return 'media'
  if (input.isSectionLikeBackground) return 'section'
  if (input.isPortalFormField) return 'text'
  if (input.uiKind === 'button') return 'button'
  if (input.uiKind === 'paragraph') return 'text'
  if (input.uiKind === 'media') return 'media'
  if (input.uiKind === 'footer' || input.uiKind === 'container') return 'section'
  return 'section'
}

export function visualEditorTypeLabel(t: VisualElementEditorType): string {
  switch (t) {
    case 'button':
      return 'Button (strict)'
    case 'text':
      return 'Text (strict)'
    case 'section':
      return 'Section background (strict)'
    case 'media':
      return 'Media (strict)'
    default:
      return 'Element'
  }
}
