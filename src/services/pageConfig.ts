import { buildApiTargets } from './apiBase'
import { adminJsonHeaders } from './adminApi'
import type { UniversalElementPayload } from '../admin/universalEditTypes'
import type { CmsMediaLibraryItem } from '../types/cmsMedia'

function dedupeCmsMediaLists(
  a: CmsMediaLibraryItem[] | undefined,
  b: CmsMediaLibraryItem[] | undefined,
): CmsMediaLibraryItem[] {
  const byKey = new Map<string, CmsMediaLibraryItem>()
  for (const row of [...(a ?? []), ...(b ?? [])]) {
    if (!row || typeof row !== 'object') continue
    const k = String(row.id || row.url || '')
    if (!k) continue
    if (!byKey.has(k)) byKey.set(k, row)
  }
  return [...byKey.values()]
}

export type PageConfigRecordPayload = {
  page: string
  elements: Record<string, UniversalElementPayload>
  updatedAt: string | null
  /** S3-backed assets registered for this page slug (Mongo media library). */
  mediaLibrary?: CmsMediaLibraryItem[]
  /** Optional extra media rows from API (`media` + `mediaLibrary` merged). */
  mergedMedia?: CmsMediaLibraryItem[]
}

/** Normalize API elements field (legacy array or map). */
export function normalizeElementsFromApi(raw: unknown): Record<string, UniversalElementPayload> {
  if (!raw) return {}
  if (Array.isArray(raw)) {
    const o: Record<string, UniversalElementPayload> = {}
    for (const row of raw) {
      if (row && typeof row === 'object' && 'id' in row) {
        const id = String((row as { id: unknown }).id)
        const { id: _drop, ...rest } = row as { id: string } & UniversalElementPayload
        o[id] = rest
      }
    }
    return o
  }
  if (typeof raw === 'object') return raw as Record<string, UniversalElementPayload>
  return {}
}

export async function fetchPageConfigRecord(page: string): Promise<PageConfigRecordPayload> {
  const q = encodeURIComponent(page)
  for (const base of buildApiTargets(`/api/page-config?page=${q}`)) {
    try {
      const res = await fetch(base, { cache: 'no-store' })
      if (!res.ok) continue
      const data = (await res.json()) as Record<string, unknown>
      const rawLib = data.mediaLibrary
      const rawExtra = data.media
      const lib = Array.isArray(rawLib) ? (rawLib as CmsMediaLibraryItem[]) : []
      const extra = Array.isArray(rawExtra) ? (rawExtra as CmsMediaLibraryItem[]) : []
      const mergedMedia = dedupeCmsMediaLists(extra, lib)
      return {
        page: typeof data.page === 'string' ? data.page : page,
        elements: normalizeElementsFromApi(data.elements),
        updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : null,
        ...(lib.length ? { mediaLibrary: lib } : {}),
        ...(mergedMedia.length ? { mergedMedia } : {}),
      }
    } catch {
      /* next */
    }
  }
  return { page, elements: {}, updatedAt: null }
}

export async function postAdminPageConfig(body: PageConfigRecordPayload): Promise<PageConfigRecordPayload | null> {
  const payload = { page: body.page, elements: body.elements }
  if (import.meta.env.DEV) {
    console.info('[CMS] POST page-config', payload.page, 'element keys:', Object.keys(body.elements ?? {}))
  }
  let lastFailure = ''
  for (const base of buildApiTargets('/api/admin/page-config')) {
    try {
      const res = await fetch(base, {
        method: 'POST',
        headers: adminJsonHeaders(),
        credentials: 'include',
        body: JSON.stringify(payload),
      })
      const text = await res.text()
      if (!res.ok) {
        lastFailure = `${res.status} ${text.slice(0, 400)}`
        console.warn('[CMS] POST /api/admin/page-config failed', base, lastFailure)
        continue
      }
      const data = JSON.parse(text) as Record<string, unknown>
      const rawLib = data.mediaLibrary
      const rawExtra = data.media
      const lib = Array.isArray(rawLib) ? (rawLib as CmsMediaLibraryItem[]) : []
      const extra = Array.isArray(rawExtra) ? (rawExtra as CmsMediaLibraryItem[]) : []
      const mergedMedia = dedupeCmsMediaLists(extra, lib)
      if (import.meta.env.DEV) {
        console.info('[CMS] page-config saved OK', base, 'updatedAt:', data.updatedAt)
      }
      return {
        page: typeof data.page === 'string' ? data.page : body.page,
        elements: normalizeElementsFromApi(data.elements),
        updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : null,
        ...(lib.length ? { mediaLibrary: lib } : {}),
        ...(mergedMedia.length ? { mergedMedia } : {}),
      }
    } catch (e) {
      lastFailure = e instanceof Error ? e.message : String(e)
      console.warn('[CMS] POST /api/admin/page-config error', base, lastFailure)
    }
  }
  if (lastFailure) {
    console.error('[CMS] page-config save failed for all API targets:', lastFailure)
  }
  return null
}
