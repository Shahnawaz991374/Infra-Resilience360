import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { fetchPageConfigRecord, postAdminPageConfig } from '../services/pageConfig'
import { useAdminUniversalPage } from './AdminUniversalPageContext'
import { UniversalEditorPanel } from './UniversalEditorPanel'
import { isEditableUiElement } from './cmsUiPolicy'
import {
  applyPayloadToElement,
  collectSafeEditableElements,
  computeStableCmsId,
  computeStableCmsIdForIframe,
} from './universalDom'
import { useUniversalEdit } from './UniversalEditContext'
import './universalEdit.css'

function handleEditModePointerDown(
  e: PointerEvent,
  root: Element | null,
  setSelected: (el: HTMLElement | null) => void,
  setSelectedIframe: (fr: HTMLIFrameElement | null) => void,
  iframe: HTMLIFrameElement | null,
  isEditModeActive: () => boolean,
): void {
  if (!isEditModeActive()) return
  if (e.button !== 0) return
  const t = e.target
  if (!(t instanceof Element)) return
  if (t.closest('.r360-universal-editor')) return
  if (t.closest('.r360-admin-app-shell')) return
  if (t.closest('[data-r360-admin-skip-capture="true"]')) return
  if (t.closest('.hp-wysiwyg-pop')) return
  if (t.closest('.hp-edit-target')) return
  if (t.closest('input, textarea, select, option, label')) return
  if (t.closest('.leaflet-container, .leaflet-control')) return

  if (!root || !root.contains(t)) return

  let node: Element | null = t
  while (node && root.contains(node)) {
    if (node instanceof HTMLElement && isEditableUiElement(node)) {
      e.preventDefault()
      e.stopPropagation()
      e.stopImmediatePropagation()
      setSelected(node)
      setSelectedIframe(iframe)
      return
    }
    node = node.parentElement
  }

  const nav = t.closest(
    'a[href], button, [role="button"], input[type="submit"], input[type="button"], input[type="reset"]',
  )
  if (nav) {
    e.preventDefault()
    e.stopPropagation()
  }
}

export function AdminEditableWrapper({
  children,
  isEditMode,
  registerUniversalSave,
}: {
  children: ReactNode
  isEditMode: boolean
  registerUniversalSave: (fn: () => Promise<void>) => void
}) {
  const rootRef = useRef<HTMLDivElement>(null)
  const pageCtx = useAdminUniversalPage()
  const pageSlug = pageCtx?.pageSlug ?? 'homepage'
  const uni = useUniversalEdit()
  const [selected, setSelected] = useState<HTMLElement | null>(null)
  const [selectedIframe, setSelectedIframe] = useState<HTMLIFrameElement | null>(null)
  const scanTimerRef = useRef<number | null>(null)
  const isEditModeRef = useRef(isEditMode)
  isEditModeRef.current = isEditMode

  const scanAndAssign = useCallback(() => {
    const root = rootRef.current
    if (!root) return
    try {
      const els = collectSafeEditableElements(root)
      for (const el of els) {
        if (!el.hasAttribute('data-cms-id')) {
          el.setAttribute('data-cms-id', computeStableCmsId(el, root))
        }
        el.classList.add('r360-admin-edit-highlight')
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
    if (!uni || pageSlug === 'homepage') return
    let alive = true
    void (async () => {
      try {
        await new Promise<void>((r) => requestAnimationFrame(() => r()))
        scanAndAssign()
        const { elements } = await fetchPageConfigRecord(pageSlug)
        if (!alive || !uni || !rootRef.current) return
        uni.mergeServerElements(pageSlug, elements)
        const root = rootRef.current
        for (const [eid, payload] of Object.entries(elements)) {
          try {
            const node = root.querySelector(`[data-cms-id="${cssEscapeSelector(eid)}"]`)
            if (node instanceof HTMLElement && isEditableUiElement(node)) applyPayloadToElement(node, payload)
          } catch {
            /* */
          }
        }
      } catch {
        /* */
      }
    })()
    return () => {
      alive = false
    }
  }, [pageSlug, uni, scanAndAssign])

  const saveAll = useCallback(async () => {
    if (!uni) return
    try {
      for (const [page, map] of Object.entries(uni.editedByPage)) {
        if (!map || Object.keys(map).length === 0) continue
        await postAdminPageConfig({ page, elements: map, updatedAt: null })
      }
      try {
        const ch = new BroadcastChannel('r360-page-config')
        ch.postMessage({ type: 'updated' })
        ch.close()
      } catch {
        /* */
      }
    } catch (e) {
      console.error('[Admin] Universal page-config save failed:', e)
    }
  }, [uni])

  useEffect(() => {
    registerUniversalSave(saveAll)
  }, [registerUniversalSave, saveAll])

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

  /** Same-origin iframes: assign CMS ids, load/apply page config, capture selection + nav lock. */
  useEffect(() => {
    const root = rootRef.current
    if (!root || !uni) return

    const disposers: (() => void)[] = []

    const applySavedToIframeDoc = (doc: Document) => {
      try {
        const map = uni.editedByPage[pageSlug]
        if (!map || !doc.body) return
        for (const [eid, payload] of Object.entries(map)) {
          const node = doc.querySelector(`[data-cms-id="${cssEscapeSelector(eid)}"]`)
          if (node instanceof HTMLElement && isEditableUiElement(node)) applyPayloadToElement(node, payload)
        }
      } catch {
        /* */
      }
    }

    const wireIframe = (iframe: HTMLIFrameElement) => {
      if (iframe.dataset.r360UniversalIframeBound === '1' || iframe.dataset.r360UniversalIframeSkip === '1') return
      if (iframe.dataset.r360UniversalIframeWiring === '1') return
      iframe.dataset.r360UniversalIframeWiring = '1'

      const run = () => {
        try {
          const doc = iframe.contentDocument
          const win = iframe.contentWindow
          if (!doc?.body || !win) return

          iframe.dataset.r360UniversalIframeBound = '1'
          delete iframe.dataset.r360UniversalIframeWiring
          doc.documentElement.classList.toggle('r360-admin-edit-mode', isEditModeRef.current)
          doc.body.classList.toggle('r360-admin-edit-mode', isEditModeRef.current)

          const bodyRoot = doc.body

          const scanIframe = () => {
            const els = collectSafeEditableElements(bodyRoot)
            for (const el of els) {
              if (!el.hasAttribute('data-cms-id')) {
                el.setAttribute('data-cms-id', computeStableCmsIdForIframe(iframe, el, bodyRoot))
              }
              el.classList.add('r360-admin-edit-highlight')
            }
          }
          scanIframe()
          applySavedToIframeDoc(doc)

          const imo = new MutationObserver(() => {
            scanIframe()
            applySavedToIframeDoc(doc)
          })
          imo.observe(bodyRoot, {
            subtree: true,
            childList: true,
            attributes: true,
            attributeFilter: ['class', 'style', 'data-cms-type', 'data-cms-id', 'data-cms-dynamic', 'data-dynamic', 'data-api'],
          })
          disposers.push(() => imo.disconnect())

          const onIframePointerDown = (e: PointerEvent) => {
            handleEditModePointerDown(e, bodyRoot, setSelected, setSelectedIframe, iframe, () => isEditModeRef.current)
          }
          doc.addEventListener('pointerdown', onIframePointerDown, true)
          disposers.push(() => doc.removeEventListener('pointerdown', onIframePointerDown, true))

          const onIframeSubmit = (e: Event) => {
            if (isEditModeRef.current) {
              e.preventDefault()
              e.stopPropagation()
            }
          }
          doc.addEventListener('submit', onIframeSubmit, true)
          disposers.push(() => doc.removeEventListener('submit', onIframeSubmit, true))
        } catch (err) {
          console.warn('[Admin] iframe not accessible', err)
          iframe.dataset.r360UniversalIframeSkip = '1'
          delete iframe.dataset.r360UniversalIframeWiring
        }
      }

      iframe.addEventListener('load', run)
      disposers.push(() => iframe.removeEventListener('load', run))
      run()
    }

    root.querySelectorAll('iframe').forEach(wireIframe)

    const mo = new MutationObserver(() => {
      root.querySelectorAll('iframe').forEach((fr) => {
        if (fr.dataset.r360UniversalIframeBound !== '1' && fr.dataset.r360UniversalIframeSkip !== '1') wireIframe(fr)
      })
    })
    mo.observe(root, { childList: true, subtree: true })
    disposers.push(() => mo.disconnect())

    return () => {
      disposers.forEach((d) => d())
      root.querySelectorAll('iframe').forEach((fr) => {
        delete fr.dataset.r360UniversalIframeBound
        delete fr.dataset.r360UniversalIframeSkip
        delete fr.dataset.r360UniversalIframeWiring
      })
    }
  }, [pageSlug, uni, isEditMode])

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    try {
      root.querySelectorAll('iframe').forEach((iframe) => {
        try {
          const doc = iframe.contentDocument
          if (doc?.body) {
            doc.body.classList.toggle('r360-admin-edit-mode', isEditMode)
            doc.documentElement.classList.toggle('r360-admin-edit-mode', isEditMode)
          }
        } catch {
          /* */
        }
      })
    } catch {
      /* */
    }
  }, [isEditMode])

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
