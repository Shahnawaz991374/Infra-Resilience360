/**
 * API origin for the SPA. Leave unset in `.env` to use same-origin `/api/...` (works with Vite proxy
 * in dev and when the Node server serves the built app). Set `VITE_API_URL` or `VITE_API_BASE_URL`
 * when the frontend is hosted separately from the API (e.g. static CDN → Railway).
 */
const raw = String(import.meta.env.VITE_API_URL ?? import.meta.env.VITE_API_BASE_URL ?? '')
  .trim()
  .replace(/\/+$/, '')

export default raw
