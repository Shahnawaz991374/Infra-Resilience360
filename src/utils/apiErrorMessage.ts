export const AI_ANALYSIS_UNAVAILABLE =
  'AI analysis service temporarily unavailable. Please try again.'

export const LOCATION_UNAVAILABLE =
  'Location service temporarily unavailable. Please select your city manually.'

/** Map low-level fetch/network errors to user-safe copy; preserve API errors in production. */
export function formatApiErrorMessage(
  error: unknown,
  fallback = AI_ANALYSIS_UNAVAILABLE,
): string {
  const message = error instanceof Error ? error.message : String(error ?? '').trim()
  if (!message) return fallback
  if (/failed to fetch|networkerror|network request failed|load failed|cors|aborted|timeout|econnrefused|enotfound|502|503|504/i.test(message)) {
    return fallback
  }
  return message
}
