import { Capacitor } from '@capacitor/core'

/**
 * Single source of truth for the backend API origin.
 *
 * Resolution order:
 *   1. `VITE_API_BASE_URL` (or legacy `VITE_API_URL`) override — any environment.
 *   2. Native (Capacitor) builds            -> production API.
 *   3. Browser running on a local host       -> development API.
 *   4. Everything else (production web/SSR)  -> production API.
 *
 * No Render/Railway fallbacks. Update the two constants below to re-point the
 * whole app (web shell, embedded portals via `r360_api_base`, axios, sockets).
 */

export const PRODUCTION_API_BASE_URL = 'https://api.infraresilience.org'
export const DEVELOPMENT_API_BASE_URL = 'http://localhost:10000'

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '0.0.0.0', '::1'])

const stripTrailingSlash = (value: string): string => String(value ?? '').trim().replace(/\/+$/, '')

function readEnvOverride(): string {
  try {
    const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env ?? {}
    return stripTrailingSlash(env.VITE_API_BASE_URL ?? env.VITE_API_URL ?? '')
  } catch {
    return ''
  }
}

function isNativeRuntime(): boolean {
  try {
    return Capacitor.isNativePlatform() === true
  } catch {
    return false
  }
}

function isLocalHost(hostname: string): boolean {
  const host = String(hostname ?? '').toLowerCase()
  return LOCAL_HOSTNAMES.has(host) || host.endsWith('.local')
}

export function resolveApiBaseUrl(): string {
  const override = readEnvOverride()
  if (override) return override
  if (isNativeRuntime()) return PRODUCTION_API_BASE_URL
  if (typeof window !== 'undefined' && isLocalHost(window.location.hostname)) {
    return DEVELOPMENT_API_BASE_URL
  }
  return PRODUCTION_API_BASE_URL
}

/** Resolved absolute API origin (no trailing slash), e.g. `https://api.infraresilience.org`. */
export const API_BASE_URL = stripTrailingSlash(resolveApiBaseUrl())

export default API_BASE_URL
