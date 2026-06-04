import { DISASTER_DASHBOARD_DISASTERS } from './disasterDashboardCatalog'

export const RESILIENCE360_BASE = 'https://pak-population-data.s3.amazonaws.com/resilience360/'
export const DISASTER_DASHBOARD_BASE = `${RESILIENCE360_BASE}disaster-dashboard/`

export function s3DisasterDashboardUrl(relativePath: string): string {
  const segments = String(relativePath || '')
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
  return `${DISASTER_DASHBOARD_BASE}${segments.join('/')}`
}

export type DisasterDashboardHazard = {
  id: string
  title: string
  summary: string
  imageUrl: string
}

/** Legacy hazard list shape — derived from static catalog (no CMS). */
export const DISASTER_DASHBOARD_HAZARDS: DisasterDashboardHazard[] = DISASTER_DASHBOARD_DISASTERS.map(
  (d) => ({
    id: d.id,
    title: d.name,
    summary: d.description,
    imageUrl: d.imageUrl,
  }),
)

export const DISASTER_DASHBOARD_BRAND = {
  backgroundImageUrl: s3DisasterDashboardUrl('assets/images/disaster_dashboard_bg.png'),
}

export type { Disaster, Guidance, TimelineEvent } from './disasterDashboardCatalog'
export { DISASTER_DASHBOARD_DISASTERS } from './disasterDashboardCatalog'
