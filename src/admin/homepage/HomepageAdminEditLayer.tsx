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
import type { HomepageConfigCard, HomepageConfigPayload } from '../../types/homepageConfig'
import { fetchHomepageConfig } from '../../services/homepageConfig'
import {
  HOMEPAGE_FIXED_CARD_ROUTE_ORDER,
  mergeHomepagePublicPayload,
  normalizeHomepageCardRoute,
} from '../../utils/homepageConfigMerge'
import type { HomeCardRow } from '../../utils/homepagePresentation'
import { HomepageEditPopoverContent } from './homepageEditPopoverContent'
import { sameOriginApiBase } from '../../services/cmsApiOrigin'
import { ADMIN_API_KEY } from '../../services/adminApi'
import { CMS_UPDATED_EVENT } from '../cmsEditorScope'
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
    const [editTarget, setEditTarget] = useState<EditTarget | null>(null)
    const [popPos, setPopPos] = useState<{ left: number; top: number }>({ left: 16, top: 72 })
    const popAnchorRef = useRef<HTMLElement | null>(null)
    const [pendingBgImage, setPendingBgImage] = useState<File | null>(null)
    const [pendingBgVideo, setPendingBgVideo] = useState<File | null>(null)
    const [pendingCardIconByIndex, setPendingCardIconByIndex] = useState<Record<number, File>>({})
    const [pendingCardBgByIndex, setPendingCardBgByIndex] = useState<Record<number, File>>({})
    const saveInFlightRef = useRef(false)
    const autoSaveTimerRef = useRef<number | null>(null)
    const autoSavePrimedRef = useRef(false)
    const lastSavedSignatureRef = useRef('')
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
        lastSavedSignatureRef.current = JSON.stringify(next)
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

    const autoSaveSignature = JSON.stringify({
      cfg,
      pendingBgImage:
        pendingBgImage ?
          { name: pendingBgImage.name, size: pendingBgImage.size, type: pendingBgImage.type }
        : null,
      pendingBgVideo:
        pendingBgVideo ?
          { name: pendingBgVideo.name, size: pendingBgVideo.size, type: pendingBgVideo.type }
        : null,
      pendingCardIconByIndex: Object.fromEntries(
        Object.entries(pendingCardIconByIndex).map(([k, f]) => [k, { name: f.name, size: f.size, type: f.type }]),
      ),
      pendingCardBgByIndex: Object.fromEntries(
        Object.entries(pendingCardBgByIndex).map(([k, f]) => [k, { name: f.name, size: f.size, type: f.type }]),
      ),
    })

    useEffect(() => {
      if (!isEditMode) {
        autoSavePrimedRef.current = false
        if (autoSaveTimerRef.current !== null) {
          window.clearTimeout(autoSaveTimerRef.current)
          autoSaveTimerRef.current = null
        }
        return
      }
      if (!autoSavePrimedRef.current) {
        autoSavePrimedRef.current = true
        lastSavedSignatureRef.current = autoSaveSignature
      }
    }, [isEditMode, autoSaveSignature])

    useEffect(() => {
      if (!isEditMode || !autoSavePrimedRef.current) return
      if (autoSaveSignature === lastSavedSignatureRef.current) return
      if (autoSaveTimerRef.current !== null) {
        window.clearTimeout(autoSaveTimerRef.current)
      }
      autoSaveTimerRef.current = window.setTimeout(() => {
        autoSaveTimerRef.current = null
        if (saveInFlightRef.current) return
        void saveAll().catch((e) => {
          console.error('[CMS] homepage-config autosave failed:', e)
        })
      }, 700)
      return () => {
        if (autoSaveTimerRef.current !== null) {
          window.clearTimeout(autoSaveTimerRef.current)
          autoSaveTimerRef.current = null
        }
      }
    }, [isEditMode, autoSaveSignature, saveAll])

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
                dismissLabel="Dismiss"
                footerSlot={
                  editTarget.kind === 'card' ?
                    <div className="hp-admin-card-nav" style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                      <button type="button" className="secondary" onClick={() => setEditTarget(null)}>
                        Edit element
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditTarget(null)
                          if (typeof window !== 'undefined') {
                            window.dispatchEvent(
                              new CustomEvent('r360-admin-navigate-section', { detail: editTarget.route }),
                            )
                          }
                        }}
                      >
                        Navigate
                      </button>
                    </div>
                  : undefined
                }
              />
            </div>,
            document.body,
          )
        : null}
      </>
    )
  },
)

HomepageAdminEditLayer.displayName = 'HomepageAdminEditLayer'
