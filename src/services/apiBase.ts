import { Capacitor } from '@capacitor/core'
import { PRODUCTION_API_BASE_URL } from '../config/apiBase'
import { RESOLVED_API_ORIGIN } from '../config/api'
import { AI_ANALYSIS_UNAVAILABLE, LOCATION_UNAVAILABLE, formatApiErrorMessage } from '../utils/apiErrorMessage'

export { AI_ANALYSIS_UNAVAILABLE, LOCATION_UNAVAILABLE, formatApiErrorMessage }

const stripTrailingSlash = (value: string) => value.replace(/\/+$/, '')

const LOCAL_DIRECT = 'http://localhost:10000'

const envApiBase = stripTrailingSlash(String(RESOLVED_API_ORIGIN ?? '').trim())

function isNativeRuntime(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return Capacitor.isNativePlatform() === true
  } catch {
    return false
  }
}

function isLocalDevHost(): boolean {
  if (typeof window === 'undefined') return false
  const host = window.location.hostname.toLowerCase()
  return host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0' || host === '::1' || host.endsWith('.local')
}

/**
 * Effective API origin for outbound requests.
 * Production web (Vercel/static) always targets the dedicated API host — never same-origin `/api/*`.
 */
function resolveEffectiveApiOrigin(): string {
  if (envApiBase) return envApiBase
  if (isNativeRuntime()) return PRODUCTION_API_BASE_URL
  if (typeof window !== 'undefined' && isLocalDevHost()) return ''
  return PRODUCTION_API_BASE_URL
}

/**
 * API origin: configured override, or production API on deployed web, or same-origin in local dev.
 */
export const API_BASE =
  typeof window !== 'undefined'
    ? resolveEffectiveApiOrigin() ||
        (isNativeRuntime() ? PRODUCTION_API_BASE_URL : stripTrailingSlash(String(window.location?.origin ?? '').trim()))
    : resolveEffectiveApiOrigin() || PRODUCTION_API_BASE_URL

let apiBackendLogged = false
if (typeof window !== 'undefined' && !apiBackendLogged) {
  apiBackendLogged = true
  const effective = stripTrailingSlash(String(API_BASE ?? '').trim())
  console.info('[API] Configured API origin (env):', envApiBase || '(none)')
  console.info('[API] Effective API_BASE (requests):', effective || '(same-origin / relative)')
}

/**
 * Build API URL for a path. When a remote API origin is configured, returns an absolute URL.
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
 * Deployed web and native builds use the dedicated API origin only (no Vercel same-origin 404s).
 */
export const buildApiTargets = (path: string): string[] => {
  if (!path.startsWith('/')) {
    throw new Error(`API path must start with '/': ${path}`)
  }

  const remoteOrigin = resolveEffectiveApiOrigin()

  if (remoteOrigin) {
    return [`${stripTrailingSlash(remoteOrigin)}${path}`]
  }

  const targets: string[] = [path]
  if (typeof window !== 'undefined' && isLocalDevHost()) {
    const directLocal = `${LOCAL_DIRECT}${path}`
    if (!targets.includes(directLocal)) {
      targets.push(directLocal)
    }
  }

  return [...new Set(targets)]
}
