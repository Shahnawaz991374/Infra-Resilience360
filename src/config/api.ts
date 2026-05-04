/**
 * API origin for the SPA. Leave unset for same-origin `/api/...` (Vite proxy in dev, or Node serving
 * the SPA). For **Vercel + AWS** or **Capacitor APK** with a remote API, set `VITE_API_URL` or
 * `VITE_API_BASE_URL` to your backend HTTPS origin (no trailing slash).
 */
const raw = String(import.meta.env.VITE_API_URL ?? import.meta.env.VITE_API_BASE_URL ?? '')
  .trim()
  .replace(/\/+$/, '')

export default raw
