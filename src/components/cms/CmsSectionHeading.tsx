import { getCmsElement } from '../../utils/getCmsElement'
import { resolveBilingual } from '../../utils/bilingualText'
import { usePageConfigElementsContext } from '../../context/PageConfigElementsContext'

/**
 * Section title with optional Mongo override for this page (`elements[id].text`).
 * Default element id `mainTitle` — one primary title per `page_config` document.
 */
export function CmsSectionHeading({
  as: Comp = 'h2',
  id = 'mainTitle',
  fallback,
  className,
}: {
  as?: 'h2' | 'div' | 'span'
  id?: string
  fallback: string
  className?: string
}) {
  const ctx = usePageConfigElementsContext()
  const el = getCmsElement(ctx?.elements, id)
  const lang = ctx?.language ?? 'en'
  const text = el?.text ? resolveBilingual(el.text, lang, fallback) : fallback
  return (
    <Comp className={className} data-cms-id={id}>
      {text}
    </Comp>
  )
}
