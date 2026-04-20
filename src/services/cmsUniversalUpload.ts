import { postAdminRegisterMedia } from './cmsMediaApi'
import { sameOriginApiBase } from './cmsApiOrigin'

const API = sameOriginApiBase()

function adminKeyHeader(): Record<string, string> {
  return { 'x-admin-key': String(import.meta.env.VITE_ADMIN_API_KEY ?? 'secure-key').trim() }
}

export type CmsUniversalUploadResult = { url: string; mediaId?: string | null }
type MediaRegisterOptions = {
  type?: 'image' | 'video' | 'audio' | 'pdf' | 'other' | 'background'
  mediaType?: 'image' | 'video' | 'audio' | 'pdf' | 'other'
  isActive?: boolean
}

/** Upload media for universal inline CMS; registers row in Mongo `cms_media_library`. */
export async function uploadCmsUniversalMedia(
  file: File,
  pageSlug: string,
  options?: MediaRegisterOptions,
): Promise<CmsUniversalUploadResult | null> {
  const fd = new FormData()
  fd.append('file', file)
  fd.append('page', pageSlug)
  fd.append('section', pageSlug)
  if (options?.type) fd.append('type', options.type)

  const url = `${API}/api/upload`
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
    const inferredType =
      file.type?.startsWith('video') ? 'video'
      : file.type?.startsWith('audio') ? 'audio'
      : file.type === 'application/pdf' ? 'pdf'
      : 'image'
    const registerType = options?.type || inferredType
    const registerMediaType = options?.mediaType || (registerType === 'background' ? inferredType : undefined)
    const ok = await postAdminRegisterMedia({
      url: data.url,
      section: pageSlug,
      type: registerType,
      mediaType: registerMediaType,
      isActive: options?.isActive,
      mime: file.type,
    })
    if (!ok) return null
    window.dispatchEvent(new Event('cms-updated'))
    return { url: data.url, mediaId: data.mediaId ?? null }
  }
  return null
}
