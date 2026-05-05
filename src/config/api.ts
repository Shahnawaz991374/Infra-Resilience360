/**
 * API origin for the SPA. Leave unset for same-origin `/api/...` (Vite proxy in dev, or Node serving
 * the SPA). For **Vercel (UI) + AWS (API)** or native WebView builds, set **`VITE_API_BASE_URL`**
 * (preferred) or `VITE_API_URL` to your backend HTTPS origin (no trailing slash).
 */
const raw = String(import.meta.env.VITE_API_BASE_URL ?? import.meta.env.VITE_API_URL ?? '')
  .trim()
  .replace(/\/+$/, '')

function scrubDeprecatedApiHost(base: string): string {
  const s = base.trim().replace(/\/+$/, '')
  if (!s) return ''
  const lower = s.toLowerCase()
  if (lower.includes('onrender.com') || lower.includes('railway.app')) {
    if (typeof console !== 'undefined' && typeof console.warn === 'function') {
      console.warn(
        '[API] VITE_API_BASE_URL / VITE_API_URL points to a legacy Render/Railway host — ignoring. Set it to your current API (e.g. AWS).',
        s,
      )
    }
    return ''
  }
  return s
}

export default scrubDeprecatedApiHost(raw)
