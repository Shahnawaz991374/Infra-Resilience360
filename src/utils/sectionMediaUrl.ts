import { buildApiUrl } from '../services/apiBase'

/** Resolve relative API paths (e.g. `/api/content/media/...`) to absolute URLs on native. */
export function resolveSectionMediaUrl(maybeRelative: string): string {
  const u = String(maybeRelative ?? '').trim()
  if (!u) return ''
  if (/^https?:\/\//i.test(u)) return u
  const path = u.startsWith('/') ? u : `/${u}`
  try {
    return buildApiUrl(path)
  } catch {
    return path
  }
}

/**
 * Cache-bust remote media (admin `cv` + playback `t`) for WebView/APK.
 * Same rules as training videos.
 */
export function finalizeRemoteMediaUrl(
  url: string,
  playbackTimestamp: number,
  contentUpdatedAt?: string,
): string {
  let u = String(url ?? '').trim()
  if (!u) return u
  if (contentUpdatedAt && u.includes('/api/content/media')) {
    const sep = u.includes('?') ? '&' : '?'
    u = `${u}${sep}cv=${encodeURIComponent(contentUpdatedAt)}`
  }
  {
    const sep = u.includes('?') ? '&' : '?'
    u = `${u}${sep}t=${playbackTimestamp}`
  }
  return u
}
