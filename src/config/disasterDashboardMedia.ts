import { s3DisasterDashboardUrl } from './disasterDashboard'

/**
 * Verified S3 keys under `resilience360/disaster-dashboard/{folder}/`.
 * Paths are case-sensitive (e.g. `Flood` not `flood`).
 */
type DisasterMediaSpec = {
  folder: string
  image?: string
  video?: string
  audio?: string
  imageFallbackFolders?: string[]
  videoFallbackFolders?: string[]
  audioFallbackFolders?: string[]
}

export const DISASTER_DASHBOARD_MEDIA_SPECS: Record<string, DisasterMediaSpec> = {
  flood: {
    folder: 'Flood',
    image: 'image.png',
    video: 'video.mp4',
    audio: 'audio.m4a',
    audioFallbackFolders: ['flood'],
  },
  earthquake: {
    folder: 'Earthquake',
    image: 'image.png',
    video: 'video.mp4',
    audio: 'audio.m4a',
    audioFallbackFolders: ['earthquake'],
  },
  'urban-fire': {
    folder: 'urban-fire',
    video: 'video.mp4',
    audio: 'audio.m4a',
    imageFallbackFolders: ['Flood'],
  },
  'crop-fire': {
    folder: 'crop-fire',
    image: 'image.png',
    video: 'video.mp4',
    audio: 'audio.m4a',
  },
  heatwave: {
    folder: 'Heatwave',
    image: 'image.png',
    video: 'video.mp4',
    audio: 'audio.m4a',
    audioFallbackFolders: ['heatwave'],
  },
  'load-shedding': {
    folder: 'Loadshedding',
    image: 'image.png',
    video: 'video.mp4',
    audio: 'audio.m4a',
    audioFallbackFolders: ['load-shedding'],
  },
  'storm-cyclone': {
    folder: 'storm-cyclone',
    video: 'video.mp4',
    audio: 'audio.m4a',
    imageFallbackFolders: ['Landslide', 'Flood'],
  },
  landslide: {
    folder: 'Landslide',
    image: 'image.png',
    video: 'video.mp4',
    audio: 'audio.m4a',
    audioFallbackFolders: ['landslide'],
  },
  'cold-wave': {
    folder: 'cold-wave',
    image: 'image.png',
    video: 'video.mp4',
    audio: 'audio.m4a',
  },
  smog: {
    folder: 'Smog',
    image: 'image.png',
    video: 'video.mp4',
    audio: 'audio.m4a',
    audioFallbackFolders: ['smog'],
  },
}

export type DisasterDashboardGuidanceMedia = {
  imageUrl: string
  imageCandidates: string[]
  videoUrl: string
  videoCandidates: string[]
  audioUrl: string
  audioCandidates: string[]
}

function fileUrl(folder: string, file: string): string {
  return s3DisasterDashboardUrl(`${folder}/${file}`)
}

function uniqueUrls(urls: string[]): string[] {
  return [...new Set(urls.filter(Boolean))]
}

function buildFileCandidates(
  spec: DisasterMediaSpec,
  kind: 'image' | 'video' | 'audio',
  fileName: string,
  fallbackKey: 'imageFallbackFolders' | 'videoFallbackFolders' | 'audioFallbackFolders',
): string[] {
  if (!spec[kind]) return uniqueUrls((spec[fallbackKey] ?? []).map((folder) => fileUrl(folder, fileName)))

  const urls = [fileUrl(spec.folder, fileName)]
  for (const folder of spec[fallbackKey] ?? []) {
    urls.push(fileUrl(folder, fileName))
  }
  return uniqueUrls(urls)
}

export function disasterDashboardGuidanceMedia(disasterId: string): DisasterDashboardGuidanceMedia {
  const spec = DISASTER_DASHBOARD_MEDIA_SPECS[disasterId]
  if (!spec) {
    return {
      imageUrl: '',
      imageCandidates: [],
      videoUrl: '',
      videoCandidates: [],
      audioUrl: '',
      audioCandidates: [],
    }
  }

  const imageCandidates = buildFileCandidates(spec, 'image', 'image.png', 'imageFallbackFolders')
  const videoCandidates = buildFileCandidates(spec, 'video', 'video.mp4', 'videoFallbackFolders')
  const audioCandidates = buildFileCandidates(spec, 'audio', 'audio.m4a', 'audioFallbackFolders')

  return {
    imageUrl: imageCandidates[0] ?? '',
    imageCandidates,
    videoUrl: videoCandidates[0] ?? '',
    videoCandidates,
    audioUrl: audioCandidates[0] ?? '',
    audioCandidates,
  }
}

export function disasterDashboardCardImageUrl(disasterId: string): string {
  return disasterDashboardGuidanceMedia(disasterId).imageUrl
}

export function preloadDisasterMedia(disasterId: string): void {
  const { imageUrl, videoUrl } = disasterDashboardGuidanceMedia(disasterId)
  if (imageUrl) {
    const img = new Image()
    img.src = imageUrl
  }
  if (videoUrl && typeof document !== 'undefined') {
    const link = document.createElement('link')
    link.rel = 'prefetch'
    link.href = videoUrl
    document.head.appendChild(link)
  }
}
