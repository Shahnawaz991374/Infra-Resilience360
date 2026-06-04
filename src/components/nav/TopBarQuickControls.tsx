import type { RefObject } from 'react'
import type { AppLocaleStrings } from '../../i18n/appLocale'
import type { Language } from '../../types/sectionKeys'
import { roleOptions } from '../../constants/homepageGrid'

export type ToolbarRole = (typeof roleOptions)[number]

export type TopBarQuickControlsProps = {
  shellRef: RefObject<HTMLDivElement | null>
  t: AppLocaleStrings
  language: Language
  setLanguage: (value: Language) => void
  selectedRole: ToolbarRole
  setSelectedRole: (value: ToolbarRole) => void
  isMenuOpen: boolean
  onToggleMenu: () => void
  onNewInterface: () => void
  interfaceToggleLabel: string
  onHome: () => void
  homeLabel: string
}

export function TopBarQuickControls({
  shellRef,
  t,
  language,
  setLanguage,
  selectedRole,
  setSelectedRole,
  isMenuOpen,
  onToggleMenu,
  onNewInterface,
  interfaceToggleLabel,
  onHome,
  homeLabel,
}: TopBarQuickControlsProps) {
  return (
    <div
      ref={shellRef}
      className={`navbar-top-strip__menu nav-toolbar-menu nav-toolbar-shell ${isMenuOpen ? 'is-open' : ''}`}
    >
      <div className="nav-toolbar-inline-controls" role="toolbar" aria-label="Top bar quick controls">
        <label className="nav-toolbar-field nav-toolbar-field--inline" htmlFor="toolbar-lang-select-inline">
          <span className="nav-toolbar-label-text">{t.language}</span>
          <select
            id="toolbar-lang-select-inline"
            value={language}
            onChange={(event) => setLanguage(event.target.value as Language)}
            aria-label={t.language}
          >
            <option value="ur">{t.langOptionPkUrdu}</option>
            <option value="en">{t.langOptionGbEnglish}</option>
          </select>
        </label>
        <label className="nav-toolbar-field nav-toolbar-field--inline" htmlFor="toolbar-role-select-inline">
          <span className="nav-toolbar-label-text">{t.navbarRole}</span>
          <select
            id="toolbar-role-select-inline"
            value={selectedRole}
            onChange={(event) => setSelectedRole(event.target.value as ToolbarRole)}
            aria-label={t.navbarRole}
          >
            {roleOptions.map((role) => (
              <option key={role} value={role}>
                {t.roles[role]}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="nav-toolbar-action nav-toolbar-action--inline" onClick={onNewInterface}>
          {interfaceToggleLabel}
        </button>
        <button type="button" className="nav-toolbar-home-btn" onClick={onHome}>
          {homeLabel}
        </button>
      </div>
      <button
        type="button"
        className={`nav-toolbar-menu-trigger ${isMenuOpen ? 'is-open' : ''}`}
        aria-expanded={isMenuOpen}
        aria-controls="r360-topbar-quick-controls"
        aria-label={isMenuOpen ? 'Close top bar controls' : 'Open top bar controls'}
        onClick={onToggleMenu}
      >
        <span className="nav-toolbar-menu-trigger__icon" aria-hidden="true">
          ☰
        </span>
      </button>
      <div
        id="r360-topbar-quick-controls"
        className="nav-toolbar-unified-card r360-topbar-popover"
        role="region"
        aria-label="Top bar menu"
      >
        <div className="r360-topbar-panel-body nav-toolbar-unified-controls nav-toolbar-menu-only-controls">
          <label className="nav-toolbar-field" htmlFor="toolbar-lang-select-main">
            <span className="nav-toolbar-label-text">{t.language}</span>
            <select
              id="toolbar-lang-select-main"
              value={language}
              onChange={(event) => setLanguage(event.target.value as Language)}
              aria-label={t.language}
            >
              <option value="ur">{t.langOptionPkUrdu}</option>
              <option value="en">{t.langOptionGbEnglish}</option>
            </select>
          </label>
          <label className="nav-toolbar-field" htmlFor="toolbar-role-select-main">
            <span className="nav-toolbar-label-text">{t.navbarRole}</span>
            <select
              id="toolbar-role-select-main"
              value={selectedRole}
              onChange={(event) => setSelectedRole(event.target.value as ToolbarRole)}
              aria-label={t.navbarRole}
            >
              {roleOptions.map((role) => (
                <option key={role} value={role}>
                  {t.roles[role]}
                </option>
              ))}
            </select>
          </label>
          <div className="nav-toolbar-field nav-toolbar-field--action">
            <button type="button" className="nav-toolbar-action" onClick={onNewInterface}>
              {interfaceToggleLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
