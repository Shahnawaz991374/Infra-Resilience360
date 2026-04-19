import type { SectionKey } from '../types/sectionKeys'

/** Maps App section keys to stable CMS page slugs (GET /api/page-config?page=…). */
const SECTION_TO_SLUG: Record<SectionKey, string> = {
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
  return SECTION_TO_SLUG[section] ?? 'unknown-section'
}
