import apiBaseFromEnv from '../config/api'

const stripTrailingSlash = (value: string) => value.replace(/\/+$/, '')

const LOCAL_DIRECT = 'http://localhost:8787'

const envApiBase = stripTrailingSlash(String(apiBaseFromEnv ?? '').trim())

/**
 * API origin (Vercel + APK): `import.meta.env.VITE_API_URL` / `VITE_API_BASE_URL` when set (see
 * `src/config/api.ts`), otherwise `window.location.origin` for same-origin `/api/...`.
 * Production APK with API on AWS must set `VITE_API_URL` to an **https** origin at build time.
 */
export const API_BASE =
  typeof window !== 'undefined'
    ? envApiBase || stripTrailingSlash(String(window.location?.origin ?? '').trim())
    : envApiBase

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
  } else {
    targets.push(preferred)
  }

  return [...new Set(targets)]
}
