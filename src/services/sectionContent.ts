import { Capacitor } from '@capacitor/core'

import { buildApiTargets } from './apiBase'

export type SectionMediaItem = {
  id: string
  assetId?: string
  url: string
  kind?: 'video' | 'image' | 'document'
  title?: string
  fileName?: string
}

export type SectionContentPayload = {
  section: string
  updatedAt?: string
  videos: SectionMediaItem[]
  images: SectionMediaItem[]
  documents: SectionMediaItem[]
}

const emptyPayload = (section: string): SectionContentPayload => ({
  section,
  videos: [],
  images: [],
  documents: [],
})

/**
 * Build fetch URLs: canonical `/content/:section` first, then `/api/content/:section`,
 * each expanded via `buildApiTargets` (same-origin + configured API base + mobile fallbacks).
 */
export function buildSectionContentFetchTargets(section: string): string[] {
  const safe = String(section ?? '')
    .trim()
    .replace(/[^a-z0-9-]/gi, '')
    .toLowerCase()
  if (!safe) return []

  const enc = encodeURIComponent(safe)
  /** Native builds: canonical manifest only (live backend); dev web may try `/api/content` alias. */
  const paths = Capacitor.isNativePlatform()
    ? [`/content/${enc}`]
    : [`/content/${enc}`, `/api/content/${enc}`]
  const seen = new Set<string>()
  const out: string[] = []
  for (const p of paths) {
    for (const t of buildApiTargets(p)) {
      if (!seen.has(t)) {
        seen.add(t)
        out.push(t)
      }
    }
  }
  return out
}

/**
 * Fetches admin-configured content for a section.
 * Priority in playback helpers: API → existing static → S3 fallback.
 */
export async function fetchSectionContent(section: string): Promise<SectionContentPayload> {
  const safe = String(section ?? '')
    .trim()
    .replace(/[^a-z0-9-]/gi, '')
    .toLowerCase()
  if (!safe) return emptyPayload('')

  const targets = buildSectionContentFetchTargets(safe)
  for (const url of targets) {
    try {
      const res = await fetch(url, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache',
          Pragma: 'no-cache',
        },
      })
      if (!res.ok) continue
      const data = (await res.json()) as Partial<SectionContentPayload>
      return {
        section: String(data.section ?? safe),
        updatedAt: data.updatedAt,
        videos: Array.isArray(data.videos) ? data.videos : [],
        images: Array.isArray(data.images) ? data.images : [],
        documents: Array.isArray(data.documents) ? data.documents : [],
      }
    } catch {
      /* try next target */
    }
  }

  return emptyPayload(safe)
}
