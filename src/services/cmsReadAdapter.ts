import { sameOriginApiBase } from './cmsApiOrigin'
import { fetchApi } from './apiBase'

export type CmsMappedElement = {
  meta?: {
    section?: string
    matchedId?: string
    type?: string
    sourceRef?: string
    mappedAt?: string
  }
  content?: Record<string, unknown>
  style?: Record<string, unknown>
  media?: Record<string, unknown>
  visibility?: {
    visible?: boolean
    roleMatrix?: Record<string, boolean>
  }
}

export type CmsMappedSectionDocument = {
  section: string
  docKey: string
  defaults?: Record<string, unknown>
  elements?: CmsMappedElement[]
}

type CmsMappingDefaultsResponse = {
  version?: string
  generatedAt?: string
  sections?: Record<string, CmsMappedSectionDocument>
}

let inflight: Promise<CmsMappingDefaultsResponse | null> | null = null

function isNonEmpty(value: unknown): boolean {
  if (value === null || value === undefined) return false
  if (typeof value === 'string') return value.trim().length > 0
  if (Array.isArray(value)) return value.length > 0
  if (typeof value === 'object') return Object.keys(value as Record<string, unknown>).length > 0
  return true
}

function mergeCmsFirst<T>(cmsValue: T, fallbackValue: T): T {
  if (!isNonEmpty(cmsValue)) return fallbackValue
  if (!isNonEmpty(fallbackValue)) return cmsValue
  if (Array.isArray(cmsValue) || Array.isArray(fallbackValue)) return cmsValue
  if (typeof cmsValue === 'object' && typeof fallbackValue === 'object') {
    const out: Record<string, unknown> = { ...(fallbackValue as Record<string, unknown>) }
    for (const [key, value] of Object.entries(cmsValue as Record<string, unknown>)) {
      const fb = out[key]
      out[key] =
        typeof value === 'object' && value !== null && typeof fb === 'object' && fb !== null ?
          mergeCmsFirst(value as Record<string, unknown>, fb as Record<string, unknown>)
        : isNonEmpty(value) ? value
        : fb
    }
    return out as T
  }
  return isNonEmpty(cmsValue) ? cmsValue : fallbackValue
}

export function invalidateCmsMappingCache() {
  /* Mapping is not retained between calls; do not clear inflight (avoids racing an in-flight fetch). */
}

/** Always hits the network (inflight dedupe only). With Mongo + API, mapping sections are read from `cms_phase2_mappings` (see server `cmsPhase2MappingStore.mjs`). */
export async function fetchCmsMappingDefaults(): Promise<CmsMappingDefaultsResponse | null> {
  if (inflight) return inflight
  inflight = (async () => {
    try {
      const res = await fetchApi(`${sameOriginApiBase()}/api/cms-mapping/defaults`, { cache: 'no-store' })
      if (!res.ok) return null
      const data = (await res.json()) as CmsMappingDefaultsResponse
      if (!data || typeof data !== 'object' || !data.sections || typeof data.sections !== 'object') {
        return null
      }
      return data
    } catch {
      return null
    } finally {
      inflight = null
    }
  })()
  return inflight
}

export async function getCmsMappedSection(section: string): Promise<CmsMappedSectionDocument | null> {
  const data = await fetchCmsMappingDefaults()
  if (!data?.sections) return null
  const key = String(section || '').trim()
  if (!key) return null
  return data.sections[key] ?? null
}

export async function resolveCmsFirst<T>(
  section: string,
  fallbackValue: T,
  selectCmsValue: (doc: CmsMappedSectionDocument) => T | null | undefined,
  label: string,
): Promise<T> {
  const doc = await getCmsMappedSection(section)
  if (!doc) {
    console.info(`[cms-adapter] ${label}: fallback used (mapping unavailable)`)
    return fallbackValue
  }
  const picked = selectCmsValue(doc)
  if (!isNonEmpty(picked)) {
    console.info(`[cms-adapter] ${label}: fallback used (cms empty)`)
    return fallbackValue
  }
  console.info(`[cms-adapter] ${label}: cms data used`)
  return mergeCmsFirst(picked as T, fallbackValue)
}

/**
 * CMS priority mode: when mapping data exists and passes validation, return CMS payload only (no merge with fallback).
 * If validation fails or mapping is missing, return fallback unchanged.
 */
export async function resolveCmsPriority<T>(
  section: string,
  fallbackValue: T,
  selectCmsValue: (doc: CmsMappedSectionDocument) => T | null | undefined,
  validate: (value: T) => boolean,
  label: string,
): Promise<T> {
  const doc = await getCmsMappedSection(section)
  if (!doc) {
    console.info(`[cms-adapter] ${label}: priority mode — fallback (no mapping doc)`)
    return fallbackValue
  }
  const picked = selectCmsValue(doc)
  if (!isNonEmpty(picked) || !validate(picked as T)) {
    console.info(`[cms-adapter] ${label}: priority mode — fallback (cms missing or failed validation)`)
    return fallbackValue
  }
  console.info(`[cms-adapter] ${label}: priority mode — cms-only (validated)`)
  return picked as T
}

