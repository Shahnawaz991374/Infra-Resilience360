import { resolveCmsFirst, type CmsMappedSectionDocument } from './cmsReadAdapter'

export type LearnVideoSeed = { id: string; title: string; summary: string; fileName: string }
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

export async function fetchLearnSeedsWithFallback(
  fallback: NonNullable<CmsSectionSeeds['learn']>,
): Promise<NonNullable<CmsSectionSeeds['learn']>> {
  return resolveCmsFirst(
    'learnTrain',
    fallback,
    (doc) => {
      const catalog = getElement(doc, 'learn-video-catalog')
      const icon = getElement(doc, 'learn-card-icons')
      return {
        videos: (catalog?.content?.cards as LearnVideoSeed[] | undefined) ?? undefined,
        iconMap: (icon?.media?.iconMap as Record<string, string> | undefined) ?? undefined,
      }
    },
    'learn-seeds',
  )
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

