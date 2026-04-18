import { buildApiTargets } from './apiBase'
import { mergeHomepagePublicPayload } from '../utils/homepageConfigMerge'
import type { HomepageConfigPayload } from '../types/homepageConfig'

export type { HomepageConfigCard, HomepageConfigPayload } from '../types/homepageConfig'

const LS_KEY = 'r360-homepage-config'

export async function fetchHomepageConfig(): Promise<HomepageConfigPayload> {
  for (const url of buildApiTargets('/api/homepage-config')) {
    try {
      const res = await fetch(url, { cache: 'no-store' })
      if (!res.ok) continue
      const data = (await res.json()) as Record<string, unknown>
      if (data && typeof data === 'object') {
        const merged = mergeHomepagePublicPayload(data)
        try {
          localStorage.setItem(LS_KEY, JSON.stringify(merged))
        } catch {
          /* ignore quota / private mode */
        }
        return merged
      }
    } catch {
      /* try next candidate */
    }
  }
  try {
    const cached = localStorage.getItem(LS_KEY)
    if (cached) {
      const parsed = JSON.parse(cached) as Record<string, unknown>
      return mergeHomepagePublicPayload(parsed)
    }
  } catch {
    /* ignore */
  }
  return mergeHomepagePublicPayload(null)
}
