import { type CSSProperties } from 'react'
import type { UniversalElementPayload } from '../../admin/universalEditTypes'
import type { HomepageFooterConfig } from '../../types/homepageConfig'
import type { AppLocaleStrings } from '../../i18n/appLocale'
import type { Language, SectionKey } from '../../types/sectionKeys'
import { homeCardMeta } from '../../constants/homepageGrid'
import type { HomeCardRow } from '../../utils/homepagePresentation'
import { migrateToBilingual, resolveBilingualPreferStaticForActiveLang } from '../../utils/bilingualText'
import { hexToRgba } from '../../utils/colorMix'
import { mergeCms } from '../../utils/mergeCms'
import { resolveSectionMediaUrl } from '../../utils/sectionMediaUrl'
import { getCmsElement } from '../../utils/getCmsElement'
import { usePageConfigElementsContext } from '../../context/PageConfigElementsContext'

function cardCmsId(key: SectionKey) {
  return `card.${key}` as const
}

function pickFooterLine(
  footer: HomepageFooterConfig | undefined,
  lang: Language,
  key: 'taglineBefore' | 'taglineStrong' | 'taglineAfter' | 'versionLine',
): string {
  const block = lang === 'ur' ? footer?.ur : footer?.en
  const v = block?.[key]?.trim()
  return v || ''
}

export type HomePageHomeBodyProps = {
  t: AppLocaleStrings
  homeCardRows: HomeCardRow[]
  navigateToSection: (key: SectionKey | null) => void
  /** Drives CMS text resolution for bilingual `page_config` payloads. */
  language?: Language
  /** Optional homepage-config footer overrides (Mongo). Empty → locale defaults. */
  footerCms?: HomepageFooterConfig
  editMode?: boolean
  onAdminCardClick?: (key: SectionKey, row: HomeCardRow, anchor: HTMLElement) => void
  onAdminFooterClick?: () => void
}

/** Home card grid + bottom strip only (used inside App shell when `activeSection === null`). */
export function HomePageHomeBody({
  t,
  homeCardRows,
  navigateToSection,
  language = 'en',
  footerCms,
  editMode,
  onAdminCardClick,
  onAdminFooterClick,
}: HomePageHomeBodyProps) {
  const ctx = usePageConfigElementsContext()
  const homepageElements = ctx?.elements ?? {}
  const isUrdu = language === 'ur'

  return (
    <>
      <section className="home-card-grid">
        {homeCardRows.map((row, cardIndex) => {
          const key = row.key
          const cmsId = cardCmsId(key)
          const cms = getCmsElement(homepageElements, cmsId)

          const baseTitle = row.customTitle ?? ''
          const baseSubtitle = row.customSubtitle ?? ''
          const defaultData: UniversalElementPayload = {
            text: migrateToBilingual(baseTitle),
            placeholder: migrateToBilingual(baseSubtitle),
          }
          const merged = mergeCms(defaultData, cms)
          const homeFb = t.homeCards[key]
          const title = resolveBilingualPreferStaticForActiveLang(merged.text, language, homeFb?.title ?? '')
          const subtitle = resolveBilingualPreferStaticForActiveLang(
            merged.placeholder,
            language,
            homeFb?.subtitle ?? '',
          )

          const cmsBgUrl = merged.media?.url || merged.media?.src
          const toneClass =
            row.customColor || row.customBgImage || cmsBgUrl ? '' : homeCardMeta[key].tone
          const tr = typeof row.transparency === 'number' ? row.transparency : 0.3
          const sizeClass =
            row.cardSize === 'small' ? 'home-card--sm' : row.cardSize === 'large' ? 'home-card--lg' : ''
          let cardStyle: CSSProperties | undefined
          if (row.customColor && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(row.customColor.trim())) {
            cardStyle = { background: hexToRgba(row.customColor.trim(), tr) }
          } else if (row.customColor) {
            cardStyle = { background: row.customColor, opacity: tr < 1 ? tr : undefined }
          } else {
            cardStyle = undefined
          }
          if (row.customBackgroundGradient) {
            cardStyle = { ...cardStyle, background: row.customBackgroundGradient }
          }
          if (row.customBgImage) {
            const mediaUrl = resolveSectionMediaUrl(row.customBgImage)
            const isVideo =
              /\.(mp4|webm|ogg)(\?|#|$)/i.test(mediaUrl) || /\/video\//i.test(mediaUrl)
            if (!isVideo) {
              cardStyle = {
                ...cardStyle,
                backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0.22), rgba(0,0,0,0.12)), url("${mediaUrl}")`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                backgroundRepeat: 'no-repeat',
              }
            }
          }
          if (typeof row.borderRadius === 'number' && row.borderRadius > 0) {
            cardStyle = { ...cardStyle, borderRadius: row.borderRadius }
          }
          if (row.customPadding) cardStyle = { ...cardStyle, padding: row.customPadding }
          if (row.customMargin) cardStyle = { ...cardStyle, margin: row.customMargin }
          if (row.customWidth) cardStyle = { ...cardStyle, width: row.customWidth }
          if (row.customHeight) cardStyle = { ...cardStyle, height: row.customHeight }
          if (row.customBorder) cardStyle = { ...cardStyle, border: row.customBorder }
          const hasInlineBgOverride = Boolean(row.customColor || row.customBackgroundGradient || row.customBgImage)
          if (row.shadowEnabled === false) {
            cardStyle = { ...cardStyle, boxShadow: 'none' }
          } else if (hasInlineBgOverride) {
            cardStyle = {
              ...cardStyle,
              boxShadow:
                (cardStyle as { boxShadow?: string })?.boxShadow ??
                '0 0 0 1px rgba(255, 255, 255, 0.14), 0 14px 40px rgba(2, 10, 35, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.18)',
            }
          }
          if (!editMode) {
            cardStyle = { ...cardStyle, animationDelay: `${Math.min(cardIndex, 14) * 52}ms` }
          }
          if (merged.styles && !hasInlineBgOverride) {
            const st = merged.styles
            if (toneClass) {
              // Do not let page_config solid fills override `.tone-*` gradients (common cause of flat gray tiles).
              const { background: _b, backgroundColor: _bc, backgroundImage: _bi, ...styleRest } = st
              cardStyle = {
                ...cardStyle,
                ...styleRest,
              }
            } else {
              cardStyle = {
                ...cardStyle,
                ...(st.background ? { background: st.background } : {}),
                ...(st.backgroundColor ? { backgroundColor: st.backgroundColor } : {}),
              }
            }
          }

          const rawIcon = row.customIcon
          const iconIsUrl =
            rawIcon &&
            (/^https?:\/\//i.test(rawIcon) || rawIcon.startsWith('/') || rawIcon.startsWith('data:'))
          const copyStyle: CSSProperties | undefined = {
            ...(row.customTextColor ? { color: row.customTextColor } : {}),
            ...(row.customTextAlign ? { textAlign: row.customTextAlign } : {}),
            ...(row.customFontFamily ? { fontFamily: row.customFontFamily } : {}),
          }
          const titleStyle: CSSProperties | undefined = {
            ...(isUrdu ? { textAlign: 'right' } : {}),
            ...(row.customFontSize ? { fontSize: row.customFontSize } : {}),
            ...(row.customFontWeight ? { fontWeight: row.customFontWeight } : {}),
            ...(row.customLineHeight ? { lineHeight: row.customLineHeight } : {}),
            ...(row.customLetterSpacing ? { letterSpacing: row.customLetterSpacing } : {}),
          }

          if (import.meta.env.DEV && cms) {
            console.info('[CMS] Home card (page_config):', cmsId, merged)
          }

          return (
            <button
              key={row.cardId || key}
              type="button"
              dir={isUrdu ? 'rtl' : 'ltr'}
              className={`home-card ${toneClass} ${sizeClass} ${hasInlineBgOverride ? 'home-card--cms-surface' : ''} ${editMode ? 'hp-edit-target' : 'home-card--enter'}`.trim()}
              style={cardStyle}
              data-hp-card={key}
              data-cms-id={cmsId}
              onClick={(e) => {
                if (editMode && onAdminCardClick) {
                  e.preventDefault()
                  e.stopPropagation()
                  onAdminCardClick(key, row, e.currentTarget)
                  return
                }
                e.stopPropagation()
                if (import.meta.env.DEV) {
                  console.log('[HomePageHomeBody] card navigate', { key, once: true })
                }
                if (key === 'riskMaps') {
                  navigateToSection('liveEarthquakeMap')
                  return
                }
                navigateToSection(key)
              }}
            >
              <>
                <span className="home-card-icon">
                  {iconIsUrl ?
                    <img src={resolveSectionMediaUrl(rawIcon)} alt="" className="home-card-icon-img" />
                  : (rawIcon || homeCardMeta[key].icon)}
                </span>
                <span className="home-card-copy" style={copyStyle}>
                  <strong
                    className={isUrdu ? 'home-card-title-ur' : undefined}
                    dir={isUrdu ? 'rtl' : 'ltr'}
                    style={titleStyle}
                  >
                    {title}
                  </strong>
                  <small
                    className={isUrdu ? 'home-card-subtitle-ur' : undefined}
                    dir={isUrdu ? 'rtl' : 'ltr'}
                    style={
                      row.customTextColor ?
                        { color: row.customTextColor, opacity: 0.88, ...(isUrdu ? { textAlign: 'right' } : {}) }
                      : isUrdu ?
                        { textAlign: 'right' }
                      : undefined
                    }
                  >
                    {subtitle}
                  </small>
                </span>
              </>
            </button>
          )
        })}
      </section>

      <section
        className={`home-bottom-strip${editMode ? ' hp-edit-target' : ''}`}
        role={editMode ? 'button' : undefined}
        tabIndex={editMode ? 0 : undefined}
        onClick={
          editMode && onAdminFooterClick ?
            (e) => {
              e.stopPropagation()
              onAdminFooterClick()
            }
          : undefined
        }
        onKeyDown={
          editMode && onAdminFooterClick ?
            (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onAdminFooterClick()
              }
            }
          : undefined
        }
      >
        <p>
          <span dir={isUrdu ? 'rtl' : 'ltr'} style={isUrdu ? { display: 'inline-block', textAlign: 'right' } : undefined}>
          {pickFooterLine(footerCms, language, 'taglineBefore')}{' '}
          <strong>{pickFooterLine(footerCms, language, 'taglineStrong')}</strong>{' '}
          {pickFooterLine(footerCms, language, 'taglineAfter')}
          </span>
        </p>
        <p dir={isUrdu ? 'rtl' : 'ltr'} style={{ margin: 0, fontSize: '0.82rem', opacity: 0.8, ...(isUrdu ? { textAlign: 'right' } : {}) }}>
          {pickFooterLine(footerCms, language, 'versionLine')}
        </p>
        <button
          type="button"
          onClick={(e) => {
            if (editMode) {
              e.preventDefault()
              e.stopPropagation()
            }
            navigateToSection('settings')
          }}
        >
          {t.sections.settings}
        </button>
      </section>
    </>
  )
}
