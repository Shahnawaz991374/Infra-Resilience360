import { postAdminRegisterMedia } from './cmsMediaApi'

/** Admin and user app share the same origin — always hit this server. */
const API = typeof window !== 'undefined' ? window.location.origin : ''

function adminKeyHeader(): Record<string, string> {
  return { 'x-admin-key': String(import.meta.env.VITE_ADMIN_API_KEY ?? 'secure-key').trim() }
}

export type CmsUniversalUploadResult = { url: string; mediaId?: string | null }

/** Upload media for universal inline CMS; registers row in Mongo `cms_media_library`. */
export async function uploadCmsUniversalMedia(file: File, pageSlug: string): Promise<CmsUniversalUploadResult | null> {
  const fd = new FormData()
  fd.append('file', file)
  fd.append('page', pageSlug)

  const url = `${API}/api/admin/cms-universal-upload`
  const res = await fetch(url, {
    method: 'POST',
    body: fd,
    credentials: 'include',
    headers: adminKeyHeader(),
  })

  const text = await res.text()
  if (!res.ok) {
    console.error('❌ SAVE FAILED:', res.status, text)
    return null
  }

  let data: { url?: string; mediaId?: string | null }
  try {
    data = JSON.parse(text) as { url?: string; mediaId?: string | null }
  } catch {
    console.error('❌ SAVE FAILED: invalid JSON', text)
    return null
  }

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
    window.dispatchEvent(new Event('cms-updated'))
    return { url: data.url, mediaId: data.mediaId ?? null }
  }
  return null
}
