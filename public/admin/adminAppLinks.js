/**
 * Resolve the main SPA URL when the admin UI is served under a base path (e.g. /Resilience360/admin/).
 * @param {string} query - Query string with or without leading "?"
 */
export function resolveMainAppIndexUrl(query) {
  const origin = window.location.origin
  const pathname = window.location.pathname
  const parts = pathname.split('/').filter(Boolean)
  const adminIdx = parts.indexOf('admin')
  const beforeAdmin = adminIdx >= 0 ? parts.slice(0, adminIdx) : parts
  const prefix = beforeAdmin.length ? `/${beforeAdmin.join('/')}` : ''
  const q = query.startsWith('?') ? query : `?${query}`
  return `${origin}${prefix}/index.html${q}`
}
