import API_BASE_URL from '../config/api'

/**
 * Centralized frontend API origin.
 * Frontend/admin must always target backend host from `VITE_API_URL`.
 */
export function sameOriginApiBase(): string {
  return API_BASE_URL
}
