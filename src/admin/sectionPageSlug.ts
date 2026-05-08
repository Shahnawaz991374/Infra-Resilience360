import type { SectionKey } from '../types/sectionKeys'

/** Maps App section keys to stable CMS page slugs (GET /api/page-config?page=…). Excludes profile (uses homepage CMS shell). */
const SECTION_TO_SLUG: Record<Exclude<SectionKey, 'profile'>, string> = {
  bestPractices: 'best-practices',
  riskMaps: 'risk-maps',
  liveEarthquakeMap: 'live-earthquake-map',
  designToolkit: 'design-toolkit',
  infraModels: 'infra-models',
  disasterDashboard: 'disaster-dashboard',
  materialHubs: 'material-hubs',
  pgbc: 'pgbc',
  retrofitCalculator: 'retrofit-calculator',
  applyRegion: 'apply-region',
  readiness: 'readiness',
  retrofit: 'retrofit',
  smartConstruction: 'smart-construction',
  learn: 'learn',
  settings: 'settings',
}

export function sectionKeyToPageSlug(section: SectionKey | null): string {
  if (section === null) return 'homepage'
  if (section === 'profile') return 'homepage'
  return SECTION_TO_SLUG[section] ?? 'unknown-section'
}

/**
 * Resolves a `section` label (camelCase {@link SectionKey}, kebab slug, or `homepage`) to the canonical `page_config` page slug.
 */
export function cmsQuerySectionToPageSlug(raw: string): string {
  const s = String(raw ?? '').trim()
  if (!s || s.toLowerCase() === 'homepage' || s.toLowerCase() === 'home') return 'homepage'
  if (s.toLowerCase() === 'profile') return 'homepage'
  const lower = s.toLowerCase()
  const byValue = (Object.entries(SECTION_TO_SLUG) as [Exclude<SectionKey, 'profile'>, string][]).find(
    ([, slug]) => slug === lower,
  )
  if (byValue) return byValue[1]
  if (Object.prototype.hasOwnProperty.call(SECTION_TO_SLUG, s)) {
    return SECTION_TO_SLUG[s as keyof typeof SECTION_TO_SLUG]
  }
  return lower.replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 120) || 'homepage'
}
