/**
 * Client-side admin shell detection (embedded admin entry + optional env flag).
 */
export function isAdminHtmlRoute(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const p = window.location.pathname || ''
    if (/(^|\/)admin\.html$/i.test(p)) return true
    const segs = p.replace(/\/+$/, '').split('/').filter(Boolean)
    const last = segs[segs.length - 1] ?? ''
    return last === 'admin'
  } catch {
    return false
  }
}

export function isAdminServiceEnv(): boolean {
  return import.meta.env.VITE_ADMIN_SERVICE_MODE === 'true'
}

/** True when the full admin shell (bar + App) should activate. */
export function shouldActivateAdminShell(): boolean {
  return isAdminServiceEnv() || isAdminHtmlRoute()
}
