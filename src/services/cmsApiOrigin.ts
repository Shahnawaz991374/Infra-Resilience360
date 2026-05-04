import API_BASE_URL from '../config/api'

/**
 * Centralized frontend API origin (no trailing slash).
 * When empty, callers should use paths like `/api/...` against the page origin, or combine with
 * `window.location.origin` where a full URL is required.
 */
export function sameOriginApiBase(): string {
  return API_BASE_URL
}
