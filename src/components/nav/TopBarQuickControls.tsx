import { useEffect, useId, useRef, useState } from 'react'
import type { AppLocaleStrings } from '../../i18n/appLocale'
import type { Language } from '../../types/sectionKeys'
import { roleOptions } from '../../constants/homepageGrid'

export type ToolbarRole = (typeof roleOptions)[number]

export type TopBarQuickControlsProps = {
  t: AppLocaleStrings
  language: Language
  setLanguage: (value: Language) => void
  selectedRole: ToolbarRole
  setSelectedRole: (value: ToolbarRole) => void
  onNewInterface: () => void
  interfaceToggleLabel: string
  onHome: () => void
  homeLabel: string
  onSettings: () => void
  settingsLabel: string
}

export function TopBarQuickControls({
  t,
  language,
  setLanguage,
  selectedRole,
  setSelectedRole,
  onNewInterface,
  interfaceToggleLabel,
  onHome,
  homeLabel,
  onSettings,
  settingsLabel,
}: TopBarQuickControlsProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const shellRef = useRef<HTMLDivElement>(null)
  const drawerId = useId()

  useEffect(() => {
    if (!menuOpen) return
    const onPointerDown = (event: MouseEvent) => {
      if (shellRef.current && !shellRef.current.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen])

  const closeMenu = () => setMenuOpen(false)

  const runAndClose = (action: () => void) => {
    action()
    closeMenu()
  }

  return (
    <div
      ref={shellRef}
      className={`navbar-top-strip__menu nav-toolbar-menu nav-toolbar-shell${menuOpen ? ' is-open' : ''}`}
    >
      <button
        type="button"
        className="nav-toolbar-menu-trigger r360-nav-menu-trigger"
        aria-expanded={menuOpen}
        aria-controls={drawerId}
        aria-haspopup="dialog"
        aria-label="Menu"
        onClick={() => setMenuOpen((open) => !open)}
      >
        <span className="nav-toolbar-menu-trigger__icon" aria-hidden>
          ☰
        </span>
      </button>

      <div className="nav-toolbar-inline-controls r360-nav-toolbar-desktop" role="toolbar" aria-label="Top bar quick controls">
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
        className="r360-nav-drawer-backdrop"
        aria-hidden={!menuOpen}
        tabIndex={menuOpen ? 0 : -1}
        onClick={closeMenu}
      />

      <div
        id={drawerId}
        className="nav-toolbar-unified-card r360-topbar-popover r360-nav-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
      >
        <div className="r360-topbar-panel-body nav-toolbar-unified-controls nav-toolbar-menu-only-controls">
          <label className="nav-toolbar-field" htmlFor="toolbar-lang-select-drawer">
            <span className="nav-toolbar-label-text">{t.language}</span>
            <select
              id="toolbar-lang-select-drawer"
              value={language}
              onChange={(event) => setLanguage(event.target.value as Language)}
              aria-label={t.language}
            >
              <option value="ur">{t.langOptionPkUrdu}</option>
              <option value="en">{t.langOptionGbEnglish}</option>
            </select>
          </label>
          <label className="nav-toolbar-field" htmlFor="toolbar-role-select-drawer">
            <span className="nav-toolbar-label-text">{t.navbarRole}</span>
            <select
              id="toolbar-role-select-drawer"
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
            <button
              type="button"
              className="nav-toolbar-action"
              onClick={() => runAndClose(onNewInterface)}
            >
              {interfaceToggleLabel}
            </button>
          </div>
          <div className="nav-toolbar-field nav-toolbar-field--action">
            <button type="button" className="nav-toolbar-action" onClick={() => runAndClose(onSettings)}>
              {settingsLabel}
            </button>
          </div>
          <div className="nav-toolbar-field nav-toolbar-field--action">
            <button type="button" className="nav-toolbar-home-btn" onClick={() => runAndClose(onHome)}>
              {homeLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
