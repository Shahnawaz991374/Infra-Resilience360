import { buildApiTargets } from './apiBase'

export type CmsUniversalUploadResult = { url: string; mediaId?: string | null }

/** Upload media for universal inline CMS; registers row in Mongo `cms_media_library`. */
export async function uploadCmsUniversalMedia(file: File, pageSlug: string): Promise<CmsUniversalUploadResult | null> {
  const fd = new FormData()
  fd.append('file', file)
  fd.append('page', pageSlug)
  for (const base of buildApiTargets('/api/admin/cms-universal-upload')) {
    try {
      const res = await fetch(base, { method: 'POST', body: fd, credentials: 'include' })
      if (!res.ok) continue
      const data = (await res.json()) as { url?: string; mediaId?: string | null }
      if (typeof data.url === 'string' && data.url) {
        return { url: data.url, mediaId: data.mediaId ?? null }
      }
    } catch {
      /* next */
    }
  }
  return null
}
