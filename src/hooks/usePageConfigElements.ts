import { useCallback, useEffect, useRef, useState } from 'react'
import type { UniversalElementPayload } from '../admin/universalEditTypes'
import { CMS_UPDATED_EVENT } from '../admin/cmsEditorScope'
import { fetchPageConfigRecord } from '../services/pageConfig'
import { sameOriginApiBase } from '../services/cmsApiOrigin'

/** Longer interval reduces noise and server load; updates still arrive via events/BroadcastChannel. */
const CMS_POLL_MS = 10_000

/**
 * Loads Mongo `page_config.elements` for a single `page` slug and refetches on `cms-updated`.
 */
export function usePageConfigElements(page: string) {
  const [elements, setElements] = useState<Record<string, UniversalElementPayload>>({})
  const [updatedAt, setUpdatedAt] = useState<string | null>(null)
  const lastUpdatedRef = useRef<string | null>(null)

  const reload = useCallback(async () => {
    try {
      const r = await fetchPageConfigRecord(page)
      setElements(r.elements ?? {})
      setUpdatedAt(r.updatedAt ?? null)
    } catch (err) {
      console.error('[CMS] page-config load failed (Mongo-only)', page, err)
      setElements({})
      setUpdatedAt(null)
    }
  }, [page])

  useEffect(() => {
    void reload()
    const onCms = () => {
      void reload()
    }
    window.addEventListener(CMS_UPDATED_EVENT, onCms as EventListener)

    /** Admin runs in another tab (`admin.html`); `cms-updated` does not cross tabs — mirror PublicPageConfigHydration. */
    let ch: BroadcastChannel | null = null
    try {
      ch = new BroadcastChannel('r360-page-config')
      ch.onmessage = () => {
        void reload()
      }
    } catch {
      /* BroadcastChannel unsupported */
    }

    return () => {
      window.removeEventListener(CMS_UPDATED_EVENT, onCms as EventListener)
      ch?.close()
    }
  }, [reload])

  /** Cross-device / other browsers: Mongo `updatedAt` is the source of truth. */
  useEffect(() => {
    if (!page.trim()) return
    lastUpdatedRef.current = null
    const q = encodeURIComponent(page)
    const checkForUpdates = async () => {
      try {
        const res = await fetch(`${sameOriginApiBase()}/api/cms?page=${q}`, { cache: 'no-store' })
        if (!res.ok) return
        const data = (await res.json()) as { updatedAt?: string | null }
        const updatedAt =
          data?.updatedAt != null ? String(data.updatedAt) : null
        if (!updatedAt) return
        if (lastUpdatedRef.current !== null && updatedAt !== lastUpdatedRef.current) {
          if (import.meta.env.DEV) {
            console.log('[cms] page-config updatedAt changed → reload', updatedAt)
          }
          void reload()
        }
        lastUpdatedRef.current = updatedAt
      } catch (e) {
        console.error('Polling failed', e)
      }
    }
    void checkForUpdates()
    const interval = setInterval(checkForUpdates, CMS_POLL_MS)
    return () => clearInterval(interval)
  }, [page, reload])

  useEffect(() => {
    const onFocus = () => {
      void reload()
    }
    const onPageShow = (ev: PageTransitionEvent) => {
      if (ev.persisted) void reload()
    }
    window.addEventListener('focus', onFocus)
    window.addEventListener('pageshow', onPageShow)
    return () => {
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [reload])

  return { elements, reload, updatedAt }
}
