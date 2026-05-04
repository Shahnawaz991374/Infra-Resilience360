import { getCmsMappedSection, resolveCmsFirst, type CmsMappedSectionDocument } from './cmsReadAdapter'
import { sameOriginApiBase } from './cmsApiOrigin'
import {
  extractLearnSeedPayloadFromSectionDocument,
  normalizeLearnVideoCmsRows,
  validateLearnPayloadForCmsPriority,
} from '../utils/learnSeedsValidation'

export { validateLearnPayloadForCmsPriority } from '../utils/learnSeedsValidation'

export type LearnVideoSeed = {
  id: string
  title: string
  summary: string
  fileName: string
  /** Playback URL from CMS/Mongo (`videos[].url` for matchedId). */
  url?: string
  /** Canonical S3 object key when provided by CMS/Mongo. */
  s3Key?: string
}
export type InfraModelSeed = {
  id: string
  title: string
  description: string
  features: string[]
  advantagesPakistan: string[]
}

export type CmsSectionSeeds = {
  learn?: {
    videos?: LearnVideoSeed[]
    iconMap?: Record<string, string>
  }
  infraModels?: {
    models?: InfraModelSeed[]
    pdfMap?: Record<string, string>
  }
  riskMaps?: {
    provinceRisk?: Record<string, { earthquake: string; flood: string; infraRisk: string; landslide: string }>
    districtCenters?: Record<string, { lat: number; lng: number }>
  }
  portals?: {
    pgbcSrc?: string
    materialHubsSrc?: string
    retrofitCalculatorSrc?: string
    smartConstructionSrc?: string
    disasterDashboardCandidates?: string[]
    visibility?: Record<string, boolean>
  }
}

const LEARN_SEEDS_LS_KEY = 'r360-learn-seeds-cms'

export type LearnSeedsWithPriority = NonNullable<CmsSectionSeeds['learn']> & { cmsPriority: boolean }

function getElement(doc: CmsMappedSectionDocument, matchedId: string) {
  return doc.elements?.find((e) => e?.meta?.matchedId === matchedId) ?? null
}

function isValidPortalSource(value: unknown): value is string {
  const v = String(value ?? '').trim()
  if (!v) return false
  if (/^[a-zA-Z_$][\w$]*\s*\(/.test(v)) return false
  if (/\bfunction\b|=>/.test(v)) return false
  if (/^https?:\/\//i.test(v)) return true
  if (/^\//.test(v)) return true
  return /^[a-z0-9][a-z0-9\-_/]*\.html$/i.test(v)
}

function sanitizePortalSource(value: unknown): string | undefined {
  return isValidPortalSource(value) ? String(value).trim() : undefined
}

function sanitizePortalSourceList(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined
  const out = value.map((v) => sanitizePortalSource(v)).filter((v): v is string => Boolean(v))
  return out.length > 0 ? out : undefined
}

function mergeLearnIconMap(raw: Record<string, unknown>, fallback: Record<string, string>): Record<string, string> {
  const im = raw.iconMap
  if (!im || typeof im !== 'object' || Array.isArray(im)) return fallback
  const keys = Object.keys(im as Record<string, unknown>)
  if (keys.length === 0) return fallback
  const out = { ...fallback }
  for (const [k, v] of Object.entries(im as Record<string, unknown>)) {
    if (typeof v === 'string' && v.trim()) out[k] = v.trim()
  }
  return out
}

function buildLearnVideosCmsOnly(
  fallbackVideos: LearnVideoSeed[],
  rows: Array<{ matchedId: string; url: string; s3Key?: string }>,
): LearnVideoSeed[] {
  const byId = new Map(fallbackVideos.map((v) => [v.id, v]))
  return rows.map((row) => {
    const base = byId.get(row.matchedId)
    if (!base) {
      throw new Error(`[learn-seeds] missing static catalog card for matchedId=${row.matchedId}`)
    }
    const s3Key = row.s3Key?.trim()
    return s3Key ? { ...base, url: row.url, s3Key } : { ...base, url: row.url }
  })
}

function tryLearnCmsPriority(
  fallback: NonNullable<CmsSectionSeeds['learn']>,
  raw: Record<string, unknown>,
  allowedCardIds: Set<string>,
): LearnSeedsWithPriority | null {
  if (!validateLearnPayloadForCmsPriority(raw, allowedCardIds)) return null
  const rows = normalizeLearnVideoCmsRows(raw.videos)
  const fb = fallback.videos ?? []
  if (fb.length === 0) return null
  const videos = buildLearnVideosCmsOnly(fb, rows)
  const iconMap = mergeLearnIconMap(raw, fallback.iconMap ?? {})
  return { videos, iconMap, cmsPriority: true }
}

export async function fetchLearnSeedsWithFallback(
  fallback: NonNullable<CmsSectionSeeds['learn']>,
): Promise<LearnSeedsWithPriority> {
  const allowedCardIds = new Set((fallback.videos ?? []).map((v) => v.id))

  const persistRaw = (raw: Record<string, unknown>) => {
    try {
      localStorage.setItem(LEARN_SEEDS_LS_KEY, JSON.stringify(raw))
    } catch {
      /* ignore */
    }
  }

  const fallbackResult: LearnSeedsWithPriority = {
    videos: fallback.videos ?? [],
    iconMap: fallback.iconMap ?? {},
    cmsPriority: false,
  }

  // 1) API: section-scoped mapping document (same payload as embedded in /api/cms-mapping/defaults).
  try {
    const res = await fetch(`${sameOriginApiBase()}/api/cms-mapping/defaults/learnTrain`, { cache: 'no-store' })
    if (res.ok) {
      const data = (await res.json()) as { document?: CmsMappedSectionDocument }
      const doc = data?.document
      if (doc && typeof doc === 'object') {
        const raw = extractLearnSeedPayloadFromSectionDocument(doc)
        const merged = tryLearnCmsPriority(fallback, raw, allowedCardIds)
        if (merged) {
          persistRaw(raw)
          return merged
        }
      }
    }
  } catch {
    /* offline */
  }

  // 2) localStorage: last validated raw payload only enables priority after re-validation.
  try {
    const cached = localStorage.getItem(LEARN_SEEDS_LS_KEY)
    if (cached) {
      const raw = JSON.parse(cached) as Record<string, unknown>
      const merged = tryLearnCmsPriority(fallback, raw, allowedCardIds)
      if (merged) return merged
    }
  } catch {
    /* ignore */
  }

  // 3) CMS mapping cache (learnTrain) — matchedId + url from catalog / defaults.
  const doc = await getCmsMappedSection('learnTrain')
  if (doc) {
    const raw = extractLearnSeedPayloadFromSectionDocument(doc)
    const merged = tryLearnCmsPriority(fallback, raw, allowedCardIds)
    if (merged) {
      persistRaw(raw)
      return merged
    }
  }

  return fallbackResult
}

export async function fetchInfraSeedsWithFallback(
  fallback: NonNullable<CmsSectionSeeds['infraModels']>,
): Promise<NonNullable<CmsSectionSeeds['infraModels']>> {
  return resolveCmsFirst(
    'infraModels',
    fallback,
    (doc) => {
      const models = getElement(doc, 'infra-model-dataset')
      const pdf = getElement(doc, 'infra-model-pdf-map')
      return {
        models: (models?.content?.models as InfraModelSeed[] | undefined) ?? undefined,
        pdfMap: (pdf?.media?.pdfMap as Record<string, string> | undefined) ?? undefined,
      }
    },
    'infra-seeds',
  )
}

export async function fetchRiskSeedsWithFallback(
  fallback: NonNullable<CmsSectionSeeds['riskMaps']>,
): Promise<NonNullable<CmsSectionSeeds['riskMaps']>> {
  return resolveCmsFirst(
    'riskMapsReadiness',
    fallback,
    (doc) => {
      const province = getElement(doc, 'province-risk-table')
      const district = getElement(doc, 'district-centers')
      return {
        provinceRisk:
          (province?.content?.provinceRisk as Record<
            string,
            { earthquake: string; flood: string; infraRisk: string; landslide: string }
          > | undefined) ?? undefined,
        districtCenters:
          (district?.content?.districtCenters as Record<string, { lat: number; lng: number }> | undefined) ??
          undefined,
      }
    },
    'risk-seeds',
  )
}

export async function fetchPortalSeedsWithFallback(
  fallback: NonNullable<CmsSectionSeeds['portals']>,
): Promise<NonNullable<CmsSectionSeeds['portals']>> {
  return resolveCmsFirst(
    'portals',
    fallback,
    (doc) => {
      const pgbc = getElement(doc, 'pgbc-portal')
      const mh = getElement(doc, 'material-hubs-portal')
      const rc = getElement(doc, 'retrofit-calculator-portal')
      const sc = getElement(doc, 'smart-construction-portal')
      const dd = getElement(doc, 'disaster-dashboard-portal')
      return {
        pgbcSrc: sanitizePortalSource(pgbc?.content?.sourceTemplate),
        materialHubsSrc: sanitizePortalSource(mh?.content?.sourceTemplate),
        retrofitCalculatorSrc: sanitizePortalSource(rc?.content?.sourceTemplate),
        smartConstructionSrc: sanitizePortalSource(sc?.content?.sourceTemplate),
        disasterDashboardCandidates:
          sanitizePortalSourceList(dd?.content?.sourceCandidates) ??
          (sanitizePortalSource(dd?.content?.sourceTemplate) ? [String(dd?.content?.sourceTemplate).trim()] : undefined),
        visibility: {
          pgbc: pgbc?.visibility?.visible !== false,
          materialHubs: mh?.visibility?.visible !== false,
          retrofitCalculator: rc?.visibility?.visible !== false,
          smartConstruction: sc?.visibility?.visible !== false,
          disasterDashboard: dd?.visibility?.visible !== false,
        },
      }
    },
    'portal-seeds',
  )
}

