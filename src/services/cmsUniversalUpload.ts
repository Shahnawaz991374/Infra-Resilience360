import { buildApiTargets } from './apiBase'
import { adminKeyHeader } from './adminApi'
import { postAdminRegisterMedia } from './cmsMediaApi'

export type CmsUniversalUploadResult = { url: string; mediaId?: string | null }

/** Upload media for universal inline CMS; registers row in Mongo `cms_media_library`. */
export async function uploadCmsUniversalMedia(file: File, pageSlug: string): Promise<CmsUniversalUploadResult | null> {
  const fd = new FormData()
  fd.append('file', file)
  fd.append('page', pageSlug)
  for (const base of buildApiTargets('/api/admin/cms-universal-upload')) {
    try {
      const res = await fetch(base, {
        method: 'POST',
        body: fd,
        credentials: 'include',
        headers: adminKeyHeader(),
      })
      if (!res.ok) continue
      const data = (await res.json()) as { url?: string; mediaId?: string | null }
      if (typeof data.url === 'string' && data.url) {
        void postAdminRegisterMedia({
          url: data.url,
          section: pageSlug,
          type: file.type?.startsWith('video')
            ? 'video'
            : file.type?.startsWith('audio')
              ? 'audio'
              : file.type === 'application/pdf'
                ? 'pdf'
                : 'image',
          mime: file.type,
        })
        return { url: data.url, mediaId: data.mediaId ?? null }
      }
    } catch {
      /* next */
    }
  }
  return null
}
