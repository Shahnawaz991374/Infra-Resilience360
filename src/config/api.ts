/**
 * Single source of truth for the SPA → API origin (no trailing slash).
 *
 * - **Production web** (`import.meta.env.PROD`, not Capacitor): if `VITE_API_BASE_URL` / `VITE_API_URL`
 *   are unset, defaults to the deployed EC2 API (override with env in CI or `.env.production`).
 * - **Development**: leave unset → empty string; `apiBase.ts` uses `window.location.origin` so
 *   `buildApiUrl('/api/...')` is still an absolute URL (Vite proxy).
 * - **Capacitor APK**: run `npm run build:capacitor` (defaults to `DEFAULT_CAPACITOR_API_ORIGIN` unless
 *   you set `VITE_API_BASE_URL`).
 */
const raw = String(import.meta.env.VITE_API_BASE_URL ?? import.meta.env.VITE_API_URL ?? '')
  .trim()
  .replace(/\/+$/, '')

/** Default HTTPS API when building the Android/iOS shell without an explicit env URL. */
export const DEFAULT_CAPACITOR_API_ORIGIN = 'https://api.resilience360.com'

/** Default API when `VITE_API_BASE_URL` is unset in production web builds (EC2). */
export const DEFAULT_PRODUCTION_WEB_API_ORIGIN = 'http://54.198.211.113:10000'

const isCapacitorBuild =
  String(import.meta.env.VITE_CAPACITOR ?? '').toLowerCase() === 'true' ||
  String(import.meta.env.VITE_CAPACITOR ?? '') === '1'

function scrubDeprecatedApiHost(base: string): string {
  const s = base.trim().replace(/\/+$/, '')
  if (!s) return ''
  const lower = s.toLowerCase()
  if (
    lower.includes('onrender.com') ||
    lower.includes('railway.app') ||
    lower.includes('sustainablesolution360.com')
  ) {
    if (typeof console !== 'undefined' && typeof console.warn === 'function') {
      console.warn(
        '[API] VITE_API_BASE_URL / VITE_API_URL points to a deprecated host — ignoring. Set your production HTTPS API origin.',
        s,
      )
    }
    return ''
  }
  if (import.meta.env.PROD && isCapacitorBuild && lower.startsWith('http://')) {
    if (typeof console !== 'undefined' && typeof console.warn === 'function') {
      console.warn(
        '[API] Capacitor production builds require an HTTPS API origin — ignoring http:// value.',
        s,
      )
    }
    return ''
  }
  return s
}

function resolveApiOrigin(): string {
  const scrubbed = scrubDeprecatedApiHost(raw)
  if (scrubbed) return scrubbed
  if (import.meta.env.PROD && isCapacitorBuild) {
    return DEFAULT_CAPACITOR_API_ORIGIN
  }
  if (import.meta.env.PROD) {
    return DEFAULT_PRODUCTION_WEB_API_ORIGIN
  }
  return ''
}

export const RESOLVED_API_ORIGIN = resolveApiOrigin()

export default RESOLVED_API_ORIGIN
