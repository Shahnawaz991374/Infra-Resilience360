import { mergeHomepagePublicPayload } from '../utils/homepageConfigMerge'
import { sameOriginApiBase } from './cmsApiOrigin'
import { resolveCmsFirst } from './cmsReadAdapter'
import type { HomepageConfigPayload } from '../types/homepageConfig'

export type { HomepageConfigCard, HomepageConfigPayload } from '../types/homepageConfig'

const LS_KEY = 'r360-homepage-config'

export async function fetchHomepageConfig(): Promise<HomepageConfigPayload> {
  const url = `${sameOriginApiBase()}/api/homepage-config`
  try {
    const res = await fetch(url, { cache: 'no-store' })
    if (res.ok) {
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
    }
  } catch {
    /* offline / API error */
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
  const fallback = mergeHomepagePublicPayload(null)
  const mapped = await resolveCmsFirst(
    'homepage',
    fallback,
    (doc) => (doc.defaults as Record<string, unknown> | undefined) ?? null,
    'homepage-config',
  )
  return mergeHomepagePublicPayload(mapped as Record<string, unknown>)
}
