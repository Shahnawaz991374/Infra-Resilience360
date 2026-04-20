import { Capacitor } from '@capacitor/core'

import { buildApiTargets } from './apiBase'
import { fetchAllMedia } from './cmsMediaApi'
import type { CmsMediaLibraryItem } from '../types/cmsMedia'

export type SectionMediaItem = {
  id: string
  assetId?: string
  url: string
  kind?: 'video' | 'image' | 'document' | 'audio'
  type?: 'video' | 'image' | 'pdf' | 'audio' | 'other'
  section?: string
  folder?: string
  s3Key?: string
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

const normalizeSectionKey = (raw: string): string =>
  String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')

const sectionAliases = (section: string): Set<string> => {
  const s = normalizeSectionKey(section)
  const out = new Set<string>([s])
  if (s === 'disasterdashboard' || s === 'disaster-dashboard') {
    out.add('disasterdashboard')
    out.add('disaster-dashboard')
  }
  if (s === 'inframodels' || s === 'infra-models') {
    out.add('inframodels')
    out.add('infra-models')
  }
  return out
}

const inferFolderFromS3Key = (item: CmsMediaLibraryItem): string => {
  if (item.folder?.trim()) return item.folder.trim()
  const key = String(item.s3Key ?? '').trim()
  if (!key) return ''
  const parts = key.split('/').filter(Boolean)
  if (parts.length < 3) return ''
  if (parts[0] !== 'universal-cms') return ''
  return parts[2] ?? ''
}

const inferTypeFromUrl = (url: string): CmsMediaLibraryItem['type'] => {
  const clean = String(url || '').toLowerCase().split('?')[0]
  if (/\.(mp4|webm|mov|m4v)$/i.test(clean)) return 'video'
  if (/\.(mp3|wav|ogg|aac|m4a)$/i.test(clean)) return 'audio'
  if (/\.(png|jpg|jpeg|gif|webp|svg)$/i.test(clean)) return 'image'
  if (/\.pdf$/i.test(clean)) return 'pdf'
  return 'other'
}

const toSectionMediaItem = (item: CmsMediaLibraryItem): SectionMediaItem => {
  const url = String(item.url ?? '').trim()
  const s3Key = String(item.s3Key ?? '').trim()
  const fileName = (s3Key.split('/').pop() || '').trim() || undefined
  const type = item.type || inferTypeFromUrl(url)
  return {
    id: String(item.id ?? ''),
    assetId: String(item.id ?? ''),
    url,
    kind: type === 'pdf' ? 'document' : type === 'audio' ? 'audio' : type === 'image' ? 'image' : 'video',
    type,
    section: String(item.section ?? ''),
    folder: inferFolderFromS3Key(item),
    s3Key: s3Key || undefined,
    title: fileName,
    fileName,
  }
}

function buildSectionPayloadFromMedia(section: string, items: CmsMediaLibraryItem[]): SectionContentPayload {
  const aliases = sectionAliases(section)
  const bySection = items.filter((item) => aliases.has(normalizeSectionKey(item.section)))
  const videos: SectionMediaItem[] = []
  const images: SectionMediaItem[] = []
  const documents: SectionMediaItem[] = []
  const audio: SectionMediaItem[] = []
  const groupedByFolder: Record<string, DisasterFolderMedia> = {}

  for (const raw of bySection) {
    const item = toSectionMediaItem(raw)
    if (!item.url) continue
    const folder = item.folder || 'general'
    if (!groupedByFolder[folder]) groupedByFolder[folder] = {}
    if (item.type === 'video') {
      videos.push(item)
      if (!groupedByFolder[folder].video) groupedByFolder[folder].video = item.url
      continue
    }
    if (item.type === 'audio') {
      audio.push(item)
      if (!groupedByFolder[folder].audio) groupedByFolder[folder].audio = item.url
      continue
    }
    if (item.type === 'pdf') {
      documents.push(item)
      if (!groupedByFolder[folder].pdf) groupedByFolder[folder].pdf = item.url
      if (!groupedByFolder[folder].document) groupedByFolder[folder].document = item.url
      continue
    }
    if (item.type === 'image') {
      images.push(item)
      if (!groupedByFolder[folder].image) groupedByFolder[folder].image = item.url
      continue
    }
  }
  const updatedAt =
    bySection
      .map((item) => Date.parse(String(item.updatedAt || item.createdAt || '')))
      .filter((ts) => Number.isFinite(ts))
      .sort((a, b) => b - a)[0] ?? undefined

  return {
    section,
    updatedAt: updatedAt ? new Date(updatedAt).toISOString() : undefined,
    videos,
    images,
    documents,
    audio,
    groupedByFolder: Object.keys(groupedByFolder).length > 0 ? groupedByFolder : undefined,
  }
}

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

  /** Primary source: Mongo media library (/api/media) with client-side section/folder filtering. */
  try {
    const allMedia = await fetchAllMedia()
    if (Array.isArray(allMedia) && allMedia.length > 0) {
      return buildSectionPayloadFromMedia(safe, allMedia)
    }
  } catch {
    /* continue to section content fallback */
  }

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
