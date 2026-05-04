import { getCmsMappedSection, type CmsMappedSectionDocument } from './cmsReadAdapter'
import { sameOriginApiBase } from './cmsApiOrigin'
import {
  extractLearnSeedPayloadFromSectionDocument,
  normalizeLearnVideoCmsRows,
  validateLearnPayloadMongoAuthoritative,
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

function tryLearnMongoAuthoritative(raw: Record<string, unknown>): LearnSeedsWithPriority | null {
  if (!validateLearnPayloadMongoAuthoritative(raw)) return null
  const rows = normalizeLearnVideoCmsRows(raw.videos)
  const videos: LearnVideoSeed[] = rows.map((row) => ({
    id: row.matchedId,
    title: String(row.title),
    summary: String(row.summary),
    fileName: row.fileName?.trim() ? row.fileName : row.matchedId,
    url: row.url,
    s3Key: row.s3Key,
  }))
  const iconMap = mergeLearnIconMap(raw, {})
  return { videos, iconMap, cmsPriority: true }
}

function emptyLearnSeeds(): LearnSeedsWithPriority {
  return { videos: [], iconMap: {}, cmsPriority: false }
}

export async function fetchLearnSeedsWithFallback(
  _fallback: NonNullable<CmsSectionSeeds['learn']>,
): Promise<LearnSeedsWithPriority> {
  try {
    const res = await fetch(`${sameOriginApiBase()}/api/cms-mapping/defaults/learnTrain`, { cache: 'no-store' })
    if (res.ok) {
      const data = (await res.json()) as { document?: CmsMappedSectionDocument }
      const doc = data?.document
      if (doc && typeof doc === 'object') {
        const raw = extractLearnSeedPayloadFromSectionDocument(doc)
        const merged = tryLearnMongoAuthoritative(raw)
        if (merged) return merged
      }
    }
  } catch (e) {
    console.error('[learn-seeds] CMS mapping API failed (Mongo-only)', e)
  }

  const doc = await getCmsMappedSection('learnTrain')
  if (doc) {
    const raw = extractLearnSeedPayloadFromSectionDocument(doc)
    const merged = tryLearnMongoAuthoritative(raw)
    if (merged) return merged
  }

  return emptyLearnSeeds()
}

export async function fetchInfraSeedsWithFallback(
  _fallback: NonNullable<CmsSectionSeeds['infraModels']>,
): Promise<NonNullable<CmsSectionSeeds['infraModels']>> {
  const doc = await getCmsMappedSection('infraModels')
  if (!doc) return { models: [], pdfMap: {} }
  const models = getElement(doc, 'infra-model-dataset')
  const pdf = getElement(doc, 'infra-model-pdf-map')
  const m = (models?.content?.models as InfraModelSeed[] | undefined) ?? []
  const pdfMap = (pdf?.media?.pdfMap as Record<string, string> | undefined) ?? {}
  return { models: m, pdfMap }
}

export async function fetchRiskSeedsWithFallback(
  _fallback: NonNullable<CmsSectionSeeds['riskMaps']>,
): Promise<NonNullable<CmsSectionSeeds['riskMaps']>> {
  const doc = await getCmsMappedSection('riskMapsReadiness')
  if (!doc) return { provinceRisk: {}, districtCenters: {} }
  const province = getElement(doc, 'province-risk-table')
  const district = getElement(doc, 'district-centers')
  const provinceRisk =
    (province?.content?.provinceRisk as Record<
      string,
      { earthquake: string; flood: string; infraRisk: string; landslide: string }
    > | undefined) ?? {}
  const districtCenters =
    (district?.content?.districtCenters as Record<string, { lat: number; lng: number }> | undefined) ?? {}
  return { provinceRisk, districtCenters }
}

export async function fetchPortalSeedsWithFallback(
  _fallback: NonNullable<CmsSectionSeeds['portals']>,
): Promise<NonNullable<CmsSectionSeeds['portals']>> {
  const doc = await getCmsMappedSection('portals')
  const emptyVisibility = {
    pgbc: false,
    materialHubs: false,
    retrofitCalculator: false,
    smartConstruction: false,
    disasterDashboard: false,
  }
  if (!doc) {
    return {
      pgbcSrc: '',
      materialHubsSrc: '',
      retrofitCalculatorSrc: '',
      smartConstructionSrc: '',
      disasterDashboardCandidates: [],
      visibility: emptyVisibility,
    }
  }
  const pgbc = getElement(doc, 'pgbc-portal')
  const mh = getElement(doc, 'material-hubs-portal')
  const rc = getElement(doc, 'retrofit-calculator-portal')
  const sc = getElement(doc, 'smart-construction-portal')
  const dd = getElement(doc, 'disaster-dashboard-portal')
  return {
    pgbcSrc: sanitizePortalSource(pgbc?.content?.sourceTemplate) ?? '',
    materialHubsSrc: sanitizePortalSource(mh?.content?.sourceTemplate) ?? '',
    retrofitCalculatorSrc: sanitizePortalSource(rc?.content?.sourceTemplate) ?? '',
    smartConstructionSrc: sanitizePortalSource(sc?.content?.sourceTemplate) ?? '',
    disasterDashboardCandidates:
      sanitizePortalSourceList(dd?.content?.sourceCandidates) ??
      (sanitizePortalSource(dd?.content?.sourceTemplate) ? [String(dd?.content?.sourceTemplate).trim()] : []),
    visibility: {
      pgbc: pgbc?.visibility?.visible !== false,
      materialHubs: mh?.visibility?.visible !== false,
      retrofitCalculator: rc?.visibility?.visible !== false,
      smartConstruction: sc?.visibility?.visible !== false,
      disasterDashboard: dd?.visibility?.visible !== false,
    },
  }
}

