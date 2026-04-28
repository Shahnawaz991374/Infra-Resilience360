import { createPortal } from 'react-dom'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ADMIN_API_KEY } from '../../services/adminApi'
import { sameOriginApiBase } from '../../services/cmsApiOrigin'
import { CMS_UPDATED_EVENT } from '../../admin/cmsEditorScope'
import type { RetrofitCmsPageContent, RetrofitCmsPageRecord, RetrofitCmsPayload } from '../../types/retrofitCms'
import { ColorPicker } from '../ui/ColorPicker'
import './retrofitCmsAdmin.css'

type MediaField = Exclude<keyof RetrofitCmsPageContent, 'texts'>

const PAGE_ORDER = ['main', 'analysis', 'estimate'] as const

type PageId = (typeof PAGE_ORDER)[number]

type Selected =
  | {
      kind: 'element'
      pageId: string
      key: string
      anchor: HTMLElement
    }
  | { kind: 'global'; anchor: HTMLElement }

function ensurePage(pages: RetrofitCmsPageRecord[], pageId: string): RetrofitCmsPageRecord {
  let p = pages.find((x) => x.pageId === pageId)
  if (!p) {
    p = {
      pageId,
      order: PAGE_ORDER.indexOf(pageId as PageId) >= 0 ? PAGE_ORDER.indexOf(pageId as PageId) : 0,
      content: { texts: {}, images: {}, videos: {}, audios: {}, icons: {} },
      styles: {},
    }
    pages.push(p)
  }
  if (!p.content || typeof p.content !== 'object') {
    p.content = { texts: {}, images: {}, videos: {}, audios: {}, icons: {} }
  }
  if (!p.styles || typeof p.styles !== 'object') p.styles = {}
  return p
}

function readElStyle(page: RetrofitCmsPageRecord, key: string) {
  const raw = page.styles?.[key]
  if (!raw || typeof raw !== 'object') {
    return { backgroundColor: '', color: '', transparency: 1 as number | undefined, size: '' as '' | 'sm' | 'md' | 'lg' }
  }
  const o = raw as Record<string, unknown>
  const tr = o.transparency
  const size = o.size
  return {
    backgroundColor: typeof o.backgroundColor === 'string' ? o.backgroundColor : '',
    color: typeof o.color === 'string' ? o.color : '',
    transparency: typeof tr === 'number' ? tr : 1,
    size: size === 'sm' || size === 'md' || size === 'lg' ? size : ('' as const),
  }
}

export type RetrofitCmsAdminLayerProps = {
  rootRef: React.RefObject<HTMLElement | null>
  language: 'en' | 'ur'
  setLanguage: (lang: 'en' | 'ur') => void
  draftEn: Record<string, string>
  draftUr: Record<string, string>
  setDraftEn: React.Dispatch<React.SetStateAction<Record<string, string>>>
  setDraftUr: React.Dispatch<React.SetStateAction<Record<string, string>>>
  draftGlobal: RetrofitCmsPayload['globalStyles']
  setDraftGlobal: React.Dispatch<React.SetStateAction<RetrofitCmsPayload['globalStyles']>>
  draftPages: RetrofitCmsPageRecord[]
  setDraftPages: React.Dispatch<React.SetStateAction<RetrofitCmsPageRecord[]>>
  onReload: () => Promise<void>
  openRetrofitCalculatorPage: () => void
}

export function RetrofitCmsAdminLayer({
  rootRef,
  language,
  setLanguage,
  draftEn,
  draftUr,
  setDraftEn,
  setDraftUr,
  draftGlobal,
  setDraftGlobal,
  draftPages,
  setDraftPages,
  onReload,
  openRetrofitCalculatorPage,
}: RetrofitCmsAdminLayerProps) {
  const [selected, setSelected] = useState<Selected | null>(null)
  const [navHint, setNavHint] = useState('')
  const [history, setHistory] = useState<string[]>(['main'])
  const popoverRef = useRef<HTMLDivElement | null>(null)
  const stagedGlobalImageRef = useRef<File | null>(null)
  const stagedGlobalVideoRef = useRef<File | null>(null)
  const stagedElementFilesRef = useRef<Map<string, File>>(new Map())

  const closePopover = useCallback(() => {
    setSelected(null)
  }, [])

  const scrollToPage = useCallback((pageId: string, pushHistory: boolean) => {
    const el = document.getElementById(`retrofit-page-${pageId}`)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      setNavHint(`Page: ${pageId}`)
      if (pushHistory) {
        setHistory((h) => [...h, pageId])
      }
    }
  }, [])

  const goPrevPage = useCallback(() => {
    const visible = [...history]
    if (visible.length <= 1) return
    const nextHist = visible.slice(0, -1)
    setHistory(nextHist)
    const target = nextHist[nextHist.length - 1] ?? 'main'
    const el = document.getElementById(`retrofit-page-${target}`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    setNavHint(`Page: ${target}`)
  }, [history])

  const goNextPage = useCallback(() => {
    const last = history[history.length - 1] ?? 'main'
    const idx = PAGE_ORDER.indexOf(last as PageId)
    if (idx < 0 || idx >= PAGE_ORDER.length - 1) return
    const next = PAGE_ORDER[idx + 1]
    scrollToPage(next, true)
  }, [history, scrollToPage])

  const positionPopover = useCallback((anchor: HTMLElement) => {
    const r = anchor.getBoundingClientRect()
    const pad = 8
    const place = () => {
      const pop = popoverRef.current
      if (!pop) return
      let left = r.left
      const w = pop.offsetWidth || 360
      if (left + w > window.innerWidth - 12) left = Math.max(8, window.innerWidth - w - 12)
      let top = r.bottom + pad
      const h = pop.offsetHeight
      if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - pad - h)
      pop.style.left = `${left}px`
      pop.style.top = `${top}px`
    }
    requestAnimationFrame(() => requestAnimationFrame(place))
  }, [])

  useEffect(() => {
    if (!selected) return
    positionPopover(selected.anchor)
  }, [selected, positionPopover])

  useEffect(() => {
    const root = rootRef.current
    if (!root) return

    const onCap = (e: MouseEvent) => {
      const t = e.target as HTMLElement | null
      if (!t) return
      if (t.closest('.r360-retrofit-cms-toolbar') || t.closest('.r360-retrofit-cms-popover')) return
      const el = t.closest('[data-r360-cms-key]') as HTMLElement | null
      if (!el || !root.contains(el)) return
      e.preventDefault()
      e.stopPropagation()
      root.querySelectorAll('.r360-cms-selected').forEach((n) => n.classList.remove('r360-cms-selected'))
      el.classList.add('r360-cms-selected')
      const key = el.getAttribute('data-r360-cms-key') || ''
      const pageId = el.getAttribute('data-r360-cms-page') || 'main'
      setSelected({ kind: 'element', pageId, key, anchor: el })
    }

    root.addEventListener('click', onCap, true)
    return () => root.removeEventListener('click', onCap, true)
  }, [rootRef])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePopover()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [closePopover])

  useEffect(() => {
    if (!selected) return
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node
      if (popoverRef.current?.contains(t)) return
      if (selected.anchor.contains(t)) return
      closePopover()
    }
    setTimeout(() => document.addEventListener('click', onDoc), 0)
    return () => document.removeEventListener('click', onDoc)
  }, [selected, closePopover])

  const pagesSnapshot = useMemo(() => draftPages, [draftPages])

  const updateElementStyle = useCallback(
    (pageId: string, key: string, patch: Record<string, unknown>) => {
      setDraftPages((prev) => {
        const next = JSON.parse(JSON.stringify(prev)) as RetrofitCmsPageRecord[]
        const p = ensurePage(next, pageId)
        const cur = (p.styles[key] && typeof p.styles[key] === 'object' ? p.styles[key] : {}) as Record<string, unknown>
        p.styles[key] = { ...cur, ...patch }
        return next
      })
    },
    [setDraftPages],
  )

  const updateContent = useCallback(
    (pageId: string, field: MediaField, key: string, value: string) => {
      setDraftPages((prev) => {
        const next = JSON.parse(JSON.stringify(prev)) as RetrofitCmsPageRecord[]
        const p = ensurePage(next, pageId)
        const bucket = { ...(p.content[field] || {}) }
        bucket[key] = value
        p.content[field] = bucket
        return next
      })
    },
    [setDraftPages],
  )

  const resetElementIcon = useCallback(
    (pageId: string, key: string) => {
      updateContent(pageId, 'icons', key, '')
    },
    [updateContent],
  )

  const saveAll = useCallback(async () => {
    const config = {
      pages: pagesSnapshot,
      textOverrides: { en: draftEn, ur: draftUr },
      globalStyles: { ...draftGlobal },
    }
    const fd = new FormData()
    fd.append('config', JSON.stringify(config))
    const gi = stagedGlobalImageRef.current
    const gv = stagedGlobalVideoRef.current
    if (gi) fd.append('globalBackgroundImage', gi)
    if (gv) fd.append('globalBackgroundVideo', gv)
    for (const [name, file] of stagedElementFilesRef.current.entries()) {
      fd.append(name, file)
    }
    const res = await fetch(`${sameOriginApiBase()}/api/admin/cms/retrofit`, {
      method: 'POST',
      body: fd,
      credentials: 'include',
      headers: { 'x-admin-key': ADMIN_API_KEY },
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      throw new Error(typeof err.error === 'string' ? err.error : 'Save failed')
    }
    stagedGlobalImageRef.current = null
    stagedGlobalVideoRef.current = null
    stagedElementFilesRef.current.clear()
    await onReload()
    try {
      const ch = new BroadcastChannel('r360-retrofit-cms')
      ch.postMessage({ type: 'updated' })
      ch.close()
    } catch {
      /* */
    }
    window.dispatchEvent(new CustomEvent(CMS_UPDATED_EVENT, { detail: { page: 'retrofit' } }))
  }, [pagesSnapshot, draftEn, draftUr, draftGlobal, onReload])

  const resetAll = useCallback(async () => {
    if (!window.confirm('Reset Retrofit Guide CMS to default static content?')) return
    const res = await fetch(`${sameOriginApiBase()}/api/admin/cms/retrofit/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-admin-key': ADMIN_API_KEY },
      body: '{}',
      credentials: 'include',
    })
    if (!res.ok) throw new Error('Reset failed')
    stagedGlobalImageRef.current = null
    stagedGlobalVideoRef.current = null
    stagedElementFilesRef.current.clear()
    await onReload()
    try {
      const ch = new BroadcastChannel('r360-retrofit-cms')
      ch.postMessage({ type: 'reset' })
      ch.close()
    } catch {
      /* */
    }
    window.dispatchEvent(new CustomEvent(CMS_UPDATED_EVENT, { detail: { page: 'retrofit' } }))
  }, [onReload])

  const popover = selected && (
    <div
      ref={popoverRef}
      className="r360-retrofit-cms-popover"
      role="dialog"
      aria-label="Edit element"
    >
      {selected.kind === 'global' ? (
        <GlobalPopover
          draftGlobal={draftGlobal}
          setDraftGlobal={setDraftGlobal}
          stagedImageRef={stagedGlobalImageRef}
          stagedVideoRef={stagedGlobalVideoRef}
        />
      ) : (
        <ElementPopover
          pageId={selected.pageId}
          cmsKey={selected.key}
          draftEn={draftEn}
          draftUr={draftUr}
          setDraftEn={setDraftEn}
          setDraftUr={setDraftUr}
          pages={pagesSnapshot}
          updateElementStyle={updateElementStyle}
          updateContent={updateContent}
          resetElementIcon={resetElementIcon}
          stagedElementFilesRef={stagedElementFilesRef}
          onGoNext={() => {
            goNextPage()
            closePopover()
          }}
          onEditStay={() => closePopover()}
          onOpenCalculator={() => {
            openRetrofitCalculatorPage()
            closePopover()
          }}
        />
      )}
    </div>
  )

  return (
    <>
      {createPortal(
        <div className="r360-retrofit-cms-toolbar" role="toolbar">
          <span className="muted">Retrofit Guide — edit mode</span>
          <button type="button" className="primary" onClick={() => void saveAll().catch((e) => alert(e instanceof Error ? e.message : 'Save failed'))}>
            Save
          </button>
          <button type="button" onClick={() => void resetAll().catch((e) => alert(e instanceof Error ? e.message : 'Reset failed'))}>
            Reset to default
          </button>
          <button
            type="button"
            onClick={() => {
              const anchor = rootRef.current ?? document.body
              setSelected({ kind: 'global', anchor: anchor as HTMLElement })
            }}
          >
            Section theme
          </button>
          <button type="button" className={language === 'en' ? 'primary' : ''} onClick={() => setLanguage('en')}>
            EN
          </button>
          <button type="button" className={language === 'ur' ? 'primary' : ''} onClick={() => setLanguage('ur')}>
            UR
          </button>
          <button type="button" onClick={goPrevPage}>
            ← Prev page
          </button>
          <button type="button" onClick={goNextPage}>
            Next page →
          </button>
          <span className="muted">{navHint}</span>
          <span className="r360-retrofit-cms-toolbar-spacer" />
          <span className="muted">Click any highlighted field to edit</span>
        </div>,
        document.body,
      )}
      {selected && createPortal(popover, document.body)}
    </>
  )
}

function GlobalPopover({
  draftGlobal,
  setDraftGlobal,
  stagedImageRef,
  stagedVideoRef,
}: {
  draftGlobal: RetrofitCmsPayload['globalStyles']
  setDraftGlobal: React.Dispatch<React.SetStateAction<RetrofitCmsPayload['globalStyles']>>
  stagedImageRef: React.MutableRefObject<File | null>
  stagedVideoRef: React.MutableRefObject<File | null>
}) {
  const tr = Math.round((typeof draftGlobal.transparency === 'number' ? draftGlobal.transparency : 1) * 100)
  return (
    <>
      <h4>Section theme (global)</h4>
      <label>
        Background color
        <ColorPicker
          value={/^#/.test(draftGlobal.backgroundColor) ? draftGlobal.backgroundColor : '#ffffff'}
          label="Global background color"
          onChange={(value) => setDraftGlobal((g) => ({ ...g, backgroundColor: value }))}
        />
      </label>
      <label>
        Text color
        <ColorPicker
          value={/^#/.test(draftGlobal.textColor) ? draftGlobal.textColor : '#1d2530'}
          label="Global text color"
          onChange={(value) => setDraftGlobal((g) => ({ ...g, textColor: value }))}
        />
      </label>
      <label>
        Transparency ({tr}%)
        <input
          type="range"
          min={0}
          max={100}
          value={tr}
          onChange={(e) =>
            setDraftGlobal((g) => ({ ...g, transparency: Math.min(1, Math.max(0, Number(e.target.value) / 100)) }))
          }
        />
      </label>
      <label className="switch-row">
        <span>Use video background when URL is set</span>
        <input
          type="checkbox"
          checked={Boolean(draftGlobal.isVideoEnabled)}
          onChange={(e) => setDraftGlobal((g) => ({ ...g, isVideoEnabled: e.target.checked }))}
        />
      </label>
      <label>
        Background image file
        <input
          type="file"
          accept="image/*"
          onChange={(e) => {
            const f = e.target.files?.[0]
            stagedImageRef.current = f ?? null
            if (f) {
              const url = URL.createObjectURL(f)
              setDraftGlobal((g) => ({ ...g, backgroundImage: url }))
            }
            e.target.value = ''
          }}
        />
      </label>
      <label>
        Background video file
        <input
          type="file"
          accept="video/*"
          onChange={(e) => {
            const f = e.target.files?.[0]
            stagedVideoRef.current = f ?? null
            if (f) {
              const url = URL.createObjectURL(f)
              setDraftGlobal((g) => ({ ...g, backgroundVideo: url }))
            }
            e.target.value = ''
          }}
        />
      </label>
    </>
  )
}

function ElementPopover({
  pageId,
  cmsKey,
  draftEn,
  draftUr,
  setDraftEn,
  setDraftUr,
  pages,
  updateElementStyle,
  updateContent,
  resetElementIcon,
  stagedElementFilesRef,
  onGoNext,
  onEditStay,
  onOpenCalculator,
}: {
  pageId: string
  cmsKey: string
  draftEn: Record<string, string>
  draftUr: Record<string, string>
  setDraftEn: React.Dispatch<React.SetStateAction<Record<string, string>>>
  setDraftUr: React.Dispatch<React.SetStateAction<Record<string, string>>>
  pages: RetrofitCmsPageRecord[]
  updateElementStyle: (pageId: string, key: string, patch: Record<string, unknown>) => void
  updateContent: (pageId: string, field: MediaField, key: string, value: string) => void
  resetElementIcon: (pageId: string, key: string) => void
  stagedElementFilesRef: React.MutableRefObject<Map<string, File>>
  onGoNext: () => void
  onEditStay: () => void
  onOpenCalculator: () => void
}) {
  const page = useMemo((): RetrofitCmsPageRecord => {
    const p = pages.find((x) => x.pageId === pageId)
    if (p) return p
    return {
      pageId,
      order: 0,
      content: { texts: {}, images: {}, videos: {}, audios: {}, icons: {} },
      styles: {},
    }
  }, [pages, pageId])
  const st = readElStyle(page, cmsKey)
  const textValEn = draftEn[cmsKey] ?? ''
  const textValUr = draftUr[cmsKey] ?? ''

  const fieldName = (kind: 'Image' | 'Video' | 'Audio') =>
    `element${kind}__${pageId.replace(/[^a-z0-9_-]/gi, '_')}__${cmsKey.replace(/[^a-z0-9_-]/gi, '_')}`

  const isNavButton = cmsKey === 'calculateCost' || cmsKey === 'guidance'

  return (
    <>
      <h4>
        Edit: <code>{cmsKey}</code>
      </h4>
      <label>
        Title / label text (English)
        <input
          type="text"
          value={textValEn}
          onChange={(e) =>
            setDraftEn((prev) => ({
              ...prev,
              [cmsKey]: e.target.value,
            }))
          }
        />
      </label>
      <label>
        Title / label text (Urdu)
        <input
          type="text"
          dir="rtl"
          value={textValUr}
          onChange={(e) =>
            setDraftUr((prev) => ({
              ...prev,
              [cmsKey]: e.target.value,
            }))
          }
        />
      </label>
      <label>
        Longer content (optional, English)
        <textarea
          value={draftEn[`${cmsKey}__body`] ?? ''}
          onChange={(e) =>
            setDraftEn((prev) => ({
              ...prev,
              [`${cmsKey}__body`]: e.target.value,
            }))
          }
        />
      </label>
      <label>
        Longer content (optional, Urdu)
        <textarea
          dir="rtl"
          value={draftUr[`${cmsKey}__body`] ?? ''}
          onChange={(e) =>
            setDraftUr((prev) => ({
              ...prev,
              [`${cmsKey}__body`]: e.target.value,
            }))
          }
        />
      </label>
      <div className="r360-pop-row">
        <label>
          Background
          <ColorPicker
            value={/^#/.test(st.backgroundColor) ? st.backgroundColor : '#ffffff'}
            label="Element background color"
            onChange={(value) => updateElementStyle(pageId, cmsKey, { backgroundColor: value })}
          />
        </label>
        <label>
          Text color
          <ColorPicker
            value={/^#/.test(st.color) ? st.color : '#1d2530'}
            label="Element text color"
            onChange={(value) => updateElementStyle(pageId, cmsKey, { color: value })}
          />
        </label>
      </div>
      <label>
        Transparency ({Math.round((st.transparency ?? 1) * 100)}%)
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round((st.transparency ?? 1) * 100)}
          onChange={(e) =>
            updateElementStyle(pageId, cmsKey, { transparency: Math.min(1, Math.max(0, Number(e.target.value) / 100)) })
          }
        />
      </label>
      <label>
        Size
        <select
          value={st.size || ''}
          onChange={(e) => {
            const v = e.target.value
            updateElementStyle(pageId, cmsKey, { size: v === '' ? undefined : v })
          }}
        >
          <option value="">Default</option>
          <option value="sm">Small</option>
          <option value="md">Medium</option>
          <option value="lg">Large</option>
        </select>
      </label>
      <label>
        Image URL (or upload below)
        <input
          type="text"
          value={page.content.images?.[cmsKey] ?? ''}
          onChange={(e) => updateContent(pageId, 'images', cmsKey, e.target.value)}
        />
      </label>
      <label>
        Replace image file
        <input
          type="file"
          accept="image/*"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) {
              stagedElementFilesRef.current.set(fieldName('Image'), f)
              updateContent(pageId, 'images', cmsKey, URL.createObjectURL(f))
            }
            e.target.value = ''
          }}
        />
      </label>
      <label>
        Video URL
        <input
          type="text"
          value={page.content.videos?.[cmsKey] ?? ''}
          onChange={(e) => updateContent(pageId, 'videos', cmsKey, e.target.value)}
        />
      </label>
      <label>
        Replace video file
        <input
          type="file"
          accept="video/*"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) {
              stagedElementFilesRef.current.set(fieldName('Video'), f)
              updateContent(pageId, 'videos', cmsKey, URL.createObjectURL(f))
            }
            e.target.value = ''
          }}
        />
      </label>
      <label>
        Audio URL
        <input
          type="text"
          value={page.content.audios?.[cmsKey] ?? ''}
          onChange={(e) => updateContent(pageId, 'audios', cmsKey, e.target.value)}
        />
      </label>
      <label>
        Replace audio file
        <input
          type="file"
          accept="audio/*"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) {
              stagedElementFilesRef.current.set(fieldName('Audio'), f)
              updateContent(pageId, 'audios', cmsKey, URL.createObjectURL(f))
            }
            e.target.value = ''
          }}
        />
      </label>
      <label>
        Icon (emoji or short text)
        <input
          type="text"
          value={page.content.icons?.[cmsKey] ?? ''}
          onChange={(e) => updateContent(pageId, 'icons', cmsKey, e.target.value)}
        />
      </label>
      <div className="r360-pop-actions">
        <button type="button" onClick={() => resetElementIcon(pageId, cmsKey)}>
          Reset icon
        </button>
      </div>
      {isNavButton && (
        <div className="r360-pop-actions">
          <button type="button" onClick={onEditStay}>
            Edit this page (close)
          </button>
          <button type="button" onClick={onGoNext}>
            Go to next page
          </button>
          {cmsKey === 'calculateCost' && (
            <button type="button" onClick={onOpenCalculator}>
              Open calculator section
            </button>
          )}
        </div>
      )}
    </>
  )
}
