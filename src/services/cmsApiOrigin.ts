/**
 * Production: one Railway service runs `npm start` → Express serves `/api/*` + Vite `dist/`
 * (including `/admin.html`). Always call APIs on the same host as the page.
 */
export function sameOriginApiBase(): string {
  return typeof window !== 'undefined' ? window.location.origin : ''
}
