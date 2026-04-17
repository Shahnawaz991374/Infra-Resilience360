/** Same-origin relative paths when unset (works when API and static app share one Railway service). */
const API_BASE = String(
  import.meta.env.VITE_API_URL ?? import.meta.env.VITE_API_BASE_URL ?? '',
)
  .trim()
  .replace(/\/+$/, '')

/**
 * Build absolute API URLs. Set `VITE_API_BASE_URL` or `VITE_API_URL` in `.env` (e.g. Railway or `http://localhost:8787` for local dev).
 */
export const buildApiUrl = (path: string): string => {
  if (!path.startsWith('/')) {
    throw new Error(`API path must start with '/': ${path}`)
  }

  return `${API_BASE}${path}`
}

/**
 * Ordered URL candidates: configured origin first, then same-origin relative `path` when a base URL is set
 * (recovers misconfigured deploys where the API is actually served with the static app).
 */
export const buildApiTargets = (path: string): string[] => {
  if (!path.startsWith('/')) {
    throw new Error(`API path must start with '/': ${path}`)
  }
  const primary = buildApiUrl(path)
  if (!API_BASE) {
    return [primary]
  }
  if (primary === path) {
    return [path]
  }
  return [primary, path]
}
