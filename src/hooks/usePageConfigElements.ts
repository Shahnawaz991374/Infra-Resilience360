import { useCallback, useEffect, useRef, useState } from 'react'
import type { UniversalElementPayload } from '../admin/universalEditTypes'
import { CMS_UPDATED_EVENT } from '../admin/cmsEditorScope'
import { fetchPageConfigRecord, invalidatePageConfigFetchCache } from '../services/pageConfig'
import { fetchCMSPage } from '../services/cmsService'
import type { PageConfigLoadStatus } from '../context/PageConfigElementsContext'

/** Longer interval as backup; primary updates use Socket.IO `cms:update` / `ui_updated` and BroadcastChannel. */
const CMS_POLL_MS = 10_000

/**
 * Loads Mongo `page_config.elements` for a single `page` slug and refetches on `cms-updated`
 * (from `App.tsx` when Socket.IO `cms:update` / `ui_updated` fires), BroadcastChannel, and `updatedAt` polling.
 */
export function usePageConfigElements(page: string) {
  const [elements, setElements] = useState<Record<string, UniversalElementPayload>>({})
  const [updatedAt, setUpdatedAt] = useState<string | null>(null)
  const [loadStatus, setLoadStatus] = useState<PageConfigLoadStatus>('loading')
  const [loadError, setLoadError] = useState<string | null>(null)
  const lastUpdatedRef = useRef<string | null>(null)

  const reload = useCallback(async () => {
    setLoadStatus('loading')
    setLoadError(null)
    try {
      const r = await fetchPageConfigRecord(page)
      setElements(r.elements ?? {})
      setUpdatedAt(r.updatedAt ?? null)
      setLoadStatus('ready')
    } catch (err) {
      console.error('[CMS] page-config load failed (Mongo-only)', page, err)
      setElements({})
      setUpdatedAt(null)
      setLoadStatus('error')
      setLoadError(err instanceof Error ? err.message : 'Failed to load page configuration')
    }
  }, [page])

  useEffect(() => {
    void reload()
    const onCms = () => {
      invalidatePageConfigFetchCache(page)
      void reload()
    }
    window.addEventListener(CMS_UPDATED_EVENT, onCms as EventListener)

    let ch: BroadcastChannel | null = null
    try {
      ch = new BroadcastChannel('r360-page-config')
      ch.onmessage = () => {
        invalidatePageConfigFetchCache(page)
        void reload()
      }
    } catch {
      /* BroadcastChannel unsupported */
    }

    return () => {
      window.removeEventListener(CMS_UPDATED_EVENT, onCms as EventListener)
      ch?.close()
    }
  }, [reload, page])

  /** Cross-device / other browsers: Mongo `updatedAt` is the source of truth. */
  useEffect(() => {
    if (!page.trim()) return
    lastUpdatedRef.current = null
    const checkForUpdates = async () => {
      try {
        const data = (await fetchCMSPage(page)) as { updatedAt?: unknown }
        const updatedAtPoll =
          data.updatedAt != null ? String(data.updatedAt as string) : null
        if (!updatedAtPoll) return
        if (lastUpdatedRef.current !== null && updatedAtPoll !== lastUpdatedRef.current) {
          if (import.meta.env.DEV) {
            console.log('[cms] page-config updatedAt changed → reload', updatedAtPoll)
          }
          invalidatePageConfigFetchCache(page)
          void reload()
        }
        lastUpdatedRef.current = updatedAtPoll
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

  return { elements, reload, updatedAt, loadStatus, loadError }
}
