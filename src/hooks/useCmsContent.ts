import { useCallback, useEffect, useMemo, useState } from 'react'
import type { UniversalElementPayload } from '../admin/universalEditTypes'
import { cmsQuerySectionToPageSlug } from '../admin/sectionPageSlug'
import { CMS_UPDATED_EVENT } from '../admin/cmsEditorScope'
import { getCmsElement } from '../utils/getCmsElement'
import { mergeCms } from '../utils/mergeCms'
import { migrateToBilingual, resolveBilingual } from '../utils/bilingualText'
import { fetchPageConfigRecord, invalidatePageConfigFetchCache, type PageConfigRecordPayload } from '../services/pageConfig'

export type UseCmsContentOptions = {
  /** Bilingual resolution for `text()`; defaults to `"en"`. */
  language?: 'en' | 'ur'
}

/**
 * Stable element ids for optional full-portal iframe URLs stored in Mongo `page_config.elements`.
 * Admin: add an element with this id, set `media.url` to the iframe document URL (Mongo/S3-backed URL only).
 */
export const CMS_PORTAL_IFRAME_IDS = {
  pgbc: 'portalIframe.pgbc',
  materialHubs: 'portalIframe.materialHubs',
  retrofitCalculator: 'portalIframe.retrofitCalculator',
  smartConstruction: 'portalIframe.smartConstruction',
  disasterDashboard: 'portalIframe.disasterDashboard',
  liveEarthquakeEmbed: 'portalIframe.liveEarthquake',
} as const

/** Prefer Mongo `elements[id].media.url` then `media.src` (no path construction). */
export function readPortalIframeUrl(
  elements: Record<string, UniversalElementPayload> | undefined,
  elementId: string,
): string {
  const el = getCmsElement(elements, elementId)
  const m = el?.media
  return String(m?.url || m?.src || '').trim()
}

const emptyTextPayload: UniversalElementPayload = { text: migrateToBilingual('') }

function readElementTextFromRecord(
  record: PageConfigRecordPayload | null,
  elementId: string,
  _fallback: string,
  language: 'en' | 'ur',
): string {
  if (!record) return ''
  const el = getCmsElement(record.elements, elementId)
  const merged = mergeCms(emptyTextPayload, el)
  return resolveBilingual(merged.text, language, '')
}

function readElementMediaUrlFromRecord(
  record: PageConfigRecordPayload | null,
  elementId: string,
  _fallback: string,
): string {
  if (!record) return ''
  const el = getCmsElement(record.elements, elementId)
  const m = el?.media
  return String(m?.url || m?.src || '').trim()
}

/**
 * Loads Mongo `page_config` for a logical section (camelCase section key, kebab slug, or `homepage`).
 * Uses the same payload and short cache as {@link fetchPageConfigRecord} (aligned with `usePageConfigElements`).
 *
 * For in-app sections that already sit under {@link PageConfigElementsProvider}, prefer `CmsText` / `CmsSectionHeading`.
 * Use this hook for embedded routes, secondary consumers, or explicit `page_config` reads without context.
 */
export function useCmsContent(section: string, opts?: UseCmsContentOptions) {
  const language = opts?.language ?? 'en'
  const pageSlug = useMemo(() => cmsQuerySectionToPageSlug(section), [section])

  const [data, setData] = useState<PageConfigRecordPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const record = await fetchPageConfigRecord(pageSlug)
      setData(record)
    } catch (e) {
      setData(null)
      setError(e instanceof Error ? e : new Error(String(e)))
    } finally {
      setLoading(false)
    }
  }, [pageSlug])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    const onCms = () => {
      invalidatePageConfigFetchCache(pageSlug)
      void load()
    }
    window.addEventListener(CMS_UPDATED_EVENT, onCms as EventListener)
    let ch: BroadcastChannel | null = null
    try {
      ch = new BroadcastChannel('r360-page-config')
      ch.onmessage = () => {
        invalidatePageConfigFetchCache(pageSlug)
        void load()
      }
    } catch {
      /* unsupported */
    }
    return () => {
      window.removeEventListener(CMS_UPDATED_EVENT, onCms as EventListener)
      ch?.close()
    }
  }, [load, pageSlug])

  const text = useCallback(
    (elementId: string, fallback: string) => readElementTextFromRecord(data, elementId, fallback, language),
    [data, language],
  )

  const mediaUrl = useCallback(
    (elementId: string, fallback = '') => readElementMediaUrlFromRecord(data, elementId, fallback),
    [data],
  )

  const iframeUrl = useCallback(
    (elementId: string, _fallback = '') => readPortalIframeUrl(data?.elements, elementId),
    [data],
  )

  return useMemo(
    () => ({
      data,
      loading,
      error,
      reload: load,
      pageSlug,
      text,
      mediaUrl,
      iframeUrl,
    }),
    [data, loading, error, load, pageSlug, text, mediaUrl, iframeUrl],
  )
}
