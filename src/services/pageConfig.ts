import { buildApiTargets } from './apiBase'
import type { UniversalElementPayload } from '../admin/universalEditTypes'
import type { CmsMediaLibraryItem } from '../types/cmsMedia'

export type PageConfigRecordPayload = {
  page: string
  elements: Record<string, UniversalElementPayload>
  updatedAt: string | null
  /** S3-backed assets registered for this page slug (Mongo media library). */
  mediaLibrary?: CmsMediaLibraryItem[]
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
      const mediaLibrary = Array.isArray(rawLib) ? (rawLib as CmsMediaLibraryItem[]) : undefined
      return {
        page: typeof data.page === 'string' ? data.page : page,
        elements: normalizeElementsFromApi(data.elements),
        updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : null,
        ...(mediaLibrary !== undefined ? { mediaLibrary } : {}),
      }
    } catch {
      /* next */
    }
  }
  return { page, elements: {}, updatedAt: null }
}

export async function postAdminPageConfig(body: PageConfigRecordPayload): Promise<PageConfigRecordPayload | null> {
  for (const base of buildApiTargets('/api/admin/page-config')) {
    try {
      const res = await fetch(base, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ page: body.page, elements: body.elements }),
      })
      if (!res.ok) continue
      const data = (await res.json()) as Record<string, unknown>
      const rawLib = data.mediaLibrary
      const mediaLibrary = Array.isArray(rawLib) ? (rawLib as CmsMediaLibraryItem[]) : undefined
      return {
        page: typeof data.page === 'string' ? data.page : body.page,
        elements: normalizeElementsFromApi(data.elements),
        updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : null,
        ...(mediaLibrary !== undefined ? { mediaLibrary } : {}),
      }
    } catch {
      /* next */
    }
  }
  return null
}
