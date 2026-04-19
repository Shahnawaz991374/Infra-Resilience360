/**
 * Admin editing shell: **route-based only** — the dedicated `admin.html` document.
 * The public app uses `index.html` → `main.tsx` (e.g. `/`, `/index.html`).
 *
 * Do not enable the client admin shell via env flags alone; that leaks admin UI
 * when the same bundle is served from non-admin routes.
 */
export function isAdminHtmlRoute(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const p = window.location.pathname || ''
    return /(^|\/)admin\.html$/i.test(p)
  } catch {
    return false
  }
}

/** Diagnostic only; does not activate the admin shell. */
export function isAdminServiceEnv(): boolean {
  return import.meta.env.VITE_ADMIN_SERVICE_MODE === 'true'
}

/** True only on URLs whose path ends with `admin.html` (supports Vite base paths). */
export function shouldActivateAdminShell(): boolean {
  return isAdminHtmlRoute()
}
