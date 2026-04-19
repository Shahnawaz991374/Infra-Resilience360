import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { appLocale } from '../../i18n/appLocale'
import type { Language, SectionKey } from '../../types/sectionKeys'
import type { HomepageConfigCard, HomepageConfigPayload } from '../../types/homepageConfig'
import { fetchHomepageConfig } from '../../services/homepageConfig'
import {
  HOMEPAGE_FIXED_CARD_ROUTE_ORDER,
  mergeHomepagePublicPayload,
  normalizeHomepageCardRoute,
} from '../../utils/homepageConfigMerge'
import { computeHomePresentation, type HomeCardRow } from '../../utils/homepagePresentation'
import { roleOptions, type RoleOption } from '../../constants/homepageGrid'
import { HomePageView } from '../../components/home/HomePageView'
import { buildApiTargets } from '../../services/apiBase'
import { AdminEditWrapper } from './AdminEditWrapper'

type EditTarget =
  | { kind: 'hero' }
  | { kind: 'page' }
  | { kind: 'footer' }
  | { kind: 'card'; route: SectionKey }

function pickCard(cfg: HomepageConfigPayload, route: string): HomepageConfigCard | undefined {
  const r = normalizeHomepageCardRoute(route)
  return cfg.cards.find((c) => normalizeHomepageCardRoute(c.route) === r)
}

async function postHomepageForm(fd: FormData): Promise<HomepageConfigPayload> {
  let lastErr = 'Save failed'
  for (const base of buildApiTargets('/api/admin/homepage-config')) {
    try {
      const res = await fetch(base, { method: 'POST', body: fd, credentials: 'include' })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        lastErr = typeof j.error === 'string' ? j.error : lastErr
        continue
      }
      const data = (await res.json()) as Record<string, unknown>
      return mergeHomepagePublicPayload(data)
    } catch (e) {
      lastErr = e instanceof Error ? e.message : lastErr
    }
  }
  throw new Error(lastErr)
}

export function HomepageWysiwygApp() {
  const [language, setLanguage] = useState<Language>('en')
  const [selectedRole, setSelectedRole] = useState<RoleOption>('Admin (Full Access)')
  const [cfg, setCfg] = useState<HomepageConfigPayload>(() => mergeHomepagePublicPayload(null))
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState('')
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null)
  const [popPos, setPopPos] = useState<{ left: number; top: number }>({ left: 16, top: 72 })
  const popAnchorRef = useRef<HTMLElement | null>(null)

  const t = appLocale[language]

  const reload = useCallback(async () => {
    setLoading(true)
    try {
      const data = await fetchHomepageConfig()
      setCfg(data)
    } catch {
      setCfg(mergeHomepagePublicPayload(null))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  useEffect(() => {
    const ch = new BroadcastChannel('r360-homepage')
    ch.onmessage = () => void reload()
    return () => ch.close()
  }, [reload])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditTarget(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const presentation = useMemo(
    () =>
      computeHomePresentation({
        homepageConfig: cfg,
        selectedRole,
        language,
        t,
        isHomeView: true,
      }),
    [cfg, selectedRole, language, t],
  )

  const positionNear = useCallback((el: HTMLElement | null) => {
    if (!el) return
    const r = el.getBoundingClientRect()
    const pad = 8
    let left = r.left
    let top = r.bottom + pad
    const w = 360
    if (left + w > window.innerWidth - 12) left = Math.max(8, window.innerWidth - w - 12)
    if (top + 400 > window.innerHeight) top = Math.max(8, r.top - pad - 320)
    setPopPos({ left, top })
    popAnchorRef.current = el
  }, [])

  useEffect(() => {
    if (!editTarget) return
    positionNear(popAnchorRef.current)
  }, [editTarget, positionNear])

  const updateCfg = useCallback((patch: Partial<HomepageConfigPayload>) => {
    setCfg((prev) => ({ ...prev, ...patch }))
  }, [])

  const patchCard = useCallback((route: string, patch: Partial<HomepageConfigCard>) => {
    const r = normalizeHomepageCardRoute(route)
    setCfg((prev) => ({
      ...prev,
      cards: prev.cards.map((c) =>
        normalizeHomepageCardRoute(c.route) === r ? { ...c, ...patch } : c,
      ),
    }))
  }, [])

  const navigateToSection = useCallback((_key: SectionKey | null) => {
    /* Editor shell: navigation disabled */
  }, [])

  const openHero = useCallback(() => setEditTarget({ kind: 'hero' }), [])
  const openPage = useCallback(() => setEditTarget({ kind: 'page' }), [])
  const openFooter = useCallback(() => setEditTarget({ kind: 'footer' }), [])
  const openCard = useCallback((key: SectionKey, _row: HomeCardRow, anchor: HTMLElement) => {
    positionNear(anchor)
    setEditTarget({ kind: 'card', route: key })
  }, [positionNear])

  const saveAll = useCallback(async () => {
    setSaving(true)
    setToast('')
    try {
      const fd = new FormData()
      fd.append(
        'config',
        JSON.stringify({
          backgroundImage: cfg.backgroundImage || '',
          backgroundVideo: cfg.backgroundVideo || '',
          isVideoEnabled: cfg.isVideoEnabled,
          colors: cfg.colors,
          text: cfg.text,
          hero: { title: cfg.text.title, subtitle: cfg.text.subtitle },
          cards: HOMEPAGE_FIXED_CARD_ROUTE_ORDER.map((route) => {
            const c =
              cfg.cards.find((x) => normalizeHomepageCardRoute(x.route) === route) ||
              ({
                id: route,
                route,
                title: '',
                subtitle: '',
                color: '',
                icon: '',
                textColor: '',
                backgroundImage: '',
                transparency: 1,
                size: 'medium' as const,
                shadow: true,
                enabled: true,
              } as HomepageConfigCard)
            return {
              id: c.id || route,
              title: c.title,
              subtitle: c.subtitle,
              route: c.route,
              color: c.color,
              textColor: c.textColor,
              backgroundImage: c.backgroundImage,
              icon: c.icon,
              transparency: c.transparency,
              size: c.size,
              borderRadius: c.borderRadius,
              shadow: c.shadow,
              enabled: c.enabled,
            }
          }),
        }),
      )
      const next = await postHomepageForm(fd)
      setCfg(next)
      setToast('Saved successfully')
      try {
        const ch = new BroadcastChannel('r360-homepage')
        ch.postMessage({ type: 'updated' })
        ch.close()
      } catch {
        /* */
      }
      void fetchHomepageConfig().then(setCfg).catch(() => {})
    } catch (e) {
      setToast(e instanceof Error ? e.message : 'Save failed')
    } finally {
      setSaving(false)
      setTimeout(() => setToast(''), 4000)
    }
  }, [cfg])

  const cardForEdit = editTarget?.kind === 'card' ? pickCard(cfg, editTarget.route) : undefined

  return (
    <div className="hp-wysiwyg-root">
      <div className="hp-wysiwyg-toolbar">
        <div className="hp-wysiwyg-toolbar-lead">
          <strong>Homepage editor</strong>
          <span className="muted" style={{ opacity: 0.85 }}>
            Click hero, background, cards, or footer strip to edit
          </span>
        </div>
        <label>
          Language
          <select value={language} onChange={(e) => setLanguage(e.target.value as Language)}>
            <option value="en">English</option>
            <option value="ur">Urdu</option>
          </select>
        </label>
        <label>
          Preview role
          <select value={selectedRole} onChange={(e) => setSelectedRole(e.target.value as RoleOption)}>
            {roleOptions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
        <div className="hp-wysiwyg-toolbar-actions">
          <button type="button" className="secondary" disabled={loading} onClick={() => void reload()}>
            Reload
          </button>
          <button type="button" disabled={saving || loading} onClick={() => void saveAll()}>
            {saving ? 'Saving…' : 'Save homepage'}
          </button>
          {toast ? <span style={{ color: toast.includes('fail') ? '#f88' : '#8f8' }}>{toast}</span> : null}
        </div>
      </div>

      <div className="hp-wysiwyg-canvas">
        {loading ?
          <p style={{ padding: 24, color: '#e8eef5' }}>Loading…</p>
        : <AdminEditWrapper isEditMode>
            <HomePageView
              language={language}
              setLanguage={setLanguage}
              selectedRole={selectedRole}
              setSelectedRole={setSelectedRole}
              roleOptions={roleOptions}
              isUrdu={language === 'ur'}
              t={t}
              homeShellMediaStyle={presentation.homeShellMediaStyle}
              homeShellThemeVars={presentation.homeShellThemeVars}
              homeVideoSrc={presentation.homeVideoSrc}
              homeHeroTitleDisplay={presentation.homeHeroTitleDisplay}
              homeHeroSubtitleDisplay={presentation.homeHeroSubtitleDisplay}
              homeHeroColorStyle={presentation.homeHeroColorStyle}
              homeCardRows={presentation.homeCardRows}
              isLightweight={false}
              navigateToSection={navigateToSection}
              isEditMode
              onAdminHeroClick={openHero}
              onAdminFooterClick={openFooter}
              onAdminBackgroundClick={openPage}
              onAdminCardClick={openCard}
            />
          </AdminEditWrapper>
        }
      </div>

      {editTarget && createPortal(
        <div
          className="hp-wysiwyg-pop"
          style={{ left: popPos.left, top: popPos.top }}
          role="dialog"
          aria-label="Edit"
        >
          {editTarget.kind === 'hero' && (
            <>
              <h4>Hero text</h4>
              <label>
                Title
                <input
                  type="text"
                  value={cfg.text.title}
                  onChange={(e) =>
                    updateCfg({ text: { ...cfg.text, title: e.target.value }, hero: { ...cfg.hero, title: e.target.value } })
                  }
                />
              </label>
              <label>
                Subtitle
                <input
                  type="text"
                  value={cfg.text.subtitle}
                  onChange={(e) =>
                    updateCfg({ text: { ...cfg.text, subtitle: e.target.value }, hero: { ...cfg.hero, subtitle: e.target.value } })
                  }
                />
              </label>
              <label>
                Text color
                <input
                  type="color"
                  value={/^#/.test(cfg.colors.text) ? cfg.colors.text : '#0b1a2b'}
                  onChange={(e) => updateCfg({ colors: { ...cfg.colors, text: e.target.value } })}
                />
              </label>
            </>
          )}

          {editTarget.kind === 'page' && (
            <>
              <h4>Page background</h4>
              <label className="switch-row">
                <span>Use video background</span>
                <input
                  type="checkbox"
                  checked={cfg.isVideoEnabled}
                  onChange={(e) => updateCfg({ isVideoEnabled: e.target.checked })}
                />
              </label>
              <label>
                Background image URL
                <input
                  type="text"
                  value={cfg.backgroundImage}
                  onChange={(e) => updateCfg({ backgroundImage: e.target.value })}
                  placeholder="URL or path"
                />
              </label>
              <label>
                Background video URL
                <input
                  type="text"
                  value={cfg.backgroundVideo}
                  onChange={(e) => updateCfg({ backgroundVideo: e.target.value })}
                  placeholder="URL or path"
                />
              </label>
              <label>
                Primary (theme)
                <input
                  type="color"
                  value={/^#/.test(cfg.colors.primary) ? cfg.colors.primary : '#005f73'}
                  onChange={(e) => updateCfg({ colors: { ...cfg.colors, primary: e.target.value } })}
                />
              </label>
              <label>
                Secondary (theme)
                <input
                  type="color"
                  value={/^#/.test(cfg.colors.secondary) ? cfg.colors.secondary : '#0a9396'}
                  onChange={(e) => updateCfg({ colors: { ...cfg.colors, secondary: e.target.value } })}
                />
              </label>
              <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>
                Large uploads use Save homepage from the toolbar (multipart) in a future iteration; URLs apply immediately in preview.
              </p>
            </>
          )}

          {editTarget.kind === 'footer' && (
            <>
              <h4>Footer</h4>
              <p style={{ fontSize: 13, margin: 0 }}>
                Tagline and version text come from locale files for each language. Use the main app i18n to change them.
              </p>
            </>
          )}

          {editTarget.kind === 'card' && cardForEdit && (
            <>
              <h4>Card · {editTarget.route}</h4>
              <label>
                Title
                <input
                  type="text"
                  value={cardForEdit.title}
                  onChange={(e) => patchCard(editTarget.route, { title: e.target.value })}
                />
              </label>
              <label>
                Subtitle
                <input
                  type="text"
                  value={cardForEdit.subtitle}
                  onChange={(e) => patchCard(editTarget.route, { subtitle: e.target.value })}
                />
              </label>
              <label>
                Background color
                <input
                  type="color"
                  value={/^#/.test(cardForEdit.color) ? cardForEdit.color : '#005f73'}
                  onChange={(e) => patchCard(editTarget.route, { color: e.target.value })}
                />
              </label>
              <label>
                Text color
                <input
                  type="text"
                  value={cardForEdit.textColor}
                  onChange={(e) => patchCard(editTarget.route, { textColor: e.target.value })}
                  placeholder="#ffffff"
                />
              </label>
              <label>
                Transparency ({Math.round((cardForEdit.transparency ?? 1) * 100)}%)
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round((cardForEdit.transparency ?? 1) * 100)}
                  onChange={(e) =>
                    patchCard(editTarget.route, {
                      transparency: Math.min(1, Math.max(0, Number(e.target.value) / 100)),
                    })
                  }
                />
              </label>
              <label>
                Size
                <select
                  value={cardForEdit.size}
                  onChange={(e) =>
                    patchCard(editTarget.route, {
                      size: e.target.value as 'small' | 'medium' | 'large',
                    })
                  }
                >
                  <option value="small">Small</option>
                  <option value="medium">Medium</option>
                  <option value="large">Large</option>
                </select>
              </label>
              <label className="switch-row">
                <span>Enabled</span>
                <input
                  type="checkbox"
                  checked={cardForEdit.enabled !== false}
                  onChange={(e) => patchCard(editTarget.route, { enabled: e.target.checked })}
                />
              </label>
              <label>
                Icon (emoji or image URL)
                <input
                  type="text"
                  value={cardForEdit.icon}
                  onChange={(e) => patchCard(editTarget.route, { icon: e.target.value })}
                />
              </label>
              <label>
                Card background image URL
                <input
                  type="text"
                  value={cardForEdit.backgroundImage}
                  onChange={(e) => patchCard(editTarget.route, { backgroundImage: e.target.value })}
                />
              </label>
            </>
          )}

          <button type="button" className="secondary" style={{ marginTop: 12, width: '100%' }} onClick={() => setEditTarget(null)}>
            Close
          </button>
        </div>,
        document.body,
      )}
    </div>
  )
}
