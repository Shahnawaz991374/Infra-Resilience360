function stripTrailingSlash(value: string): string {
  return String(value ?? '').trim().replace(/\/+$/, '')
}

function readPortalApiBaseHint(): string {
  if (typeof window === 'undefined') return ''
  try {
    const p = new URLSearchParams(window.location.search)
    const raw = stripTrailingSlash(p.get('r360_api_base') || '')
    if (!raw) return ''
    if (!/^https?:\/\//i.test(raw)) return ''
    return raw
  } catch {
    return ''
  }
}

const API_BASE_HINT = readPortalApiBaseHint()

export function buildPortalApiUrl(path: string): string {
  if (!path.startsWith('/')) {
    throw new Error(`API path must start with '/': ${path}`)
  }
  if (API_BASE_HINT) return `${API_BASE_HINT}${path}`
  if (typeof window === 'undefined') return path
  try {
    return new URL(path, window.location.origin).toString()
  } catch {
    return path
  }
}

/**
 * Disaster Dashboard portal should try same-origin API first (Vercel rewrite/proxy),
 * then optionally fallback to `r360_api_base` when provided in iframe URL.
 */
export function buildPortalApiTargets(path: string): string[] {
  if (!path.startsWith('/')) {
    throw new Error(`API path must start with '/': ${path}`)
  }
  const out: string[] = [path]
  const absSameOrigin = buildPortalApiUrl(path)
  if (!out.includes(absSameOrigin)) out.push(absSameOrigin)
  if (API_BASE_HINT) {
    const hinted = `${API_BASE_HINT}${path}`
    if (!out.includes(hinted)) out.push(hinted)
  }
  return out
}

