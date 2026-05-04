/**
 * API origin for the SPA. Leave unset for same-origin `/api/...` (Vite proxy in dev, or Node serving
 * the SPA). For **Vercel (UI) + AWS (API)** or native WebView builds, set **`VITE_API_BASE_URL`**
 * (preferred) or `VITE_API_URL` to your backend HTTPS origin (no trailing slash).
 */
const raw = String(import.meta.env.VITE_API_BASE_URL ?? import.meta.env.VITE_API_URL ?? '')
  .trim()
  .replace(/\/+$/, '')

export default raw
