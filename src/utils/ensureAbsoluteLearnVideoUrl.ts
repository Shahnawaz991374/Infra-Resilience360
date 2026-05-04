import API_BASE from '../config/api'
import { buildApiUrl } from '../services/apiBase'

/** Remove cache-bust params so Learn `<video src>` matches Mongo/S3 exactly (206 / Range friendly). */
function stripLearnPlaybackQueryParams(url: string): string {
  const u = String(url ?? '').trim()
  if (!u || (!u.includes('?') && !u.includes('&'))) return u
  try {
    const parsed = new URL(u)
    parsed.searchParams.delete('t')
    parsed.searchParams.delete('cv')
    const q = parsed.searchParams.toString()
    parsed.search = q ? `?${q}` : ''
    return parsed.toString()
  } catch {
    return u
  }
}

/**
 * Learn `<video src>` must be absolute (https). Relative `/api/...` breaks on static hosts (e.g. Vercel).
 * Expects Mongo/CMS `url` (full https or `/api/...`); does not invent paths from display filenames.
 */
export function ensureAbsoluteLearnVideoUrl(url: string | undefined): string {
  const u = String(url ?? '').trim()
  if (!u) return ''

  if (/^https?:\/\//i.test(u)) {
    return stripLearnPlaybackQueryParams(u)
  }

  const noHash = u.split('#')[0]
  const qIdx = noHash.indexOf('?')
  const pathPart = qIdx >= 0 ? noHash.slice(0, qIdx) : noHash
  const query = qIdx >= 0 ? noHash.slice(qIdx) : ''

  if (pathPart.startsWith('/api/')) {
    let built: string
    try {
      built = `${buildApiUrl(pathPart)}${query}`
    } catch {
      built = `${API_BASE}${pathPart.startsWith('/') ? pathPart : `/${pathPart}`}${query}`
    }
    return stripLearnPlaybackQueryParams(built)
  }

  return ''
}
