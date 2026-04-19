import type { CSSProperties } from 'react'
import { getCmsElement } from '../../utils/getCmsElement'
import { resolveBilingual } from '../../utils/bilingualText'
import { usePageConfigElementsContext } from '../../context/PageConfigElementsContext'

/**
 * Binds Mongo `page_config.elements[id].text` for the active section (`usePageConfigElements` / provider).
 * Use stable ids (e.g. `sectionIntro`, `block.overviewTitle`) so admin saves match public hydration.
 */
export function CmsText({
  id,
  fallback,
  as: Comp = 'p',
  className,
  style,
  hideIfEmpty,
}: {
  id: string
  fallback: string
  as?:
    | 'p'
    | 'span'
    | 'div'
    | 'h1'
    | 'h2'
    | 'h3'
    | 'h4'
    | 'h5'
    | 'h6'
    | 'small'
    | 'strong'
    | 'label'
    | 'button'
  className?: string
  style?: CSSProperties
  /** When true, render nothing if CMS + fallback resolve to blank. */
  hideIfEmpty?: boolean
}) {
  const ctx = usePageConfigElementsContext()
  const el = getCmsElement(ctx?.elements, id)
  const lang = ctx?.language ?? 'en'
  const text = el?.text ? resolveBilingual(el.text, lang, fallback) : fallback
  if (hideIfEmpty && !String(text).trim()) return null
  return (
    <Comp className={className} style={style} data-cms-id={id}>
      {text}
    </Comp>
  )
}
