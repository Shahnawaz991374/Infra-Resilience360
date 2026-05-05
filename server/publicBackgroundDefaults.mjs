/** Optional last-resort background URLs when Mongo/library/homepage leave fields empty.
 * @deprecated Prefer Mongo-only URLs; kept for callers that still import the symbol.
 */
export function defaultBackgroundMediaFromEnv() {
  return { video: '', image: '' }
}

/** @deprecated No-op: do not inject env-based S3 URLs into homepage payloads. */
export function applyEnvBackgroundToHomepageFields(payload) {
  return payload && typeof payload === 'object' ? { ...payload } : {}
}
