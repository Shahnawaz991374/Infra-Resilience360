import API_BASE from '../config/api'

/**
 * Build absolute API URLs. Set `VITE_API_BASE_URL` or `VITE_API_URL` in `.env` (e.g. Railway or `http://localhost:8787` for local dev).
 */
export const buildApiUrl = (path: string): string => {
  if (!path.startsWith('/')) {
    throw new Error(`API path must start with '/': ${path}`)
  }

  return `${API_BASE}${path}`
}

/** Ordered URL candidates (single deterministic backend target). */
export const buildApiTargets = (path: string): string[] => {
  if (!path.startsWith('/')) {
    throw new Error(`API path must start with '/': ${path}`)
  }
  return [buildApiUrl(path)]
}
