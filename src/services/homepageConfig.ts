import { buildApiTargets } from './apiBase'

export type HomepageConfigCard = {
  title: string
  color: string
  icon: string
  route: string
  enabled: boolean
}

export type HomepageConfigPayload = {
  type: string
  backgroundImage: string
  backgroundVideo: string
  isVideoEnabled: boolean
  colors: { primary: string; secondary: string; text: string }
  text: { title: string; subtitle: string }
  cards: HomepageConfigCard[]
  updatedAt: string
}

export async function fetchHomepageConfig(): Promise<HomepageConfigPayload | null> {
  for (const url of buildApiTargets('/api/homepage-config')) {
    try {
      const res = await fetch(url, { cache: 'no-store' })
      if (!res.ok) continue
      const data = (await res.json()) as HomepageConfigPayload
      if (data && typeof data === 'object') {
        return data as HomepageConfigPayload
      }
    } catch {
      /* try next candidate */
    }
  }
  return null
}
