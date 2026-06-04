export const RESILIENCE360_BASE = 'https://pak-population-data.s3.amazonaws.com/resilience360/'
export const DISASTER_DASHBOARD_BASE = `${RESILIENCE360_BASE}disaster-dashboard/`

export type DisasterDashboardHazard = {
  id: string
  title: string
  summary: string
  imageUrl: string
}

function buildDisasterAssetUrl(relativePath: string): string {
  const segments = String(relativePath || '')
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
  return `${DISASTER_DASHBOARD_BASE}${segments.join('/')}`
}

function hazard(id: string, title: string, summary: string, folder: string): DisasterDashboardHazard {
  return {
    id,
    title,
    summary,
    imageUrl: buildDisasterAssetUrl(`for disaster dashboard/${folder}/image.png`),
  }
}

export const DISASTER_DASHBOARD_HAZARDS: DisasterDashboardHazard[] = [
  hazard('flood', 'Flood', 'Monitoring flood alerts, access constraints, and rapid response actions.', 'Flood'),
  hazard('earthquake', 'Earthquake', 'Tracking seismic events and immediate structural safety priorities.', 'Earthquake'),
  hazard('storm-cyclone', 'Storm Cyclone', 'Preparedness and response for wind and cyclone impacts.', 'Storm Cyclone'),
  hazard('urban-fire', 'Urban Fire', 'Operational guidance for dense-settlement fire emergencies.', 'Urban fire'),
  hazard('smog', 'Smog', 'Air quality escalation tracking and public health messaging.', 'Smog'),
  hazard('heatwave', 'Heatwave', 'Heat-risk readiness with vulnerable population safeguards.', 'Heatwave'),
  hazard('cold-wave', 'Cold Wave', 'Cold-weather emergency support and shelter advisories.', 'Cold wave'),
  hazard('landslide', 'Landslide', 'Slope failure monitoring and route-risk awareness.', 'Landslide'),
  hazard('loadshedding', 'Loadshedding', 'Continuity planning under power disruption scenarios.', 'Loadshedding'),
  hazard('crop-fire', 'Crop Fire', 'Rural fire spread monitoring and community response patterns.', 'Crop Fire'),
]

export const DISASTER_DASHBOARD_BRAND = {
  backgroundImageUrl: buildDisasterAssetUrl('assets/images/disaster_dashboard_bg.png'),
}
