import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { PageConfigElementsProvider } from '../../context/PageConfigElementsContext'
import { usePageConfigElements } from '../../hooks/usePageConfigElements'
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
import { Homepage } from '../../components/home/HomePageView'
import { sameOriginApiBase } from '../../services/cmsApiOrigin'
import { ADMIN_API_KEY } from '../../services/adminApi'
import { CMS_UPDATED_EVENT } from '../cmsEditorScope'
import { AdminEditWrapper } from './AdminEditWrapper'
import { HomepageEditPopoverContent } from './homepageEditPopoverContent'
import { DEFAULT_SHELL_LOGO_URL, fetchGlobalShellConfig } from '../../services/globalShellConfig'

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
  const url = `${sameOriginApiBase()}/api/admin/homepage-config`
  try {
    const res = await fetch(url, {
      method: 'POST',
      body: fd,
      credentials: 'include',
      headers: { 'x-admin-key': ADMIN_API_KEY },
    })
    if (!res.ok) {
      const j = await res.json().catch(() => ({}))
      const msg = typeof j.error === 'string' ? j.error : 'Save failed'
      throw new Error(msg)
    }
    const data = (await res.json()) as Record<string, unknown>
    return mergeHomepagePublicPayload(data)
  } catch (e) {
    if (e instanceof Error) throw e
    throw new Error('Save failed')
  }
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
  const [pendingBgImage, setPendingBgImage] = useState<File | null>(null)
  const [pendingBgVideo, setPendingBgVideo] = useState<File | null>(null)
  const [pendingCardIconByIndex, setPendingCardIconByIndex] = useState<Record<number, File>>({})
  const [pendingCardBgByIndex, setPendingCardBgByIndex] = useState<Record<number, File>>({})
  const [logoUrl, setLogoUrl] = useState(DEFAULT_SHELL_LOGO_URL)

  const t = appLocale[language]

  const {
    elements: homepagePageConfigElements,
    reload: reloadHomepagePageConfig,
    loadStatus: homepagePageConfigLoadStatus,
    loadError: homepagePageConfigLoadError,
  } = usePageConfigElements('homepage')
  const homepagePageConfigBundle = useMemo(
    () => ({
      pageSlug: 'homepage' as const,
      elements: homepagePageConfigElements,
      reload: reloadHomepagePageConfig,
      language,
      loadStatus: homepagePageConfigLoadStatus,
      loadError: homepagePageConfigLoadError,
    }),
    [
      homepagePageConfigElements,
      reloadHomepagePageConfig,
      language,
      homepagePageConfigLoadStatus,
      homepagePageConfigLoadError,
    ],
  )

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
    let isMounted = true
    void fetchGlobalShellConfig()
      .then((cfg) => {
        if (!isMounted) return
        const next = String(cfg?.logoUrl || '').trim()
        setLogoUrl(next || DEFAULT_SHELL_LOGO_URL)
      })
      .catch(() => {
        if (!isMounted) return
        setLogoUrl(DEFAULT_SHELL_LOGO_URL)
      })
    return () => {
      isMounted = false
    }
  }, [])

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
          backgroundScope: cfg.backgroundScope === 'global' ? 'global' : 'home',
          footer: cfg.footer ?? { en: {}, ur: {} },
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
                fontFamily: '',
                fontSize: '',
                fontWeight: '',
                textAlign: 'left' as const,
                lineHeight: '',
                letterSpacing: '',
                padding: '',
                margin: '',
                width: '',
                height: '',
                border: '',
                backgroundGradient: '',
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
              fontFamily: c.fontFamily,
              fontSize: c.fontSize,
              fontWeight: c.fontWeight,
              textAlign: c.textAlign,
              lineHeight: c.lineHeight,
              letterSpacing: c.letterSpacing,
              padding: c.padding,
              margin: c.margin,
              width: c.width,
              height: c.height,
              border: c.border,
              backgroundGradient: c.backgroundGradient,
              enabled: c.enabled,
            }
          }),
        }),
      )
      if (pendingBgImage) fd.append('backgroundImage', pendingBgImage)
      if (pendingBgVideo) fd.append('backgroundVideo', pendingBgVideo)
      for (const [idx, file] of Object.entries(pendingCardIconByIndex)) {
        fd.append(`cardIcon_${idx}`, file)
      }
      for (const [idx, file] of Object.entries(pendingCardBgByIndex)) {
        fd.append(`cardBackground_${idx}`, file)
      }
      const next = await postHomepageForm(fd)
      setCfg(next)
      setPendingBgImage(null)
      setPendingBgVideo(null)
      setPendingCardIconByIndex({})
      setPendingCardBgByIndex({})
      setToast('Saved successfully')
      try {
        const ch = new BroadcastChannel('r360-homepage')
        ch.postMessage({ type: 'updated' })
        ch.close()
      } catch {
        /* */
      }
      void fetchHomepageConfig().then(setCfg).catch(() => {})
      window.dispatchEvent(new CustomEvent(CMS_UPDATED_EVENT, { detail: { page: 'homepage' } }))
    } catch (e) {
      setToast(e instanceof Error ? e.message : 'Save failed')
    } finally {
      setSaving(false)
      setTimeout(() => setToast(''), 4000)
    }
  }, [cfg, pendingBgImage, pendingBgVideo, pendingCardIconByIndex, pendingCardBgByIndex])

  const cardForEdit = editTarget?.kind === 'card' ? pickCard(cfg, editTarget.route) : undefined
  const cardEditIndex =
    editTarget?.kind === 'card' ?
      HOMEPAGE_FIXED_CARD_ROUTE_ORDER.indexOf(
        editTarget.route as (typeof HOMEPAGE_FIXED_CARD_ROUTE_ORDER)[number],
      )
    : -1

  return (
    <div className="hp-wysiwyg-root">
      <div className="hp-wysiwyg-toolbar">
        <div className="hp-wysiwyg-toolbar-lead">
          <strong>{t.adminHomepage.editorTitle}</strong>
          <span className="muted" style={{ opacity: 0.85 }}>
            {t.adminHomepage.editorHint}
          </span>
        </div>
        <label>
          {t.adminHomepage.language}
          <select value={language} onChange={(e) => setLanguage(e.target.value as Language)}>
            <option value="en">{t.adminHomepage.english}</option>
            <option value="ur">{t.adminHomepage.urdu}</option>
          </select>
        </label>
        <label>
          {t.adminHomepage.previewRole}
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
            {t.adminHomepage.reload}
          </button>
          <button type="button" disabled={saving || loading} onClick={() => void saveAll()}>
            {saving ? t.adminHomepage.saving : t.adminHomepage.saveHomepage}
          </button>
          {toast ? <span style={{ color: toast.includes('fail') ? '#f88' : '#8f8' }}>{toast}</span> : null}
        </div>
      </div>

      <div className="hp-wysiwyg-canvas">
        {loading ?
          <p style={{ padding: 24, color: '#e8eef5' }}>{t.adminHomepage.loading}</p>
        : <PageConfigElementsProvider value={homepagePageConfigBundle}>
            <AdminEditWrapper isEditMode>
              <Homepage
                language={language}
                setLanguage={setLanguage}
                selectedRole={selectedRole}
                setSelectedRole={setSelectedRole}
                roleOptions={roleOptions}
                isUrdu={language === 'ur'}
                t={t}
                homeShellThemeVars={presentation.homeShellThemeVars}
                homeHeroTitleDisplay={presentation.homeHeroTitleDisplay}
                homeHeroSubtitleDisplay={presentation.homeHeroSubtitleDisplay}
                homeHeroColorStyle={presentation.homeHeroColorStyle}
                homeCardRows={presentation.homeCardRows}
                footerCms={cfg.footer}
                isLightweight={false}
                navigateToSection={navigateToSection}
                isEditMode
                onAdminHeroClick={openHero}
                onAdminFooterClick={openFooter}
                onAdminBackgroundClick={openPage}
                onAdminCardClick={openCard}
                logoUrl={logoUrl}
              />
            </AdminEditWrapper>
          </PageConfigElementsProvider>
        }
      </div>

      {editTarget && createPortal(
        <div
          className="hp-wysiwyg-pop"
          style={{ left: popPos.left, top: popPos.top }}
          role="dialog"
          aria-label="Edit"
        >
          <HomepageEditPopoverContent
            editTarget={editTarget}
            cfg={cfg}
            updateCfg={updateCfg}
            patchCard={patchCard}
            cardForEdit={cardForEdit}
            cardEditIndex={cardEditIndex}
            pendingBgImage={pendingBgImage}
            setPendingBgImage={setPendingBgImage}
            pendingBgVideo={pendingBgVideo}
            setPendingBgVideo={setPendingBgVideo}
            pendingCardIconByIndex={pendingCardIconByIndex}
            setPendingCardIconByIndex={setPendingCardIconByIndex}
            pendingCardBgByIndex={pendingCardBgByIndex}
            setPendingCardBgByIndex={setPendingCardBgByIndex}
            onDismiss={() => setEditTarget(null)}
            dismissLabel="Close"
          />
        </div>,
        document.body,
      )}
    </div>
  )
}
