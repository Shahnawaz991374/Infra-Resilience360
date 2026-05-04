import apiBaseFromEnv from '../config/api'

const stripTrailingSlash = (value: string) => value.replace(/\/+$/, '')

const LOCAL_DIRECT = 'http://localhost:8787'

const envApiBase = stripTrailingSlash(String(apiBaseFromEnv ?? '').trim())

/**
 * API origin: `VITE_API_BASE_URL` / `VITE_API_URL` when set (`src/config/api.ts`), else
 * `window.location.origin` for same-origin `/api/...`. Native/WebView builds should set
 * **`VITE_API_BASE_URL`** to the HTTPS API host at build time.
 */
export const API_BASE =
  typeof window !== 'undefined'
    ? envApiBase || stripTrailingSlash(String(window.location?.origin ?? '').trim())
    : envApiBase

let apiBackendLogged = false
if (typeof window !== 'undefined' && !apiBackendLogged) {
  apiBackendLogged = true
  console.info('[API] Using backend:', envApiBase || '(same-origin / relative /api/*)')
}

/**
 * Build API URL for a path. Empty resolved base → same-origin relative path only.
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
 * then configured base URL, direct local Node (dev).
 */
export const buildApiTargets = (path: string): string[] => {
  if (!path.startsWith('/')) {
    throw new Error(`API path must start with '/': ${path}`)
  }
  const preferred = buildApiUrl(path)
  const targets: string[] = []

  if (typeof window !== 'undefined') {
    const hasEnv = Boolean(envApiBase)
    if (hasEnv) {
      if (preferred !== path && !targets.includes(preferred)) {
        targets.push(preferred)
      }
      if (!targets.includes(path)) {
        targets.push(path)
      }
    } else {
      targets.push(path)
      if (preferred !== path && !targets.includes(preferred)) {
        targets.push(preferred)
      }
    }
    const host = window.location.hostname
    const isLocal = host === 'localhost' || host === '127.0.0.1'
    const directLocal = `${LOCAL_DIRECT}${path}`
    if (isLocal && !targets.includes(directLocal)) {
      targets.push(directLocal)
    }
  } else {
    targets.push(preferred)
  }

  return [...new Set(targets)]
}
