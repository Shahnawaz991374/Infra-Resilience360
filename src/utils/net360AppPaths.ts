/**
 * Path-aware routing for SPA + optional Vite subdirectory deploy (`import.meta.env.BASE_URL`).
 */

function stripEdges(value: string) {
  return String(value ?? '')
    .trim()
    .replace(/^\/+|\/+$/g, '')
}

export function viteBaseSegment(): string {
  return stripEdges(String(import.meta.env.BASE_URL ?? '/'))
}

/** Public profile route (`/profile` or `{base}/profile`). */
export function profileAppPath(): string {
  const b = viteBaseSegment()
  return b ? `/${b}/profile` : '/profile'
}

/** SPA home path inside `BASE_URL` (typically `/` or `/sub/). */
export function homeAppPath(): string {
  const b = viteBaseSegment()
  return b ? `/${b}/` : '/'
}
