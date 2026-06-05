import { s3DisasterDashboardUrl } from './disasterDashboard'

/** Disaster catalog id → S3 folder under `disaster-dashboard/`. */
export const DISASTER_DASHBOARD_MEDIA_FOLDER_BY_ID: Record<string, string> = {
  flood: 'flood',
  earthquake: 'earthquake',
  'urban-fire': 'urban-fire',
  'crop-fire': 'crop-fire',
  heatwave: 'heatwave',
  'load-shedding': 'load-shedding',
  'storm-cyclone': 'storm-cyclone',
  landslide: 'landslide',
  'cold-wave': 'cold-wave',
  smog: 'smog',
}

export type DisasterDashboardGuidanceMedia = {
  imageUrl: string
  videoUrl: string
  audioUrl: string
}

export function disasterDashboardGuidanceMedia(disasterId: string): DisasterDashboardGuidanceMedia {
  const folder = DISASTER_DASHBOARD_MEDIA_FOLDER_BY_ID[disasterId] ?? disasterId
  return {
    imageUrl: s3DisasterDashboardUrl(`${folder}/image.png`),
    videoUrl: s3DisasterDashboardUrl(`${folder}/video.mp4`),
    audioUrl: s3DisasterDashboardUrl(`${folder}/audio.m4a`),
  }
}
