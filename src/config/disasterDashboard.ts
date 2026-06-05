export const RESILIENCE360_BASE = 'https://pak-population-data.s3.amazonaws.com/resilience360/'
export const DISASTER_DASHBOARD_BASE = `${RESILIENCE360_BASE}disaster-dashboard/`

export function s3DisasterDashboardUrl(relativePath: string): string {
  const segments = String(relativePath || '')
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
  return `${DISASTER_DASHBOARD_BASE}${segments.join('/')}`
}

export const DISASTER_DASHBOARD_BRAND = {
  backgroundImageUrl: s3DisasterDashboardUrl('assets/images/disaster_dashboard_bg.png'),
}

export type {
  Disaster,
  DisasterDashboardHazard,
  Guidance,
  TimelineEvent,
} from './disasterDashboardCatalog'

export { DISASTER_DASHBOARD_DISASTERS, DISASTER_DASHBOARD_HAZARDS } from './disasterDashboardCatalog'
