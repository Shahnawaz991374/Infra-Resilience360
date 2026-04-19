import type { CSSProperties } from 'react'
import type { AppLocaleStrings } from '../../i18n/appLocale'
import type { SectionKey } from '../../types/sectionKeys'
import { homeCardMeta } from '../../constants/homepageGrid'
import type { HomeCardRow } from '../../utils/homepagePresentation'
import { hexToRgba } from '../../utils/colorMix'
import { resolveSectionMediaUrl } from '../../utils/sectionMediaUrl'

export type HomePageHomeBodyProps = {
  t: AppLocaleStrings
  homeCardRows: HomeCardRow[]
  navigateToSection: (key: SectionKey | null) => void
  editMode?: boolean
  onAdminCardClick?: (key: SectionKey, row: HomeCardRow, anchor: HTMLElement) => void
  onAdminFooterClick?: () => void
}

/** Home card grid + bottom strip only (used inside App shell when `activeSection === null`). */
export function HomePageHomeBody({
  t,
  homeCardRows,
  navigateToSection,
  editMode,
  onAdminCardClick,
  onAdminFooterClick,
}: HomePageHomeBodyProps) {
  return (
    <>
      <section className="home-card-grid">
        {homeCardRows.map((row) => {
          const key = row.key
          const title = row.customTitle ?? t.homeCards[key].title
          const subtitle = row.customSubtitle ?? t.homeCards[key].subtitle
          const toneClass = row.customColor || row.customBgImage ? '' : homeCardMeta[key].tone
          const tr = typeof row.transparency === 'number' ? row.transparency : 1
          const sizeClass =
            row.cardSize === 'small' ? 'home-card--sm' : row.cardSize === 'large' ? 'home-card--lg' : ''
          let cardStyle: CSSProperties | undefined
          if (row.customBgImage) {
            const u = resolveSectionMediaUrl(row.customBgImage)
            cardStyle = {
              backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0.42), rgba(0,0,0,0.22)), url("${u}")`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }
          } else if (row.customColor && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(row.customColor.trim())) {
            cardStyle = { background: hexToRgba(row.customColor.trim(), tr) }
          } else if (row.customColor) {
            cardStyle = { background: row.customColor, opacity: tr < 1 ? tr : undefined }
          } else {
            cardStyle = undefined
          }
          if (typeof row.borderRadius === 'number' && row.borderRadius > 0) {
            cardStyle = { ...cardStyle, borderRadius: row.borderRadius }
          }
          if (row.shadowEnabled === false) {
            cardStyle = { ...cardStyle, boxShadow: 'none' }
          }
          const rawIcon = row.customIcon
          const iconIsUrl =
            rawIcon &&
            (/^https?:\/\//i.test(rawIcon) || rawIcon.startsWith('/') || rawIcon.startsWith('data:'))
          const copyStyle: CSSProperties | undefined = row.customTextColor ? { color: row.customTextColor } : undefined

          return (
            <button
              key={row.cardId || key}
              type="button"
              className={`home-card ${toneClass} ${sizeClass} ${editMode ? 'hp-edit-target' : ''}`.trim()}
              style={cardStyle}
              data-hp-card={key}
              onClick={(e) => {
                if (editMode && onAdminCardClick) {
                  e.preventDefault()
                  e.stopPropagation()
                  onAdminCardClick(key, row, e.currentTarget)
                  return
                }
                if (key === 'riskMaps') {
                  const liveAlertsUrl = `${import.meta.env.BASE_URL}live-earthquake-alerts.html`
                  window.open(liveAlertsUrl, '_blank', 'noopener,noreferrer')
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
                  <strong>{title}</strong>
                  <small
                    style={
                      row.customTextColor ? { color: row.customTextColor, opacity: 0.88 } : undefined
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
          {t.footerTaglineBefore} <strong>{t.footerTaglineStrong}</strong> {t.footerTaglineAfter}
        </p>
        <p style={{ margin: 0, fontSize: '0.82rem', opacity: 0.8 }}>
          {t.buildVersion}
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
