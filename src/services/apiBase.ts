import { Capacitor } from '@capacitor/core'

const stripTrailingSlash = (value: string): string => value.replace(/\/+$/, '')

const configuredApiBase = String(import.meta.env.VITE_API_BASE_URL ?? '').trim()
const normalizedApiBase = configuredApiBase ? stripTrailingSlash(configuredApiBase) : ''
const localBackendFallback = 'http://localhost:8787'

/** Used when VITE_API_BASE_URL is not set (e.g. local builds); override via VITE_PRODUCTION_API_FALLBACK. */
const productionBackendFallback = stripTrailingSlash(
  String(import.meta.env.VITE_PRODUCTION_API_FALLBACK ?? '').trim(),
) || 'https://resilience360-backend.onrender.com'

const isLocalDevHost = (): boolean => {
  if (typeof window === 'undefined') return false
  const h = window.location.hostname
  return h === 'localhost' || h === '127.0.0.1'
}

// Check if running in a native mobile environment
const isNativePlatform = (): boolean => {
  return Capacitor.isNativePlatform()
}

/**
 * Build absolute API URLs. Local dev uses relative `/api/...` so Vite can proxy to localhost:8787.
 * Non-localhost uses VITE_API_BASE_URL when set, otherwise productionBackendFallback (deployed backend).
 */
export const buildApiUrl = (path: string): string => {
  if (!path.startsWith('/')) {
    throw new Error(`API path must start with '/': ${path}`)
  }

  const baseForProduction = normalizedApiBase || productionBackendFallback

  if (isNativePlatform()) {
    return `${baseForProduction}${path}`
  }

  if (isLocalDevHost()) {
    return path
  }

  return `${baseForProduction}${path}`
}

export const buildApiTargets = (path: string): string[] => {
  const preferred = buildApiUrl(path)
  const targets = [preferred]
  const hostname = window.location.hostname
  const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1'

  if (isNativePlatform()) {
    const baseUrl = normalizedApiBase || productionBackendFallback
    return [`${baseUrl}${path}`]
  }

  if (preferred !== path) {
    targets.push(path)
  }

  if (isLocalhost) {
    targets.push(`${localBackendFallback}${path}`)
  }

  if (!normalizedApiBase && !isLocalhost) {
    targets.push(`${productionBackendFallback}${path}`)
  }

  return [...new Set(targets)]
}
