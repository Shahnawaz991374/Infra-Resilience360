/** Public and admin reads/writes for Mongo `page_config` (same-origin API URLs). */
import type { UniversalElementPayload } from '../admin/universalEditTypes'
import type { CmsMediaLibraryItem } from '../types/cmsMedia'
import { sameOriginApiBase } from './cmsApiOrigin'

const API = sameOriginApiBase()

function adminFetchHeaders(): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'x-admin-key': String(import.meta.env.VITE_ADMIN_API_KEY ?? 'secure-key').trim(),
  }
}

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
  const url = `${API}/api/cms?page=${q}`
  try {
    const res = await fetch(url, { cache: 'no-store' })
    if (!res.ok) {
      console.error('[CMS] page-config load failed (Mongo-only)', page, res.status)
      return { page, elements: {}, updatedAt: null }
    }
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
  } catch (err) {
    console.error('[CMS] page-config load failed (Mongo-only)', page, err)
    return { page, elements: {}, updatedAt: null }
  }
}

/**
 * Persist universal page elements to Mongo (`page_config`). Uses PUT /api/cms/:page (upsert on server).
 */
export async function postAdminPageConfig(body: PageConfigRecordPayload): Promise<PageConfigRecordPayload> {
  const payload = { page: body.page, elements: body.elements }
  console.log('📤 SAVING:', payload)

  const pageKey = String(body.page || '').trim()
  const url =
    pageKey ?
      `${API}/api/cms/${encodeURIComponent(pageKey)}`
    : `${API}/api/cms`

  const res = await fetch(url, {
    method: pageKey ? 'PUT' : 'POST',
    headers: adminFetchHeaders(),
    credentials: 'include',
    body: JSON.stringify(payload),
  })

  const text = await res.text()
  if (!res.ok) {
    console.error('❌ SAVE FAILED:', res.status, text)
    throw new Error('Save failed')
  }

  let data: Record<string, unknown>
  try {
    data = JSON.parse(text) as Record<string, unknown>
  } catch {
    console.error('❌ SAVE FAILED: invalid JSON', text)
    throw new Error('Save failed')
  }
  const rawLib = data.mediaLibrary
  const rawExtra = data.media
  const lib = Array.isArray(rawLib) ? (rawLib as CmsMediaLibraryItem[]) : []
  const extra = Array.isArray(rawExtra) ? (rawExtra as CmsMediaLibraryItem[]) : []
  const mergedMedia = dedupeCmsMediaLists(extra, lib)

  console.log('SAVED TO MONGO:', data)

  window.dispatchEvent(new Event('cms-updated'))

  return {
    page: typeof data.page === 'string' ? data.page : body.page,
    elements: normalizeElementsFromApi(data.elements),
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : null,
    ...(lib.length ? { mediaLibrary: lib } : {}),
    ...(mergedMedia.length ? { mergedMedia } : {}),
  }
}

/** Remove a `page_config` document by Mongo `_id` or by canonical `page` slug. */
export async function deleteAdminPageConfig(idOrPageSlug: string): Promise<{ ok: boolean; deleted: boolean }> {
  const id = String(idOrPageSlug || '').trim()
  if (!id) throw new Error('deleteAdminPageConfig: id is required')
  const res = await fetch(`${API}/api/cms/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: adminFetchHeaders(),
    credentials: 'include',
  })
  const text = await res.text()
  if (!res.ok) {
    console.error('[CMS] DELETE failed:', res.status, text)
    throw new Error('Delete failed')
  }
  try {
    return JSON.parse(text) as { ok: boolean; deleted: boolean }
  } catch {
    return { ok: true, deleted: false }
  }
}
