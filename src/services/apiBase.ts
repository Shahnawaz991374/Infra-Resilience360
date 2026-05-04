import API_BASE from '../config/api'

const stripTrailingSlash = (value: string) => value.replace(/\/+$/, '')

const LOCAL_DIRECT = 'http://localhost:8787'
/** Used when the app is on a public static host with no same-origin API and no env base (matches Retrofit Calculator portal). */
const PUBLIC_BACKEND_FALLBACK = 'https://resilience360-backend.onrender.com'

/**
 * Build API URL for a path. Empty `VITE_API_URL` / `VITE_API_BASE_URL` → same-origin relative path only.
 */
export const buildApiUrl = (path: string): string => {
  if (!path.startsWith('/')) {
    throw new Error(`API path must start with '/': ${path}`)
  }
  const base = stripTrailingSlash(String(API_BASE ?? '').trim())
  if (!base) return path
  return `${base}${path}`
}

/**
 * Ordered URL candidates: same-origin relative path first (avoids bad VITE_API_* blocking reachability),
 * then configured base URL, direct local Node (dev), then public fallback when no env base on public hosts.
 */
export const buildApiTargets = (path: string): string[] => {
  if (!path.startsWith('/')) {
    throw new Error(`API path must start with '/': ${path}`)
  }
  const base = stripTrailingSlash(String(API_BASE ?? '').trim())
  const preferred = buildApiUrl(path)
  const targets: string[] = []

  if (typeof window !== 'undefined') {
    targets.push(path)
    if (preferred !== path && !targets.includes(preferred)) {
      targets.push(preferred)
    }
    const host = window.location.hostname
    const isLocal = host === 'localhost' || host === '127.0.0.1'
    const directLocal = `${LOCAL_DIRECT}${path}`
    if (isLocal && !targets.includes(directLocal)) {
      targets.push(directLocal)
    }
    if (!base && !isLocal) {
      const remote = `${PUBLIC_BACKEND_FALLBACK}${path}`
      if (!targets.includes(remote)) {
        targets.push(remote)
      }
    }
  } else {
    targets.push(preferred)
  }

  return [...new Set(targets)]
}
