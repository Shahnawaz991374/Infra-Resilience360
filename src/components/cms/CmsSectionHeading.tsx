import type { UniversalElementPayload } from '../../admin/universalEditTypes'
import { getCmsElement } from '../../utils/getCmsElement'
import { migrateToBilingual, resolveBilingual } from '../../utils/bilingualText'
import { mergeCms } from '../../utils/mergeCms'
import { usePageConfigElementsContext } from '../../context/PageConfigElementsContext'

const emptyPayload: UniversalElementPayload = {
  text: migrateToBilingual(''),
}

/**
 * Section title from Mongo `page_config.elements[id].text` only (default id `mainTitle`).
 */
export function CmsSectionHeading({
  as: Comp = 'h2',
  id = 'mainTitle',
  fallback: _unused,
  className,
}: {
  as?: 'h2' | 'div' | 'span'
  id?: string
  /** Kept for call-site compatibility; content is not read from this prop. */
  fallback?: string
  className?: string
}) {
  const ctx = usePageConfigElementsContext()
  if (!ctx) return null
  if (ctx.loadStatus === 'loading') {
    return (
      <Comp className={className} aria-busy="true" data-cms-id={id}>
        …
      </Comp>
    )
  }
  if (ctx.loadStatus === 'error') {
    return (
      <Comp className={className} data-cms-error="1" data-cms-id={id}>
        —
      </Comp>
    )
  }
  const el = getCmsElement(ctx.elements, id)
  const lang = ctx.language
  const merged = mergeCms(emptyPayload, el)
  const text = resolveBilingual(merged.text, lang, '')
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
