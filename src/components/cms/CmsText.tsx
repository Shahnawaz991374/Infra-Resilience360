import type { CSSProperties } from 'react'
import type { UniversalElementPayload } from '../../admin/universalEditTypes'
import { getCmsElement } from '../../utils/getCmsElement'
import { migrateToBilingual, resolveBilingual } from '../../utils/bilingualText'
import { mergeCms } from '../../utils/mergeCms'
import { usePageConfigElementsContext } from '../../context/PageConfigElementsContext'

const warnedMissingCmsTranslation = new Set<string>()

const emptyPayload: UniversalElementPayload = {
  text: migrateToBilingual(''),
  placeholder: migrateToBilingual(''),
}

/**
 * Binds Mongo `page_config.elements[id].text` for the active section (`PageConfigElementsProvider`).
 * No locale/static merge — text comes from Mongo only; while loading shows an ellipsis.
 */
export function CmsText({
  id,
  fallback: _unused,
  as: Comp = 'p',
  className,
  style,
  hideIfEmpty,
}: {
  id: string
  /** Kept for call-site compatibility; content is not read from this prop. */
  fallback?: string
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
  hideIfEmpty?: boolean
}) {
  const ctx = usePageConfigElementsContext()
  if (!ctx) return null
  if (ctx.loadStatus === 'loading') {
    return (
      <Comp className={className} style={style} aria-busy="true" data-cms-id={id}>
        …
      </Comp>
    )
  }
  if (ctx.loadStatus === 'error') {
    return (
      <Comp className={className} style={style} data-cms-error="1" data-cms-id={id}>
        —
      </Comp>
    )
  }
  const el = getCmsElement(ctx.elements, id)
  const lang = ctx.language
  const merged = mergeCms(emptyPayload, el)
  const text = resolveBilingual(merged.text, lang, '')
  const rtlStyle = lang === 'ur' ? ({ direction: 'rtl', textAlign: 'right' as const } satisfies CSSProperties) : undefined
  if (lang === 'ur') {
    const raw = migrateToBilingual(merged.text)
    if (!String(raw.ur || '').trim()) {
      const warningKey = `${id}:ur`
      if (!warnedMissingCmsTranslation.has(warningKey)) {
        warnedMissingCmsTranslation.add(warningKey)
        console.warn('Missing translation:', warningKey)
      }
    }
  }
  if (hideIfEmpty && !String(text).trim()) return null
  return (
    <Comp
      className={className}
      style={{ ...(style ?? {}), ...(rtlStyle ?? {}) }}
      dir={lang === 'ur' ? 'rtl' : 'ltr'}
      data-cms-id={id}
    >
      {text}
    </Comp>
  )
}
