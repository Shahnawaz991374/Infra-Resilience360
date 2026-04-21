import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { CMS_UPDATED_EVENT } from './cmsEditorScope'
import { fetchPageConfigRecord, normalizeElementsFromApi, postAdminPageConfig } from '../services/pageConfig'
import { injectUniversalEditIframeStyles, syncIframeDocumentsEditMode } from './iframeUniversalEdit'
import { useAdminUniversalPage } from './AdminUniversalPageContext'
import { UniversalEditorPanel } from './UniversalEditorPanel'
import { isEditableUiElement } from './cmsUiPolicy'
import {
  applyPayloadToElement,
  collectSafeEditableElements,
  computeStableCmsId,
  computeStableCmsIdForIframe,
} from './universalDom'
import { mergePageLocalWithServer } from './universalEditTypes'
import { useUniversalEdit } from './UniversalEditContext'
import { isDescendantInComposedTree, parentElementComposed } from './shadowDomTree'
import './universalEdit.css'

function handleEditModePointerDown(
  e: PointerEvent,
  root: Element | null,
  setSelected: (el: HTMLElement | null) => void,
  setSelectedIframe: (fr: HTMLIFrameElement | null) => void,
  iframe: HTMLIFrameElement | null,
  isEditModeActive: () => boolean,
  /** Same-origin portal iframe: allow selecting text fields for CMS (parent shell still blocks inputs). */
  allowPortalInteractiveControls = false,
  /**
   * Same-origin portal iframe: allow normal SPA/hash navigation so admins can open every sub-page
   * and then pick elements to edit. Parent document keeps blocking nav (false).
   */
  allowPortalInnerNavigation = false,
): void {
  if (!isEditModeActive()) return
  if (e.button !== 0) return
  const raw = e.target
  if (!(raw instanceof Node)) return
  if (raw instanceof HTMLIFrameElement && raw.getAttribute('data-r360-cms-portal') === 'true') return

  let probe: Element | null = raw instanceof Element ? raw : raw.parentElement
  if (!probe) return
  if (probe.closest('.r360-universal-editor')) return
  if (probe.closest('.r360-admin-app-shell')) return
  if (probe.closest('[data-r360-admin-skip-capture="true"]')) return
  if (probe.closest('.hp-wysiwyg-pop')) return
  if (probe.closest('.hp-edit-target')) return
  if (!allowPortalInteractiveControls && probe.closest('input, textarea, select, option, label')) return
  if (probe.closest('.leaflet-container, .leaflet-control')) return

  if (!root) return
  if (!isDescendantInComposedTree(root, raw)) return

  let cur: Element | null = probe

  while (cur) {
    if (cur instanceof HTMLElement && isEditableUiElement(cur)) {
      e.preventDefault()
      e.stopPropagation()
      e.stopImmediatePropagation()
      setSelected(cur)
      setSelectedIframe(iframe)
      return
    }
    cur = parentElementComposed(cur)
  }

  if (allowPortalInnerNavigation) return

  const nav = probe.closest(
    'a[href], button, [role="button"], input[type="submit"], input[type="button"], input[type="reset"]',
  )
  if (nav) {
    e.preventDefault()
    e.stopPropagation()
  }
}

type UniversalCtx = NonNullable<ReturnType<typeof useUniversalEdit>>

const iframeAttachmentCleanups = new WeakMap<HTMLIFrameElement, () => void>()

function collectSameOriginIframes(): HTMLIFrameElement[] {
  const out: HTMLIFrameElement[] = []
  try {
    document.querySelectorAll('iframe').forEach((n) => {
      if (!(n instanceof HTMLIFrameElement)) return
      try {
        const d = n.contentDocument
        if (d?.body) out.push(n)
      } catch {
        /* cross-origin */
      }
    })
  } catch {
    /* */
  }
  return out
}

function mutationAddsIframe(mutations: MutationRecord[]): boolean {
  for (const m of mutations) {
    for (let i = 0; i < m.addedNodes.length; i += 1) {
      const node = m.addedNodes[i]
      if (node instanceof HTMLIFrameElement) return true
      if (node instanceof Element && node.querySelector?.('iframe')) return true
    }
  }
  return false
}

function attachIframeEditor(
  iframe: HTMLIFrameElement,
  api: {
    pageSlug: string
    uni: UniversalCtx
    setSelected: (el: HTMLElement | null) => void
    setSelectedIframe: (fr: HTMLIFrameElement | null) => void
    isEditModeRef: React.MutableRefObject<boolean>
    applySavedToIframeDoc: (doc: Document) => void
  },
): void {
  try {
    const doc = iframe.contentDocument
    const win = iframe.contentWindow
    if (!doc || !win) return

    iframeAttachmentCleanups.get(iframe)?.()
    iframeAttachmentCleanups.delete(iframe)

    if (!doc.body) return

    injectUniversalEditIframeStyles(doc)
    syncIframeDocumentsEditMode(doc, api.isEditModeRef.current)

    const bodyRoot = doc.body

    const scanIframe = () => {
      const els = collectSafeEditableElements(bodyRoot, { portalBody: true })
      for (const el of els) {
        if (!el.hasAttribute('data-cms-id')) {
          el.setAttribute('data-cms-id', computeStableCmsIdForIframe(iframe, el, bodyRoot))
        }
      }
    }

    scanIframe()
    api.applySavedToIframeDoc(doc)

    const disposers: (() => void)[] = []

    const imo = new MutationObserver(() => {
      scanIframe()
      api.applySavedToIframeDoc(doc)
    })
    imo.observe(bodyRoot, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: [
        'class',
        'style',
        'data-cms-type',
        'data-cms-id',
        'data-cms-dynamic',
        'data-dynamic',
        'data-api',
      ],
    })
    disposers.push(() => imo.disconnect())

    let resizeRo: ResizeObserver | null = null
    try {
      resizeRo = new ResizeObserver(() => {
        scanIframe()
        api.applySavedToIframeDoc(doc)
      })
      resizeRo.observe(bodyRoot)
      disposers.push(() => resizeRo?.disconnect())
    } catch {
      /* */
    }

    const periodicScan = window.setInterval(() => {
      if (!api.isEditModeRef.current) return
      scanIframe()
      api.applySavedToIframeDoc(doc)
    }, 3500)
    disposers.push(() => window.clearInterval(periodicScan))

    const onIframePointerDown = (e: PointerEvent) => {
      handleEditModePointerDown(
        e,
        bodyRoot,
        api.setSelected,
        api.setSelectedIframe,
        iframe,
        () => api.isEditModeRef.current,
        true,
        true,
      )
    }
    doc.addEventListener('pointerdown', onIframePointerDown, true)
    disposers.push(() => doc.removeEventListener('pointerdown', onIframePointerDown, true))

    const onIframeSubmit = (e: Event) => {
      if (api.isEditModeRef.current) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    doc.addEventListener('submit', onIframeSubmit, true)
    disposers.push(() => doc.removeEventListener('submit', onIframeSubmit, true))

    const onIframeRoute = () => {
      scanIframe()
      api.applySavedToIframeDoc(doc)
    }
    win.addEventListener('hashchange', onIframeRoute)
    win.addEventListener('popstate', onIframeRoute)
    disposers.push(() => {
      win.removeEventListener('hashchange', onIframeRoute)
      win.removeEventListener('popstate', onIframeRoute)
    })

    const cleanup = () => {
      disposers.forEach((d) => d())
    }
    iframeAttachmentCleanups.set(iframe, cleanup)
  } catch (e) {
    console.warn('[Admin] iframe access failed', e)
  }
}

export function AdminEditableWrapper({
  children,
  isEditMode,
  registerUniversalSave,
  uiLanguage,
}: {
  children: ReactNode
  isEditMode: boolean
  registerUniversalSave: (fn: () => Promise<void>) => void
  /** App language selector — drives which bilingual string is applied to the DOM. */
  uiLanguage: 'en' | 'ur'
}) {
  const rootRef = useRef<HTMLDivElement>(null)
  const uiLanguageRef = useRef(uiLanguage)
  uiLanguageRef.current = uiLanguage
  const pageCtx = useAdminUniversalPage()
  const pageSlug = pageCtx?.pageSlug ?? 'homepage'
  const uni = useUniversalEdit()
  const [selected, setSelected] = useState<HTMLElement | null>(null)
  const [selectedIframe, setSelectedIframe] = useState<HTMLIFrameElement | null>(null)
  const selectedScopeRef = useRef<HTMLElement | null>(null)
  const scanTimerRef = useRef<number | null>(null)
  const iframeScanTimerRef = useRef<number | null>(null)
  const autoSaveTimerRef = useRef<number | null>(null)
  const autoSaveInFlightRef = useRef(false)
  const autoSavePrimedRef = useRef(false)
  const lastSavedDigestRef = useRef('')
  const isEditModeRef = useRef(isEditMode)
  isEditModeRef.current = isEditMode

  const applySavedToIframeDoc = useCallback(
    (doc: Document) => {
      try {
        const map = uni?.editedByPage[pageSlug]
        if (!map || !doc.body) return
        const lang = uiLanguageRef.current
        for (const [eid, payload] of Object.entries(map)) {
          const node = doc.querySelector(`[data-cms-id="${cssEscapeSelector(eid)}"]`)
          if (node instanceof HTMLElement && isEditableUiElement(node)) {
            applyPayloadToElement(node, payload, lang)
          }
        }
      } catch {
        /* */
      }
    },
    [uni, pageSlug],
  )

  const scanAndAssign = useCallback(() => {
    const root = rootRef.current
    if (!root) return
    try {
      const els = collectSafeEditableElements(root)
      for (const el of els) {
        if (!el.hasAttribute('data-cms-id')) {
          el.setAttribute('data-cms-id', computeStableCmsId(el, root))
        }
      }
    } catch {
      /* never break UI */
    }
  }, [])

  const scheduleScan = useCallback(() => {
    if (scanTimerRef.current) window.cancelAnimationFrame(scanTimerRef.current)
    scanTimerRef.current = window.requestAnimationFrame(() => {
      scanTimerRef.current = null
      scanAndAssign()
    })
  }, [scanAndAssign])

  const scheduleIframeAttachAll = useCallback(() => {
    if (iframeScanTimerRef.current) window.cancelAnimationFrame(iframeScanTimerRef.current)
    iframeScanTimerRef.current = window.requestAnimationFrame(() => {
      iframeScanTimerRef.current = null
      if (!uni) return
      const api = {
        pageSlug,
        uni,
        setSelected,
        setSelectedIframe,
        isEditModeRef,
        applySavedToIframeDoc,
      }
      collectSameOriginIframes().forEach((fr) => attachIframeEditor(fr, api))
    })
  }, [uni, pageSlug, applySavedToIframeDoc])

  const reapplyMergedConfigEverywhere = useCallback(async () => {
    if (!uni) return
    try {
      await new Promise<void>((r) => requestAnimationFrame(() => r()))
      scanAndAssign()
      const { elements } = await fetchPageConfigRecord(pageSlug)
      if (import.meta.env.DEV) {
        console.info('[CMS] Admin refetched page-config', pageSlug, Object.keys(elements ?? {}).length, 'element ids')
      }
      const cur = uni.editedByPage[pageSlug] ?? {}
      const merged = mergePageLocalWithServer(cur, elements)
      uni.mergeServerElements(pageSlug, elements)
      const root = rootRef.current
      if (root) {
        for (const [eid, payload] of Object.entries(merged)) {
          try {
            const node = root.querySelector(`[data-cms-id="${cssEscapeSelector(eid)}"]`)
            if (node instanceof HTMLElement && isEditableUiElement(node)) {
              applyPayloadToElement(node, payload, uiLanguageRef.current)
            }
          } catch {
            /* */
          }
        }
      }
      collectSameOriginIframes().forEach((iframe) => {
        try {
          const doc = iframe.contentDocument
          if (!doc?.body) return
          for (const [eid, payload] of Object.entries(merged)) {
            try {
              const node = doc.querySelector(`[data-cms-id="${cssEscapeSelector(eid)}"]`)
              if (node instanceof HTMLElement && isEditableUiElement(node)) {
                applyPayloadToElement(node, payload, uiLanguageRef.current)
              }
            } catch {
              /* */
            }
          }
        } catch {
          /* */
        }
      })
      scheduleIframeAttachAll()
      if (import.meta.env.DEV) {
        console.info('[CMS] Admin reapplied merged config to DOM', pageSlug)
      }
    } catch (e) {
      if (import.meta.env.DEV) console.warn('[CMS] Admin refetch/reapply failed', pageSlug, e)
    }
  }, [uni, pageSlug, scanAndAssign, scheduleIframeAttachAll])

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    scanAndAssign()
    const mo = new MutationObserver(() => scheduleScan())
    mo.observe(root, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class', 'style', 'data-cms-type', 'data-cms-id', 'data-cms-dynamic', 'data-dynamic', 'data-api'],
    })
    return () => mo.disconnect()
  }, [scanAndAssign, scheduleScan])

  useEffect(() => {
    setSelected(null)
    setSelectedIframe(null)
  }, [pageSlug])

  useEffect(() => {
    if (!uni) return
    let alive = true
    void (async () => {
      try {
        await new Promise<void>((r) => requestAnimationFrame(() => r()))
        scanAndAssign()
        const { elements } = await fetchPageConfigRecord(pageSlug)
        if (!alive || !uni || !rootRef.current) return
        const cur = uni.editedByPage[pageSlug] ?? {}
        const merged = mergePageLocalWithServer(cur, elements)
        uni.mergeServerElements(pageSlug, elements)
        const root = rootRef.current
        for (const [eid, payload] of Object.entries(merged)) {
          try {
            const node = root.querySelector(`[data-cms-id="${cssEscapeSelector(eid)}"]`)
            if (node instanceof HTMLElement && isEditableUiElement(node)) {
              applyPayloadToElement(node, payload, uiLanguageRef.current)
            }
          } catch {
            /* */
          }
        }
        scheduleIframeAttachAll()
      } catch {
        /* */
      }
    })()
    return () => {
      alive = false
    }
  }, [pageSlug, uni, scanAndAssign, scheduleIframeAttachAll])

  const saveAll = useCallback(async () => {
    if (!uni) return
    try {
      const snapshot = uni.getEditedSnapshot()
      if (import.meta.env.DEV) {
        console.info('[CMS] Edited state before sync:', snapshot)
      }
      for (const [page, map] of Object.entries(snapshot)) {
        if (!map || Object.keys(map).length === 0) continue
        const res = await postAdminPageConfig({ page, elements: map, updatedAt: null })
        if (!res) throw new Error(`page-config save failed for ${page}`)
        uni.mergeServerElements(page, normalizeElementsFromApi(res.elements))
        window.dispatchEvent(new CustomEvent(CMS_UPDATED_EVENT, { detail: { page } }))
      }
      try {
        const ch = new BroadcastChannel('r360-page-config')
        ch.postMessage({ type: 'updated' })
        ch.close()
      } catch {
        /* */
      }
      window.dispatchEvent(new CustomEvent(CMS_UPDATED_EVENT, { detail: {} }))
    } catch (e) {
      console.error('[Admin] Universal page-config save failed:', e)
      throw e
    }
  }, [uni])

  useEffect(() => {
    registerUniversalSave(saveAll)
  }, [registerUniversalSave, saveAll])

  const currentPageDraftDigest = JSON.stringify(uni?.editedByPage[pageSlug] ?? {})

  useEffect(() => {
    if (!isEditMode || !uni) {
      autoSavePrimedRef.current = false
      if (autoSaveTimerRef.current !== null) {
        window.clearTimeout(autoSaveTimerRef.current)
        autoSaveTimerRef.current = null
      }
      return
    }
    if (!autoSavePrimedRef.current) {
      autoSavePrimedRef.current = true
      lastSavedDigestRef.current = currentPageDraftDigest
    }
  }, [isEditMode, uni, currentPageDraftDigest])

  useEffect(() => {
    if (!isEditMode || !uni) return
    if (!autoSavePrimedRef.current) return
    if (currentPageDraftDigest === lastSavedDigestRef.current) return

    if (autoSaveTimerRef.current !== null) {
      window.clearTimeout(autoSaveTimerRef.current)
    }

    autoSaveTimerRef.current = window.setTimeout(() => {
      autoSaveTimerRef.current = null
      if (autoSaveInFlightRef.current) return
      autoSaveInFlightRef.current = true
      const currentMap = uni.getEditedSnapshot()[pageSlug] ?? {}
      if (Object.keys(currentMap).length === 0) {
        lastSavedDigestRef.current = JSON.stringify(currentMap)
        autoSaveInFlightRef.current = false
        return
      }
      void postAdminPageConfig({ page: pageSlug, elements: currentMap, updatedAt: null })
        .then((res) => {
          uni.mergeServerElements(pageSlug, normalizeElementsFromApi(res.elements))
          lastSavedDigestRef.current = JSON.stringify(res.elements ?? {})
          window.dispatchEvent(new CustomEvent(CMS_UPDATED_EVENT, { detail: { page: pageSlug } }))
          try {
            const ch = new BroadcastChannel('r360-page-config')
            ch.postMessage({ type: 'updated', page: pageSlug })
            ch.close()
          } catch {
            /* BroadcastChannel unsupported */
          }
        })
        .catch((e) => {
          console.error('[Admin] Universal autosave failed:', e)
        })
        .finally(() => {
          autoSaveInFlightRef.current = false
        })
    }, 700)

    return () => {
      if (autoSaveTimerRef.current !== null) {
        window.clearTimeout(autoSaveTimerRef.current)
        autoSaveTimerRef.current = null
      }
    }
  }, [isEditMode, uni, pageSlug, currentPageDraftDigest])

  /** Document-level: select editable UI, block navigation, block form submit. */
  useEffect(() => {
    if (!isEditMode) return
    const onPointerDown = (e: PointerEvent) => {
      handleEditModePointerDown(e, rootRef.current, setSelected, setSelectedIframe, null, () => isEditModeRef.current)
    }
    const onSubmitCapture = (ev: Event) => {
      ev.preventDefault()
      ev.stopPropagation()
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('submit', onSubmitCapture, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('submit', onSubmitCapture, true)
    }
  }, [isEditMode])

  useEffect(() => {
    if (!isEditMode) {
      setSelected(null)
      setSelectedIframe(null)
    }
  }, [isEditMode])

  /** Single-element scope highlight (no global page highlight). */
  useEffect(() => {
    selectedScopeRef.current?.classList.remove('cms-active-scope')
    if (selected) {
      selected.classList.add('cms-active-scope')
      selectedScopeRef.current = selected
    } else {
      selectedScopeRef.current = null
    }
  }, [selected])

  /** Click outside the active element + panel closes the editor (bubble phase). */
  useEffect(() => {
    if (!isEditMode || !selected) return
    const fn = (e: PointerEvent) => {
      const t = e.target
      if (t instanceof Element && t.closest('.r360-universal-editor')) return
      if (t instanceof Node && isDescendantInComposedTree(selected, t)) return
      setSelected(null)
      setSelectedIframe(null)
    }
    document.addEventListener('pointerdown', fn, false)
    return () => document.removeEventListener('pointerdown', fn, false)
  }, [isEditMode, selected])

  /** After auto-save, sync other tabs / devices via refetch. */
  useEffect(() => {
    if (!uni) return
    const onCms = (ev: Event) => {
      const ce = ev as CustomEvent<{ page?: string }>
      if (ce.detail?.page && ce.detail.page !== pageSlug) return
      if (import.meta.env.DEV) {
        console.info('[CMS] cms-updated in admin, reloading page-config for', pageSlug)
      }
      void reapplyMergedConfigEverywhere()
    }
    window.addEventListener(CMS_UPDATED_EVENT, onCms as EventListener)
    return () => window.removeEventListener(CMS_UPDATED_EVENT, onCms as EventListener)
  }, [uni, pageSlug, reapplyMergedConfigEverywhere])

  /** Same-origin iframes (global): inject styles, attach listeners, sync with main edit mode. */
  useEffect(() => {
    if (!uni) return

    const api = {
      pageSlug,
      uni,
      setSelected,
      setSelectedIframe,
      isEditModeRef,
      applySavedToIframeDoc,
    }

    const onIframeLoad = () => scheduleIframeAttachAll()

    const hookIframe = (iframe: HTMLIFrameElement) => {
      if (iframe.dataset.r360UniversalIframeLoadHook === '1') return
      iframe.dataset.r360UniversalIframeLoadHook = '1'
      iframe.addEventListener('load', onIframeLoad)
    }

    collectSameOriginIframes().forEach((fr) => {
      hookIframe(fr)
      attachIframeEditor(fr, api)
    })

    document.querySelectorAll('iframe').forEach((n) => {
      if (n instanceof HTMLIFrameElement) hookIframe(n)
    })

    const mo = new MutationObserver((mutations) => {
      if (mutationAddsIframe(mutations)) scheduleIframeAttachAll()
    })
    mo.observe(document.documentElement, { childList: true, subtree: true })

    /** Portals often hydrate after first paint — rescan once so CMS ids and listeners attach. */
    const deferredRescan = window.setTimeout(() => scheduleIframeAttachAll(), 400)

    return () => {
      window.clearTimeout(deferredRescan)
      mo.disconnect()
      document.querySelectorAll('iframe').forEach((n) => {
        if (n instanceof HTMLIFrameElement) {
          n.removeEventListener('load', onIframeLoad)
          delete n.dataset.r360UniversalIframeLoadHook
          iframeAttachmentCleanups.get(n)?.()
          iframeAttachmentCleanups.delete(n)
        }
      })
    }
  }, [uni, pageSlug, applySavedToIframeDoc, scheduleIframeAttachAll, isEditMode])

  /** Keep iframe html/body class in sync when toggling edit mode (without full reattach). */
  useEffect(() => {
    collectSameOriginIframes().forEach((iframe) => {
      try {
        const doc = iframe.contentDocument
        syncIframeDocumentsEditMode(doc ?? null, isEditMode)
      } catch {
        /* */
      }
    })
    if (isEditMode) scheduleIframeAttachAll()
  }, [isEditMode, scheduleIframeAttachAll])

  return (
    <div
      ref={rootRef}
      className="r360-admin-universal-root"
      data-edit-mode={isEditMode ? 'true' : 'false'}
      data-cms-skip=""
    >
      {children}
      {isEditMode && selected ?
        <UniversalEditorPanel
          key={selected.getAttribute('data-cms-id') ?? 'sel'}
          element={selected}
          pageSlug={pageSlug}
          containingIframe={selectedIframe}
          uiLanguage={uiLanguage}
          existingDraft={
            uni?.editedByPage[pageSlug]?.[selected.getAttribute('data-cms-id') || ''] ?? null
          }
          onClose={() => {
            setSelected(null)
            setSelectedIframe(null)
          }}
        />
      : null}
    </div>
  )
}

function cssEscapeSelector(id: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(id)
  }
  return id.replace(/\\/g, '\\\\').replace(/"/g, '\\"')
}
