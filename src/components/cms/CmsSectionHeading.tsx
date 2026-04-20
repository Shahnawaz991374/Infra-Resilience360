import type { UniversalElementPayload } from '../../admin/universalEditTypes'
import { getCmsElement } from '../../utils/getCmsElement'
import { migrateToBilingual, resolveBilingual } from '../../utils/bilingualText'
import { mergeCms } from '../../utils/mergeCms'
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
  const defaultData: UniversalElementPayload = {
    text: migrateToBilingual(fallback),
  }
  const merged = mergeCms(defaultData, el)
  const text = resolveBilingual(merged.text, lang, fallback)
  return (
    <Comp
      className={className}
      dir={lang === 'ur' ? 'rtl' : 'ltr'}
      style={lang === 'ur' ? { direction: 'rtl', textAlign: 'right' } : undefined}
      data-cms-id={id}
    >
      {text}
    </Comp>
  )
}
