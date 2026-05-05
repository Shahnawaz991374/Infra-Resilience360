/**
 * Single source of truth for the SPA → API origin (no trailing slash).
 *
 * - **Production web** (`import.meta.env.PROD`, not Capacitor): if `VITE_API_BASE_URL` / `VITE_API_URL`
 *   are unset, defaults to `DEFAULT_PRODUCTION_WEB_API_ORIGIN` (HTTPS; override in CI or `.env.production`).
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

/** Default API when `VITE_API_BASE_URL` is unset in production web builds (HTTPS; set `VITE_API_BASE_URL` to override). */
export const DEFAULT_PRODUCTION_WEB_API_ORIGIN = 'https://api.sustainablesolution360.com'

const isCapacitorBuild =
  String(import.meta.env.VITE_CAPACITOR ?? '').toLowerCase() === 'true' ||
  String(import.meta.env.VITE_CAPACITOR ?? '') === '1'

function scrubDeprecatedApiHost(base: string): string {
  const s = base.trim().replace(/\/+$/, '')
  if (!s) return ''
  const lower = s.toLowerCase()
  if (lower.includes('onrender.com') || lower.includes('railway.app')) {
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

/**
 * When the SPA runs on HTTPS, never keep an `http://` API origin (mixed content + blocked `ws://`).
 * Localhost API origins are left unchanged for dev.
 * Raw IPv4 API hosts upgraded to `https://` require TLS on that host (see one-time console warning).
 */
const warnedInsecureApiUpgrade = new Set<string>()

function enforceHttpsApiOrigin(origin: string): string {
  const o = String(origin ?? '').trim().replace(/\/+$/, '')
  if (!o.startsWith('http://')) return o
  if (typeof window === 'undefined') return o
  try {
    if (window.location?.protocol !== 'https:') return o
    const rest = o.slice('http://'.length)
    const host = rest.split('/')[0].split(':')[0].toLowerCase()
    if (host === 'localhost' || host === '127.0.0.1') return o
    const upgraded = `https://${rest}`
    // Raw IPv4 + HTTPS page: browser uses TLS to this host; plain Node HTTP ⇒ ERR_SSL_PROTOCOL_ERROR.
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) && typeof console !== 'undefined' && !warnedInsecureApiUpgrade.has(upgraded)) {
      warnedInsecureApiUpgrade.add(upgraded)
      console.warn(
        '[API] Upgraded API origin to HTTPS because the app is on HTTPS:',
        upgraded,
        '— the API host must terminate TLS (e.g. nginx/Caddy/ALB in front of Node). If the server is HTTP-only, use a proper HTTPS URL or a domain with a certificate; raw IP + Node http.createServer will fail with ERR_SSL_PROTOCOL_ERROR.',
      )
    }
    return upgraded
  } catch {
    return o
  }
}

export const RESOLVED_API_ORIGIN = enforceHttpsApiOrigin(resolveApiOrigin())

export default RESOLVED_API_ORIGIN
