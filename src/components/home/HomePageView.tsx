import type { CSSProperties, MouseEvent } from 'react'
import type { HomepageFooterConfig } from '../../types/homepageConfig'
import type { AppLocaleStrings } from '../../i18n/appLocale'
import type { Language, SectionKey } from '../../types/sectionKeys'
import type { RoleOption } from '../../constants/homepageGrid'
import type { HomeCardRow } from '../../utils/homepagePresentation'
import { CmsText } from '../cms/CmsText'
import { HomePageHomeBody } from './HomePageHomeBody'

export type HomePageViewProps = {
  language: Language
  setLanguage: (l: Language) => void
  selectedRole: RoleOption
  setSelectedRole: (r: RoleOption) => void
  roleOptions: readonly RoleOption[]
  isUrdu: boolean
  t: AppLocaleStrings
  homeShellMediaStyle: CSSProperties | undefined
  homeShellThemeVars: CSSProperties | undefined
  homeVideoSrc: string
  homeHeroTitleDisplay: string
  homeHeroSubtitleDisplay: string
  homeHeroColorStyle: CSSProperties | undefined
  homeCardRows: HomeCardRow[]
  /** Optional footer copy from homepage-config (Mongo). */
  footerCms?: HomepageFooterConfig
  isLightweight: boolean
  navigateToSection: (key: SectionKey | null) => void
  /** Inline editing affordances (admin homepage editor only). */
  editMode?: boolean
  /** Alias for `editMode` — admin editor passes true while public app omits both. */
  isEditMode?: boolean
  onAdminHeroClick?: () => void
  onAdminFooterClick?: () => void
  onAdminBackgroundClick?: () => void
  onAdminCardClick?: (key: SectionKey, row: HomeCardRow, anchor: HTMLElement) => void
}

/**
 * Full home shell used by the Homepage WYSIWYG admin entry only (matches user home layout).
 */
export function HomePageView({
  language,
  setLanguage,
  selectedRole,
  setSelectedRole,
  roleOptions,
  isUrdu,
  t,
  homeShellMediaStyle,
  homeShellThemeVars,
  homeVideoSrc,
  homeHeroTitleDisplay,
  homeHeroSubtitleDisplay,
  homeHeroColorStyle,
  homeCardRows,
  footerCms,
  isLightweight,
  navigateToSection,
  editMode,
  isEditMode,
  onAdminHeroClick,
  onAdminFooterClick,
  onAdminBackgroundClick,
  onAdminCardClick,
}: HomePageViewProps) {
  const adminEdit = Boolean(editMode ?? isEditMode)
  const shellOnClick =
    adminEdit && onAdminBackgroundClick ?
      (e: MouseEvent<HTMLDivElement>) => {
        if (e.target === e.currentTarget) onAdminBackgroundClick()
      }
    : undefined

  return (
    <div
      dir={isUrdu ? 'rtl' : 'ltr'}
      className={`app-shell resilience-bg-shell home-shell ${isLightweight ? 'lightweight' : ''} ${homeVideoSrc ? 'home-over-video' : ''}`}
      style={{ ...homeShellMediaStyle, ...homeShellThemeVars }}
      onClick={shellOnClick}
    >
      {homeVideoSrc ?
        <video
          className="home-bg-video"
          src={homeVideoSrc}
          preload="metadata"
          muted
          playsInline
          loop
          autoPlay
          aria-hidden
          onClick={
            adminEdit && onAdminBackgroundClick ?
              (e) => {
                e.stopPropagation()
                onAdminBackgroundClick()
              }
            : undefined
          }
        />
      : null}

      <header className="navbar home-navbar">
        <div className="brand">
          <img src="/NDMA-logo.png" alt={t.ndmaLogoAlt} className="ndma-logo" />
          <div className="logo-badge">{t.logoText}</div>
          <div
            className={`hero-title-wrap${adminEdit ? ' hp-edit-target' : ''}`}
            role={adminEdit ? 'button' : undefined}
            tabIndex={adminEdit ? 0 : undefined}
            onClick={
              adminEdit && onAdminHeroClick ?
                (e) => {
                  e.stopPropagation()
                  onAdminHeroClick()
                }
              : undefined
            }
            onKeyDown={
              adminEdit && onAdminHeroClick ?
                (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onAdminHeroClick()
                  }
                }
              : undefined
            }
          >
            <h1 className="hero-title" dir={isUrdu ? 'rtl' : 'ltr'} style={homeHeroColorStyle}>
              <CmsText as="span" id="hero.title" fallback={homeHeroTitleDisplay} />
            </h1>
            <p className="hero-subtitle" style={homeHeroColorStyle}>
              <CmsText as="span" id="hero.subtitle" fallback={homeHeroSubtitleDisplay} />
            </p>
          </div>
        </div>
        <div className="nav-controls">
          <label>
            {t.language}
            <select value={language} onChange={(event) => setLanguage(event.target.value as Language)}>
              <option value="ur">{t.langOptionPkUrdu}</option>
              <option value="en">{t.langOptionGbEnglish}</option>
            </select>
          </label>
          <label>
            {t.navbarRole}
            <select
              value={selectedRole}
              onChange={(event) => setSelectedRole(event.target.value as RoleOption)}
            >
              {roleOptions.map((role) => (
                <option key={role} value={role}>
                  {t.roles[role as keyof typeof t.roles]}
                </option>
              ))}
            </select>
          </label>
          <button type="button" onClick={() => navigateToSection(null)}>
            {t.pakistanHome}
          </button>
        </div>
      </header>

      <main>
        <HomePageHomeBody
          t={t}
          language={language}
          homeCardRows={homeCardRows}
          footerCms={footerCms}
          navigateToSection={navigateToSection}
          editMode={adminEdit}
          onAdminCardClick={onAdminCardClick}
          onAdminFooterClick={onAdminFooterClick}
        />
      </main>
    </div>
  )
}

/** Same component — alias for admin entry (`<Homepage isEditMode />`). */
export { HomePageView as Homepage }
