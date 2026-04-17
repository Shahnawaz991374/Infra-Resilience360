/** Same-origin relative paths when unset (works when API and static app share one Railway service). */
const API_BASE = String(
  import.meta.env.VITE_API_URL ?? import.meta.env.VITE_API_BASE_URL ?? '',
)
  .trim()
  .replace(/\/+$/, '')

/**
 * Build absolute API URLs. Set `VITE_API_BASE_URL` in `.env` (e.g. Railway or `http://localhost:8787` for local dev).
 */
export const buildApiUrl = (path: string): string => {
  if (!path.startsWith('/')) {
    throw new Error(`API path must start with '/': ${path}`)
  }

  return `${API_BASE}${path}`
}

/** Single target list for fetch retry helpers (same base as `buildApiUrl`). */
export const buildApiTargets = (path: string): string[] => {
  return [buildApiUrl(path)]
}
