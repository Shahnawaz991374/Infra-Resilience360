import API_BASE_URL from '../config/api'

/**
 * API origin for admin writes and non-CMS helpers (single configured base).
 * Public GET `/api/cms` reads use `cmsService.ts`, which tries `window.location.origin` first,
 * then this env base when set, so a misconfigured `VITE_API_URL` does not break the shell.
 */
export function sameOriginApiBase(): string {
  return API_BASE_URL
}
