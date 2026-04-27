import { useCallback, useEffect, useRef } from 'react'
import { CMS_UPDATED_EVENT } from '../admin/cmsEditorScope'
import { sectionKeyToPageSlug } from '../admin/sectionPageSlug'
import { fetchPageConfigRecord } from '../services/pageConfig'
import { applyPublicPageConfigToDom } from '../services/applyPublicPageConfig'
import { sameOriginApiBase } from '../services/cmsApiOrigin'
import type { UniversalElementPayload } from '../admin/universalEditTypes'
import type { SectionKey } from '../types/sectionKeys'

const CMS_POLL_MS = 10_000

type Props = {
  activeSection: SectionKey | null
  /** App language — selects which stored string is applied to the DOM. */
  uiLanguage: 'en' | 'ur'
}

/**
 * Loads Mongo `page_config` for the current section and applies it to the live DOM on the public app,
 * including same-origin portal iframes — matching what admins save from edit mode.
 */
export function PublicPageConfigHydration({ activeSection, uiLanguage }: Props) {
  const pageSlug = sectionKeyToPageSlug(activeSection)
  const elementsRef = useRef<Record<string, UniversalElementPayload>>({})
  const applyTimerRef = useRef<number | null>(null)
  const lastUpdatedPollRef = useRef<string | null>(null)

  const applyLatest = useCallback(() => {
    const root = document.getElementById('root')
    if (!root) return
    applyPublicPageConfigToDom(root, elementsRef.current, uiLanguage)
  }, [uiLanguage])

  const scheduleApply = useCallback(() => {
    if (applyTimerRef.current !== null) {
      window.cancelAnimationFrame(applyTimerRef.current)
    }
    applyTimerRef.current = window.requestAnimationFrame(() => {
      applyTimerRef.current = null
      applyLatest()
    })
  }, [applyLatest])

  const loadFromServer = useCallback(async () => {
    try {
      const record = await fetchPageConfigRecord(pageSlug)
      const elements = record.elements ?? {}
      elementsRef.current = elements
      if (import.meta.env.DEV) {
        console.info('[CMS] LOADED page-config', pageSlug, elements)
      }
      applyLatest()
      if (import.meta.env.DEV) {
        console.info('[CMS] APPLIED page-config to DOM', pageSlug)
      }
    } catch (e) {
      if (import.meta.env.DEV) console.warn('[CMS] page-config fetch failed', pageSlug, e)
    }
  }, [pageSlug, applyLatest])

  useEffect(() => {
    void loadFromServer()
  }, [loadFromServer])

  useEffect(() => {
    const onUpdated = (ev: Event) => {
      const ce = ev as CustomEvent<{ page?: string }>
      if (ce.detail?.page && ce.detail.page !== pageSlug) return
      if (import.meta.env.DEV) {
        console.info('[CMS] cms-updated event, refetching page-config', pageSlug, ev.type)
      }
      void loadFromServer()
    }
    window.addEventListener(CMS_UPDATED_EVENT, onUpdated as EventListener)

    let ch: BroadcastChannel | null = null
    try {
      ch = new BroadcastChannel('r360-page-config')
      ch.onmessage = () => {
        void loadFromServer()
      }
    } catch {
      /* */
    }

    const onVis = () => {
      if (document.visibilityState === 'visible') void loadFromServer()
    }
    const onPageShow = (ev: PageTransitionEvent) => {
      if (ev.persisted) void loadFromServer()
    }
    document.addEventListener('visibilitychange', onVis)
    const onFocus = () => {
      void loadFromServer()
    }
    window.addEventListener('focus', onFocus)
    window.addEventListener('pageshow', onPageShow)

    lastUpdatedPollRef.current = null
    const checkForUpdates = async () => {
      if (document.visibilityState !== 'visible') return
      if (!pageSlug.trim()) return
      try {
        const q = encodeURIComponent(pageSlug)
        const res = await fetch(`${sameOriginApiBase()}/api/page-config?page=${q}`, { cache: 'no-store' })
        if (!res.ok) return
        const data = (await res.json()) as { updatedAt?: string | null }
        const updatedAt =
          data?.updatedAt != null ? String(data.updatedAt) : null
        if (!updatedAt) return
        if (lastUpdatedPollRef.current !== null && updatedAt !== lastUpdatedPollRef.current) {
          if (import.meta.env.DEV) {
            console.log('[cms] page-config updatedAt changed → refetch', pageSlug, updatedAt)
          }
          void loadFromServer()
        }
        lastUpdatedPollRef.current = updatedAt
      } catch (e) {
        console.error('Polling failed', e)
      }
    }
    void checkForUpdates()
    const poll = window.setInterval(checkForUpdates, CMS_POLL_MS)

    return () => {
      window.removeEventListener(CMS_UPDATED_EVENT, onUpdated as EventListener)
      ch?.close()
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('pageshow', onPageShow)
      window.clearInterval(poll)
    }
  }, [pageSlug, loadFromServer])

  useEffect(() => {
    const root = document.getElementById('root')
    if (!root) return

    const mo = new MutationObserver(() => {
      scheduleApply()
    })
    mo.observe(root, {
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
    return () => mo.disconnect()
  }, [pageSlug, scheduleApply])

  return null
}
