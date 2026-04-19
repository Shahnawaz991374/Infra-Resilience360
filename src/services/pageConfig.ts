/** Public + admin `page_config` API (same-origin). No unused imports — `tsc -b` must stay clean for Docker. */
import type { UniversalElementPayload } from '../admin/universalEditTypes'
import type { CmsMediaLibraryItem } from '../types/cmsMedia'

/** Admin and user app share the same origin — always hit this server. */
const API = typeof window !== 'undefined' ? window.location.origin : ''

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
  const url = `${API}/api/page-config?page=${q}`
  try {
    const res = await fetch(url, { cache: 'no-store' })
    if (!res.ok) return { page, elements: {}, updatedAt: null }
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
    return { page, elements: {}, updatedAt: null }
  }
}

export async function postAdminPageConfig(body: PageConfigRecordPayload): Promise<PageConfigRecordPayload> {
  const payload = { page: body.page, elements: body.elements }
  console.log('📤 SAVING:', payload)

  const url = `${API}/api/admin/page-config`
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-admin-key': String(import.meta.env.VITE_ADMIN_API_KEY ?? 'secure-key').trim(),
    },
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

  window.dispatchEvent(new Event('cms-updated'))

  return {
    page: typeof data.page === 'string' ? data.page : body.page,
    elements: normalizeElementsFromApi(data.elements),
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : null,
    ...(lib.length ? { mediaLibrary: lib } : {}),
    ...(mergedMedia.length ? { mergedMedia } : {}),
  }
}
