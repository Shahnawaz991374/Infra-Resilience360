import { Capacitor } from '@capacitor/core'
import { RESOLVED_API_ORIGIN } from '../config/api'

const stripTrailingSlash = (value: string) => value.replace(/\/+$/, '')

const LOCAL_DIRECT = 'http://localhost:10000'

const envApiBase = stripTrailingSlash(String(RESOLVED_API_ORIGIN ?? '').trim())

/** Production host companion API fallback (legacy; retained for non-content endpoints). */
function infraCompanionApiOrigin(): string {
  if (typeof window === 'undefined') return ''
  const h = window.location.hostname.toLowerCase()
  if (
    h === 'infraresilience.org' ||
    h === 'www.infraresilience.org'
  ) {
    return 'https://api.infraresilience.org'
  }
  return ''
}

function isNativeRuntime(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return Capacitor.isNativePlatform() === true
  } catch {
    return false
  }
}

/**
 * API origin: baked `RESOLVED_API_ORIGIN` when set; otherwise same-origin in the browser.
 * Static S3 architecture keeps this empty for content/media paths.
 */
export const API_BASE =
  typeof window !== 'undefined'
    ? envApiBase ||
        stripTrailingSlash(infraCompanionApiOrigin()) ||
        (isNativeRuntime() ? '' : stripTrailingSlash(String(window.location?.origin ?? '').trim()))
    : envApiBase

let apiBackendLogged = false
if (typeof window !== 'undefined' && !apiBackendLogged) {
  apiBackendLogged = true
  const baked = stripTrailingSlash(String(RESOLVED_API_ORIGIN ?? '').trim())
  const effective = stripTrailingSlash(String(API_BASE ?? '').trim())
  console.info('[API] Resolved API origin (env):', baked || '(none)')
  console.info('[API] Effective API_BASE (requests):', effective || '(same-origin / relative)')
}

/**
 * Build API URL for a path. When `RESOLVED_API_ORIGIN` is set, always returns an absolute HTTPS URL.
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
 * Logs transport failures (TLS, DNS, offline) then rethrows so callers keep their control flow.
 */
export async function fetchApi(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const method = String(init?.method ?? 'GET').toUpperCase()
  const hasBody = init?.body !== undefined && init?.body !== null
  const shouldTimeoutReadOnly = !init?.signal && !hasBody && (method === 'GET' || method === 'HEAD')

  if (shouldTimeoutReadOnly) {
    const controller = new AbortController()
    const timeoutMs = 12_000
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      return await fetch(input, { ...init, signal: controller.signal })
    } catch (err) {
      console.error('[API] Network error:', String(input), err)
      throw err
    } finally {
      clearTimeout(timer)
    }
  }

  try {
    return await fetch(input, init)
  } catch (err) {
    console.error('[API] Network error:', String(input), err)
    throw err
  }
}

/**
 * Ordered URL candidates for API paths.
 * When a remote API origin is configured (or the app runs in Capacitor), only that absolute origin is used.
 */
export const buildApiTargets = (path: string): string[] => {
  if (!path.startsWith('/')) {
    throw new Error(`API path must start with '/': ${path}`)
  }
  const preferred = buildApiUrl(path)
  const useRemoteOnly = Boolean(envApiBase) || isNativeRuntime()

  if (useRemoteOnly) {
    if (!envApiBase) {
      if (typeof window !== 'undefined') {
        console.error('[API] Capacitor backend origin is not configured.')
      }
      return preferred && preferred.startsWith('http') ? [preferred] : []
    }
    const absolute = `${stripTrailingSlash(envApiBase)}${path}`
    return [absolute]
  }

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
