import type { CmsMediaLibraryItem } from '../types/cmsMedia'
import { sameOriginApiBase } from './cmsApiOrigin'

const API = sameOriginApiBase()

function adminJsonHeaders(): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'x-admin-key': String(import.meta.env.VITE_ADMIN_API_KEY ?? 'secure-key').trim(),
  }
}

/** Reconcile S3 `universal-cms/` objects with Mongo `cms_media_library`. */
export async function postAdminCmsSyncS3(): Promise<{
  ok?: boolean
  scanned?: number
  added?: number
  error?: string
} | null> {
  const url = `${API}/api/admin/sync-s3`
  try {
    const res = await fetch(url, {
      method: 'POST',
      credentials: 'include',
      headers: adminJsonHeaders(),
      body: '{}',
    })
    const text = await res.text()
    if (!res.ok) {
      console.error('❌ SAVE FAILED:', res.status, text)
      return null
    }
    return JSON.parse(text) as { ok?: boolean; scanned?: number; added?: number }
  } catch (e) {
    console.error('[cmsMediaApi] sync-s3 failed:', e)
    return null
  }
}

/** Public: media library rows for a section (Mongo; same data embedded in GET /api/page-config). */
export async function fetchMediaBySection(section: string): Promise<CmsMediaLibraryItem[]> {
  const q = encodeURIComponent(section.trim())
  if (!q) return []
  const url = `${API}/api/media?section=${q}`
  try {
    const res = await fetch(url, { cache: 'no-store' })
    if (!res.ok) return []
    const data = (await res.json()) as { items?: CmsMediaLibraryItem[] }
    return Array.isArray(data.items) ? data.items : []
  } catch {
    return []
  }
}

/** Public: media library rows across sections (Mongo truth). */
export async function fetchAllMedia(): Promise<CmsMediaLibraryItem[]> {
  const url = `${API}/api/media`
  try {
    const res = await fetch(url, { cache: 'no-store' })
    if (!res.ok) return []
    const data = (await res.json()) as { items?: CmsMediaLibraryItem[] }
    return Array.isArray(data.items) ? data.items : []
  } catch {
    return []
  }
}

/** Register an uploaded S3 URL in Mongo (idempotent; server merges by `s3Key`). */
export async function postAdminRegisterMedia(body: {
  url: string
  section: string
  type?: string
  mediaType?: 'image' | 'video' | 'audio' | 'pdf' | 'other'
  isActive?: boolean
  mime?: string
  /** Learn & Train: card id (required with learn video uploads). */
  matchedId?: string
}): Promise<boolean> {
  const payload = {
    url: body.url,
    section: body.section,
    type: body.type,
    mediaType: body.mediaType,
    isActive: body.isActive,
    mime: body.mime,
    ...(body.matchedId ? { matchedId: body.matchedId } : {}),
  }
  console.log('📤 SAVING:', payload)

  const url = `${API}/api/admin/media`
  const res = await fetch(url, {
    method: 'POST',
    credentials: 'include',
    headers: adminJsonHeaders(),
    body: JSON.stringify(payload),
  })

  const text = await res.text()
  if (!res.ok) {
    console.error('❌ SAVE FAILED:', res.status, text)
    return false
  }

  return true
}

/** Mark media inactive in Mongo while retaining S3 object. */
export async function postAdminDeactivateMedia(body: {
  section: string
  type?: string
  mediaType?: 'image' | 'video' | 'audio' | 'pdf' | 'other'
  url?: string
}): Promise<boolean> {
  const payload = {
    section: body.section,
    type: body.type || 'background',
    mediaType: body.mediaType,
    url: body.url,
  }

  const url = `${API}/api/admin/media/deactivate`
  const res = await fetch(url, {
    method: 'POST',
    credentials: 'include',
    headers: adminJsonHeaders(),
    body: JSON.stringify(payload),
  })

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    console.error('❌ DEACTIVATE FAILED:', res.status, text)
    return false
  }
  return true
}
