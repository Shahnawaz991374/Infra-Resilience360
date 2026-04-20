import type { Dispatch, SetStateAction } from 'react'
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import type { SectionKey } from '../../types/sectionKeys'
import type {
  HomepageConfigCard,
  HomepageConfigPayload,
  HomepageFooterLocaleBlock,
} from '../../types/homepageConfig'
import { fetchHomepageConfig } from '../../services/homepageConfig'
import {
  HOMEPAGE_FIXED_CARD_ROUTE_ORDER,
  mergeHomepagePublicPayload,
  normalizeHomepageCardRoute,
} from '../../utils/homepageConfigMerge'
import type { HomeCardRow } from '../../utils/homepagePresentation'
import { homeCardMeta } from '../../constants/homepageGrid'
import { sameOriginApiBase } from '../../services/cmsApiOrigin'
import { ADMIN_API_KEY } from '../../services/adminApi'
import { CMS_UPDATED_EVENT } from '../cmsEditorScope'
import { migrateToBilingual } from '../../utils/bilingualText'
import '../homepage-wysiwyg.css'

export type HomepageAdminEditHandle = {
  openHero: () => void
  openPage: () => void
  openFooter: () => void
  openCard: (key: SectionKey, _row: HomeCardRow, anchor: HTMLElement) => void
  save: () => Promise<void>
}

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

export type HomepageAdminEditLayerProps = {
  cfg: HomepageConfigPayload
  setCfg: Dispatch<SetStateAction<HomepageConfigPayload>>
  isEditMode: boolean
  registerSave?: (fn: () => Promise<void>) => void
  onSelectionChange?: (key: string | null) => void
}

function selectionKey(t: EditTarget | null): string | null {
  if (!t) return null
  if (t.kind === 'hero') return 'hero'
  if (t.kind === 'page') return 'page'
  if (t.kind === 'footer') return 'footer'
  return `card:${t.route}`
}

export const HomepageAdminEditLayer = forwardRef<HomepageAdminEditHandle, HomepageAdminEditLayerProps>(
  function HomepageAdminEditLayer({ cfg, setCfg, isEditMode, registerSave, onSelectionChange }, ref) {
    const toBi = (v: unknown) => migrateToBilingual(v)
    const [editTarget, setEditTarget] = useState<EditTarget | null>(null)
    const [popPos, setPopPos] = useState<{ left: number; top: number }>({ left: 16, top: 72 })
    const popAnchorRef = useRef<HTMLElement | null>(null)
    const [pendingBgImage, setPendingBgImage] = useState<File | null>(null)
    const [pendingBgVideo, setPendingBgVideo] = useState<File | null>(null)
    const [pendingCardIconByIndex, setPendingCardIconByIndex] = useState<Record<number, File>>({})
    const [pendingCardBgByIndex, setPendingCardBgByIndex] = useState<Record<number, File>>({})
    const saveInFlightRef = useRef(false)
    useEffect(() => {
      if (!isEditMode) setEditTarget(null)
    }, [isEditMode])

    useEffect(() => {
      onSelectionChange?.(isEditMode ? selectionKey(editTarget) : null)
    }, [isEditMode, editTarget, onSelectionChange])

    useEffect(() => {
      if (!editTarget || !isEditMode) return
      const onDocDown = (e: MouseEvent) => {
        const t = e.target
        if (!(t instanceof Element)) return
        if (t.closest('.hp-wysiwyg-pop')) return
        if (t.closest('.hp-edit-target')) return
        setEditTarget(null)
      }
      document.addEventListener('mousedown', onDocDown, true)
      return () => document.removeEventListener('mousedown', onDocDown, true)
    }, [editTarget, isEditMode])

    useEffect(() => {
      const ch = new BroadcastChannel('r360-homepage')
      ch.onmessage = () => {
        void fetchHomepageConfig()
          .then(setCfg)
          .catch(() => setCfg(mergeHomepagePublicPayload(null)))
      }
      return () => ch.close()
    }, [setCfg])

    useEffect(() => {
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') setEditTarget(null)
      }
      window.addEventListener('keydown', onKey)
      return () => window.removeEventListener('keydown', onKey)
    }, [])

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

    const updateCfg = useCallback(
      (patch: Partial<HomepageConfigPayload>) => {
        setCfg((prev) => ({ ...prev, ...patch }))
      },
      [setCfg],
    )

    const patchCard = useCallback(
      (route: string, patch: Partial<HomepageConfigCard>) => {
        const r = normalizeHomepageCardRoute(route)
        setCfg((prev) => ({
          ...prev,
          cards: prev.cards.map((c) =>
            normalizeHomepageCardRoute(c.route) === r ? { ...c, ...patch } : c,
          ),
        }))
      },
      [setCfg],
    )

    const openHero = useCallback(() => setEditTarget({ kind: 'hero' }), [])
    const openPage = useCallback(() => setEditTarget({ kind: 'page' }), [])
    const openFooter = useCallback(() => setEditTarget({ kind: 'footer' }), [])
    const openCard = useCallback(
      (key: SectionKey, _row: HomeCardRow, anchor: HTMLElement) => {
        positionNear(anchor)
        setEditTarget({ kind: 'card', route: key })
      },
      [positionNear],
    )

    const saveAll = useCallback(async () => {
      if (saveInFlightRef.current) return
      saveInFlightRef.current = true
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
        console.error('[CMS] homepage-config save failed:', e)
        throw e
      } finally {
        saveInFlightRef.current = false
      }
    }, [cfg, pendingBgImage, pendingBgVideo, pendingCardIconByIndex, pendingCardBgByIndex, setCfg])

    useEffect(() => {
      registerSave?.(saveAll)
    }, [registerSave, saveAll])

    useImperativeHandle(
      ref,
      () => ({
        openHero,
        openPage,
        openFooter,
        openCard,
        save: saveAll,
      }),
      [openHero, openPage, openFooter, openCard, saveAll],
    )

    const cardForEdit = editTarget?.kind === 'card' ? pickCard(cfg, editTarget.route) : undefined
    const cardEditIndex =
      editTarget?.kind === 'card' ?
        HOMEPAGE_FIXED_CARD_ROUTE_ORDER.indexOf(
          editTarget.route as (typeof HOMEPAGE_FIXED_CARD_ROUTE_ORDER)[number],
        )
      : -1

    if (!isEditMode) return null

    return (
      <>
        {editTarget ?
          createPortal(
            <div
              className="hp-wysiwyg-pop hp-wysiwyg-pop--admin"
              style={{ left: popPos.left, top: popPos.top }}
              role="dialog"
              aria-label="Edit"
              data-r360-admin-skip-capture="true"
            >
              {editTarget.kind === 'hero' && (
                <>
                  <h4>Hero text</h4>
                  <label>
                    Title (English)
                    <input
                      type="text"
                      value={toBi(cfg.text.title).en}
                      onChange={(e) =>
                        updateCfg({
                          text: {
                            ...cfg.text,
                            title: { ...toBi(cfg.text.title), en: e.target.value },
                          },
                          hero: {
                            ...cfg.hero,
                            title: { ...toBi(cfg.hero.title), en: e.target.value },
                          },
                        })
                      }
                    />
                  </label>
                  <label>
                    Title (Urdu)
                    <input
                      type="text"
                      dir="rtl"
                      value={toBi(cfg.text.title).ur}
                      onChange={(e) =>
                        updateCfg({
                          text: {
                            ...cfg.text,
                            title: { ...toBi(cfg.text.title), ur: e.target.value },
                          },
                          hero: {
                            ...cfg.hero,
                            title: { ...toBi(cfg.hero.title), ur: e.target.value },
                          },
                        })
                      }
                    />
                  </label>
                  <label>
                    Subtitle (English)
                    <input
                      type="text"
                      value={toBi(cfg.text.subtitle).en}
                      onChange={(e) =>
                        updateCfg({
                          text: {
                            ...cfg.text,
                            subtitle: { ...toBi(cfg.text.subtitle), en: e.target.value },
                          },
                          hero: {
                            ...cfg.hero,
                            subtitle: { ...toBi(cfg.hero.subtitle), en: e.target.value },
                          },
                        })
                      }
                    />
                  </label>
                  <label>
                    Subtitle (Urdu)
                    <input
                      type="text"
                      dir="rtl"
                      value={toBi(cfg.text.subtitle).ur}
                      onChange={(e) =>
                        updateCfg({
                          text: {
                            ...cfg.text,
                            subtitle: { ...toBi(cfg.text.subtitle), ur: e.target.value },
                          },
                          hero: {
                            ...cfg.hero,
                            subtitle: { ...toBi(cfg.hero.subtitle), ur: e.target.value },
                          },
                        })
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
                    <span>Use background on all app pages (not only home)</span>
                    <input
                      type="checkbox"
                      checked={cfg.backgroundScope === 'global'}
                      onChange={(e) =>
                        updateCfg({ backgroundScope: e.target.checked ? 'global' : 'home' })
                      }
                    />
                  </label>
                  <p className="muted" style={{ fontSize: 12, marginTop: 0 }}>
                    When enabled, this image or video fills section views too. Each section can still override via
                    “Page BG” in edit mode (saved to that page in the CMS).
                  </p>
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
                    Upload background image (Save; requires S3)
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setPendingBgImage(e.target.files?.[0] ?? null)}
                    />
                  </label>
                  {pendingBgImage ?
                    <p className="muted" style={{ fontSize: 12, margin: 0 }}>
                      Pending: {pendingBgImage.name}{' '}
                      <button type="button" className="secondary" onClick={() => setPendingBgImage(null)}>
                        Clear
                      </button>
                    </p>
                  : null}
                  <label>
                    Upload background video (Save; requires S3)
                    <input
                      type="file"
                      accept="video/*"
                      onChange={(e) => setPendingBgVideo(e.target.files?.[0] ?? null)}
                    />
                  </label>
                  {pendingBgVideo ?
                    <p className="muted" style={{ fontSize: 12, margin: 0 }}>
                      Pending: {pendingBgVideo.name}{' '}
                      <button type="button" className="secondary" onClick={() => setPendingBgVideo(null)}>
                        Clear
                      </button>
                    </p>
                  : null}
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
                </>
              )}

              {editTarget.kind === 'footer' && (
                <>
                  <h4>Footer</h4>
                  <p className="muted" style={{ fontSize: 12, margin: 0 }}>
                    Leave a field empty to keep the default from locale files for that language.
                  </p>
                  {(['en', 'ur'] as const).map((lang) => (
                    <div key={lang} style={{ marginTop: 10 }}>
                      <h5 style={{ margin: '0 0 6px', fontSize: 13 }}>
                        {lang === 'en' ? 'English' : 'Urdu'}
                      </h5>
                      {(
                        [
                          ['taglineBefore', 'Line before bold phrase'],
                          ['taglineStrong', 'Bold phrase'],
                          ['taglineAfter', 'Line after bold phrase'],
                          ['versionLine', 'Version / build line'],
                        ] as const
                      ).map(([key, label]) => (
                        <label key={`${lang}-${key}`}>
                          {label}
                          <input
                            type="text"
                            value={(cfg.footer?.[lang] as HomepageFooterLocaleBlock | undefined)?.[key] ?? ''}
                            onChange={(e) =>
                              updateCfg({
                                footer: {
                                  ...cfg.footer,
                                  [lang]: {
                                    ...(cfg.footer?.[lang] ?? {}),
                                    [key]: e.target.value,
                                  },
                                },
                              })
                            }
                          />
                        </label>
                      ))}
                    </div>
                  ))}
                </>
              )}

              {editTarget.kind === 'card' && cardForEdit && (
                <>
                  <h4>Card · {editTarget.route}</h4>
                  <label>
                    Title (English)
                    <input
                      type="text"
                      value={toBi(cardForEdit.title).en}
                      onChange={(e) =>
                        patchCard(editTarget.route, {
                          title: { ...toBi(cardForEdit.title), en: e.target.value },
                        })
                      }
                    />
                  </label>
                  <label>
                    Title (Urdu)
                    <input
                      type="text"
                      dir="rtl"
                      value={toBi(cardForEdit.title).ur}
                      onChange={(e) =>
                        patchCard(editTarget.route, {
                          title: { ...toBi(cardForEdit.title), ur: e.target.value },
                        })
                      }
                    />
                  </label>
                  <label>
                    Subtitle (English)
                    <input
                      type="text"
                      value={toBi(cardForEdit.subtitle).en}
                      onChange={(e) =>
                        patchCard(editTarget.route, {
                          subtitle: { ...toBi(cardForEdit.subtitle), en: e.target.value },
                        })
                      }
                    />
                  </label>
                  <label>
                    Subtitle (Urdu)
                    <input
                      type="text"
                      dir="rtl"
                      value={toBi(cardForEdit.subtitle).ur}
                      onChange={(e) =>
                        patchCard(editTarget.route, {
                          subtitle: { ...toBi(cardForEdit.subtitle), ur: e.target.value },
                        })
                      }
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
                  <button
                    type="button"
                    className="secondary"
                    style={{ width: '100%', marginBottom: 8 }}
                    onClick={() =>
                      patchCard(editTarget.route, {
                        icon: homeCardMeta[editTarget.route]?.icon ?? '📌',
                      })
                    }
                  >
                    Reset icon to default
                  </button>
                  {cardEditIndex >= 0 ?
                    <>
                      <label>
                        Upload icon image (Save; S3)
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => {
                            const f = e.target.files?.[0]
                            if (!f) return
                            setPendingCardIconByIndex((prev) => ({ ...prev, [cardEditIndex]: f }))
                          }}
                        />
                      </label>
                      {pendingCardIconByIndex[cardEditIndex] ?
                        <p className="muted" style={{ fontSize: 12, margin: 0 }}>
                          Pending icon: {pendingCardIconByIndex[cardEditIndex].name}{' '}
                          <button
                            type="button"
                            className="secondary"
                            onClick={() =>
                              setPendingCardIconByIndex((prev) => {
                                const n = { ...prev }
                                delete n[cardEditIndex]
                                return n
                              })
                            }
                          >
                            Clear
                          </button>
                        </p>
                      : null}
                      <label>
                        Upload card background (Save; S3)
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => {
                            const f = e.target.files?.[0]
                            if (!f) return
                            setPendingCardBgByIndex((prev) => ({ ...prev, [cardEditIndex]: f }))
                          }}
                        />
                      </label>
                      {pendingCardBgByIndex[cardEditIndex] ?
                        <p className="muted" style={{ fontSize: 12, margin: 0 }}>
                          Pending background: {pendingCardBgByIndex[cardEditIndex].name}{' '}
                          <button
                            type="button"
                            className="secondary"
                            onClick={() =>
                              setPendingCardBgByIndex((prev) => {
                                const n = { ...prev }
                                delete n[cardEditIndex]
                                return n
                              })
                            }
                          >
                            Clear
                          </button>
                        </p>
                      : null}
                    </>
                  : null}
                  <label>
                    Card background image URL
                    <input
                      type="text"
                      value={cardForEdit.backgroundImage}
                      onChange={(e) => patchCard(editTarget.route, { backgroundImage: e.target.value })}
                    />
                  </label>
                  <div className="hp-admin-card-nav" style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                    <button type="button" className="secondary" onClick={() => setEditTarget(null)}>
                      Edit element
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditTarget(null)
                        if (typeof window !== 'undefined') {
                          window.dispatchEvent(new CustomEvent('r360-admin-navigate-section', { detail: editTarget.route }))
                        }
                      }}
                    >
                      Navigate
                    </button>
                  </div>
                </>
              )}

              {editTarget.kind !== 'card' ?
                <button
                  type="button"
                  className="secondary"
                  style={{ marginTop: 12, width: '100%' }}
                  onClick={() => setEditTarget(null)}
                >
                  Dismiss
                </button>
              : null}
            </div>,
            document.body,
          )
        : null}
      </>
    )
  },
)

HomepageAdminEditLayer.displayName = 'HomepageAdminEditLayer'
