/**
 * Learn `<video src>`: resolve relative `/api/...` against API base so static hosts issue a real request.
 */
export function ensureAbsoluteLearnVideoUrl(raw?: string): string {
  if (!raw) return ''

  const cleaned = raw.trim()

  // Allow full URLs directly
  if (/^https?:\/\//i.test(cleaned)) {
    return cleaned
  }

  // Allow API-relative paths
  if (cleaned.startsWith('/api/')) {
    const base = import.meta.env.VITE_API_URL || window.location.origin
    return base.replace(/\/$/, '') + cleaned
  }

  // Otherwise block
  return ''
}
