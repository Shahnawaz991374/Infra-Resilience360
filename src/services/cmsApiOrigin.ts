import { API_BASE } from './apiBase'

/**
 * API origin for admin writes and non-CMS helpers (aligned with `API_BASE` in `apiBase.ts`).
 * Public GET `/api/cms` reads use `cmsService.ts`, which tries `window.location.origin` first,
 * then the env base when set, so a misconfigured `VITE_API_URL` does not break the shell.
 */
export function sameOriginApiBase(): string {
  return API_BASE
}
