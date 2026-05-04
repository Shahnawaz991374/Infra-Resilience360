import API_BASE from '../config/api'
import { buildApiUrl } from '../services/apiBase'

/**
 * Learn `<video src>` must be absolute (https). Relative `/api/...` or bare filenames break on static hosts (e.g. Vercel).
 */
export function ensureAbsoluteLearnVideoUrl(url: string | undefined): string {
  const u = String(url ?? '').trim()
  if (!u) return ''

  if (/^https?:\/\//i.test(u)) return u

  const noHash = u.split('#')[0]
  const qIdx = noHash.indexOf('?')
  const pathPart = qIdx >= 0 ? noHash.slice(0, qIdx) : noHash
  const query = qIdx >= 0 ? noHash.slice(qIdx) : ''

  if (pathPart.startsWith('/api/')) {
    try {
      return `${buildApiUrl(pathPart)}${query}`
    } catch {
      return `${API_BASE}${pathPart.startsWith('/') ? pathPart : `/${pathPart}`}${query}`
    }
  }

  const baseName = pathPart.includes('/') ? (pathPart.split('/').filter(Boolean).pop() ?? pathPart) : pathPart
  if (/\.(mp4|webm|mov|m4v)$/i.test(baseName)) {
    const clean = baseName.split('?')[0]
    const apiPath = `/api/media/s3/learn-and-train/${clean}`
    try {
      return `${buildApiUrl(apiPath)}${query}`
    } catch {
      return `${API_BASE}${apiPath}${query}`
    }
  }

  return ''
}
