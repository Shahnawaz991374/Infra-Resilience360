import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { fetchPageConfigRecord, postAdminPageConfig } from '../services/pageConfig'
import { useAdminUniversalPage } from './AdminUniversalPageContext'
import { UniversalEditorPanel } from './UniversalEditorPanel'
import { applyPayloadToElement, collectEditableElements, computeStableCmsId } from './universalDom'
import { useUniversalEdit } from './UniversalEditContext'
import './universalEdit.css'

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
  const scanTimerRef = useRef<number | null>(null)

  const scanAndAssign = useCallback(() => {
    const root = rootRef.current
    if (!root) return
    try {
      const els = collectEditableElements(root)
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

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    scanAndAssign()
    const mo = new MutationObserver(() => scheduleScan())
    mo.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style'] })
    return () => mo.disconnect()
  }, [scanAndAssign, scheduleScan])

  useEffect(() => {
    setSelected(null)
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
            if (node instanceof HTMLElement) applyPayloadToElement(node, payload)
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

  useEffect(() => {
    if (!isEditMode) {
      setSelected(null)
      return
    }
    const root = rootRef.current
    if (!root) return

    const onClick = (e: MouseEvent) => {
      const t = e.target
      if (!(t instanceof Element)) return
      if (!root.contains(t)) return
      if (t.closest('.r360-admin-app-shell') || t.closest('.r360-universal-editor')) return
      if (t.closest('.hp-edit-target') || t.closest('.hp-wysiwyg-pop')) return
      const hit = t.closest('[data-cms-id]')
      if (!(hit instanceof HTMLElement)) return
      e.preventDefault()
      e.stopPropagation()
      setSelected(hit)
    }

    root.addEventListener('click', onClick, true)
    return () => root.removeEventListener('click', onClick, true)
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
          onClose={() => setSelected(null)}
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
