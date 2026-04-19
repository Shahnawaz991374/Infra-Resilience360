import { buildApiTargets } from './apiBase'
import type { CmsMediaLibraryItem } from '../types/cmsMedia'

/** Reconcile S3 `universal-cms/` objects with Mongo `cms_media_library`. */
export async function postAdminCmsSyncS3(): Promise<{
  ok?: boolean
  scanned?: number
  added?: number
  error?: string
} | null> {
  for (const base of buildApiTargets('/api/admin/sync-s3')) {
    try {
      const res = await fetch(base, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })
      if (!res.ok) continue
      return (await res.json()) as { ok?: boolean; scanned?: number; added?: number }
    } catch {
      /* next */
    }
  }
  return null
}

/** Public: media library rows for a section (Mongo; same data embedded in GET /api/page-config). */
export async function fetchMediaBySection(section: string): Promise<CmsMediaLibraryItem[]> {
  const q = encodeURIComponent(section.trim())
  if (!q) return []
  for (const base of buildApiTargets(`/api/media?section=${q}`)) {
    try {
      const res = await fetch(base, { cache: 'no-store' })
      if (!res.ok) continue
      const data = (await res.json()) as { items?: CmsMediaLibraryItem[] }
      return Array.isArray(data.items) ? data.items : []
    } catch {
      /* next */
    }
  }
  return []
}
