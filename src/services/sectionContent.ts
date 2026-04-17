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

/** Per-folder URLs for disaster-dashboard section (from GET /api/content/disasterdashboard). */
export type DisasterFolderMedia = {
  video?: string
  audio?: string
  image?: string
  pdf?: string
  document?: string
}

export type SectionContentPayload = {
  section: string
  updatedAt?: string
  videos: SectionMediaItem[]
  images: SectionMediaItem[]
  documents: SectionMediaItem[]
  /** Disaster dashboard: flat list of audio items (Mongo CMS). */
  audio?: SectionMediaItem[]
  /** Present for `disasterDashboard` when CMS provides folder-keyed URLs. */
  groupedByFolder?: Record<string, DisasterFolderMedia | { video?: string; audio?: string; image?: string }>
} & Record<string, unknown>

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
  /** Native builds: canonical manifest only (live backend); web tries CMS aliases including disaster-dashboard shortcut. */
  const paths = Capacitor.isNativePlatform()
    ? [`/content/${enc}`]
    : safe === 'disasterdashboard'
      ? [`/api/disaster-dashboard`, `/content/${enc}`, `/api/content/${enc}`]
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
 * Fetches admin-configured content for a section (MongoDB-backed; includes disaster folder map when applicable).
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
      const data = (await res.json()) as Record<string, unknown>
      return {
        ...data,
        section: String(data.section ?? safe),
        updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
        videos: Array.isArray(data.videos) ? (data.videos as SectionMediaItem[]) : [],
        images: Array.isArray(data.images) ? (data.images as SectionMediaItem[]) : [],
        documents: Array.isArray(data.documents) ? (data.documents as SectionMediaItem[]) : [],
        audio: Array.isArray(data.audio) ? (data.audio as SectionMediaItem[]) : [],
        groupedByFolder:
          data.groupedByFolder && typeof data.groupedByFolder === 'object'
            ? (data.groupedByFolder as SectionContentPayload['groupedByFolder'])
            : undefined,
      } as SectionContentPayload
    } catch {
      /* try next target */
    }
  }

  return emptyPayload(safe)
}
