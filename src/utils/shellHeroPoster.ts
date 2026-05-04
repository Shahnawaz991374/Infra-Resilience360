import { fixApiUrl } from './fixApiUrl'

/**
 * Poster URL for the home shell background video: prefer a real still image from
 * shell styles when present; otherwise the shipped WebP hero (LCP-friendly first paint).
 */
export function resolveShellVideoPoster(shellBackgroundImage: string): string {
  const raw = String(shellBackgroundImage ?? '').trim()
  if (raw) {
    const resolved = fixApiUrl(raw) ?? raw
    const path = resolved.split(/[?#]/)[0].toLowerCase()
    if (!/\.(mp4|webm|mov|m4v)(\?|$)/.test(path) && /\.(png|jpe?g|webp|gif|svg|avif)(\?|$)/.test(path)) {
      return resolved
    }
  }
  const base = String(import.meta.env.BASE_URL || '/')
  const prefix = base.endsWith('/') ? base : `${base}/`
  return `${prefix}app-background.webp`
}
