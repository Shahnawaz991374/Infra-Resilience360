import { buildApiTargets } from './apiBase'

/** Upload media for universal inline CMS; returns public URL or null. */
export async function uploadCmsUniversalMedia(file: File, pageSlug: string): Promise<string | null> {
  const fd = new FormData()
  fd.append('file', file)
  fd.append('page', pageSlug)
  for (const base of buildApiTargets('/api/admin/cms-universal-upload')) {
    try {
      const res = await fetch(base, { method: 'POST', body: fd, credentials: 'include' })
      if (!res.ok) continue
      const data = (await res.json()) as { url?: string }
      if (typeof data.url === 'string' && data.url) return data.url
    } catch {
      /* next */
    }
  }
  return null
}
