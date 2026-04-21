import { canEditElementText, getCmsType, isPortalCmsInput } from './cmsUiPolicy'

export type EditorUiKind = 'button' | 'paragraph' | 'container' | 'media' | 'footer'

/** Single-element scoped UI: which controls to show for the clicked node only. */
export function getEditorUiKind(el: HTMLElement): EditorUiKind {
  if (isPortalCmsInput(el)) return 'paragraph'
  if (el.closest('footer')) return 'footer'
  const tag = el.tagName.toLowerCase()
  if (tag === 'img' || tag === 'video' || tag === 'audio' || tag === 'embed') return 'media'
  if (tag === 'button' || tag === 'a') return 'button'
  if (['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p'].includes(tag)) return 'paragraph'
  if (tag === 'span' && canEditElementText(el)) return 'paragraph'
  const cmsType = getCmsType(el)
  if (cmsType === 'text-static' && canEditElementText(el)) return 'paragraph'
  return 'container'
}

export const CMS_UPDATED_EVENT = 'cms-updated'
/** Fired before top-level admin sync to flush open editor draft state into shared CMS store. */
export const CMS_FLUSH_DRAFT_EVENT = 'cms-flush-draft'
