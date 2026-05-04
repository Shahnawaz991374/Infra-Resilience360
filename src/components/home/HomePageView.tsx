import { useEffect, useMemo, useState, type CSSProperties, type MouseEvent } from 'react'
import type { HomepageFooterConfig } from '../../types/homepageConfig'
import type { AppLocaleStrings } from '../../i18n/appLocale'
import type { Language, SectionKey } from '../../types/sectionKeys'
import type { RoleOption } from '../../constants/homepageGrid'
import type { HomeCardRow } from '../../utils/homepagePresentation'
import { CmsText } from '../cms/CmsText'
import { HomePageHomeBody } from './HomePageHomeBody'
import { NdmaAuthorityBadge } from './NdmaAuthorityBadge'
import { fixApiUrl } from '../../utils/fixApiUrl'
import { resolveShellVideoPoster } from '../../utils/shellHeroPoster'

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
  const shellBackgroundImage = useMemo(() => {
    const bg = homeShellMediaStyle?.backgroundImage
    if (typeof bg !== 'string') return ''
    const match = bg.match(/url\((['"]?)(.*?)\1\)/i)
    const extracted = match?.[2]?.trim() || ''
    return fixApiUrl(extracted) ?? extracted
  }, [homeShellMediaStyle])
  const shellHeroVideoPoster = useMemo(
    () => resolveShellVideoPoster(shellBackgroundImage),
    [shellBackgroundImage],
  )
  const shellBackgroundOverlayStyle = useMemo((): CSSProperties => {
    if (!homeShellMediaStyle) return {}
    const next: CSSProperties = { ...homeShellMediaStyle }
    delete next.backgroundImage
    delete next.backgroundSize
    delete next.backgroundPosition
    delete next.backgroundAttachment
    delete next.backgroundRepeat
    delete next.backdropFilter
    delete (next as { WebkitBackdropFilter?: string }).WebkitBackdropFilter
    delete next.filter
    return next
  }, [homeShellMediaStyle])
  const [shellBackgroundReady, setShellBackgroundReady] = useState(false)

  useEffect(() => {
    setShellBackgroundReady(false)
  }, [homeVideoSrc, shellBackgroundImage])

  return (
    <div
      dir={isUrdu ? 'rtl' : 'ltr'}
      className={`page-wrapper page-home ${homeVideoSrc || shellBackgroundImage ? 'has-dynamic-background' : 'no-dynamic-background'}`}
      onClick={shellOnClick}
    >
      <div className="background-layer" aria-hidden>
        {homeVideoSrc ?
          <video
            className="background-media background-video"
            poster={shellHeroVideoPoster}
            preload="metadata"
            muted
            playsInline
            loop
            autoPlay
            onCanPlay={() => setShellBackgroundReady(true)}
          >
            <source src={homeVideoSrc} />
            {t.videoUnsupported}
          </video>
        : null}
        {!homeVideoSrc && shellBackgroundImage ?
          <img
            className="background-media background-image"
            src={shellBackgroundImage}
            alt=""
            loading="eager"
            decoding="async"
            fetchPriority="high"
            width={1920}
            height={1080}
            onLoad={() => setShellBackgroundReady(true)}
            onError={() => setShellBackgroundReady(true)}
          />
        : null}
        <div className={`background-overlay ${shellBackgroundReady ? 'is-ready' : ''}`} style={shellBackgroundOverlayStyle} />
      </div>
      <div className="content-layer">
      <div
        className={`app-shell resilience-bg-shell home-shell ${isLightweight ? 'lightweight' : ''}`}
        style={{ ...homeShellThemeVars }}
      >

      <header className="navbar home-navbar">
        <div className="navbar-top">
          <div className="navbar-start">
            <div className="brand">
              <img
                src="/NDMA-logo.png"
                alt={t.ndmaLogoAlt}
                className="ndma-logo"
                width={120}
                height={48}
                decoding="async"
                fetchPriority="high"
              />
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
          </div>
          <div className="navbar-end">
            <div className="nav-controls nav-toolbar-controls" role="toolbar" aria-label={`${t.language}, ${t.navbarRole}, ${t.home}`}>
              <label htmlFor="toolbar-lang-select">
                <span className="nav-toolbar-label-text">{t.language}</span>
                <select
                  id="toolbar-lang-select"
                  value={language}
                  onChange={(event) => setLanguage(event.target.value as Language)}
                  aria-label={t.language}
                >
                  <option value="ur">{t.langOptionPkUrdu}</option>
                  <option value="en">{t.langOptionGbEnglish}</option>
                </select>
              </label>
              <label htmlFor="toolbar-role-select">
                <span className="nav-toolbar-label-text">{t.navbarRole}</span>
                <select
                  id="toolbar-role-select"
                  value={selectedRole}
                  onChange={(event) => setSelectedRole(event.target.value as RoleOption)}
                  aria-label={t.navbarRole}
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
          </div>
        </div>
      </header>

      <NdmaAuthorityBadge t={t} isUrdu={isUrdu} />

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
      </div>
    </div>
  )
}

/** Same component — alias for admin entry (`<Homepage isEditMode />`). */
export { HomePageView as Homepage }
