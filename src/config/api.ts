/**
 * Single source of truth for the SPA → API origin (no trailing slash).
 *
 * - **Browser + same-origin Node**: leave `VITE_API_BASE_URL` / `VITE_API_URL` unset → empty string
 *   (Vite dev proxy and same-host deploys use relative `/api/...`).
 * - **Vercel UI + AWS API**: set `VITE_API_BASE_URL=https://your-api.example.com`.
 * - **Capacitor APK**: run `npm run build:capacitor` (sets `VITE_CAPACITOR=1` and bakes
 *   `https://api.resilience360.com` unless you override `VITE_API_BASE_URL`).
 */
const raw = String(import.meta.env.VITE_API_BASE_URL ?? import.meta.env.VITE_API_URL ?? '')
  .trim()
  .replace(/\/+$/, '')

/** Default HTTPS API when building the Android/iOS shell without an explicit env URL. */
export const DEFAULT_CAPACITOR_API_ORIGIN = 'https://api.resilience360.com'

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
  return ''
}

export const RESOLVED_API_ORIGIN = resolveApiOrigin()

export default RESOLVED_API_ORIGIN
