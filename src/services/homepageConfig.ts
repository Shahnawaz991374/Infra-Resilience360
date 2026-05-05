import { mergeHomepagePublicPayload, validateHomepagePayloadForCmsPriority } from '../utils/homepageConfigMerge'
import { buildApiTargets, fetchApi } from './apiBase'
import { getCmsMappedSection } from './cmsReadAdapter'
import type { HomepageConfigPayload } from '../types/homepageConfig'

export type { HomepageConfigCard, HomepageConfigPayload } from '../types/homepageConfig'

const LS_KEY = 'r360-homepage-config'

export async function fetchHomepageConfig(): Promise<HomepageConfigPayload> {
  for (const url of buildApiTargets('/api/homepage-config')) {
    try {
      const res = await fetchApi(url, { cache: 'no-store' })
      if (res.ok) {
        const data = (await res.json()) as Record<string, unknown>
        if (data && typeof data === 'object') {
          const merged = mergeHomepagePublicPayload(data, {
            cmsPriority: validateHomepagePayloadForCmsPriority(data),
          })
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
  }
  try {
    const cached = localStorage.getItem(LS_KEY)
    if (cached) {
      const parsed = JSON.parse(cached) as Record<string, unknown>
      return mergeHomepagePublicPayload(parsed, {
        cmsPriority: validateHomepagePayloadForCmsPriority(parsed),
      })
    }
  } catch {
    /* ignore */
  }
  // Offline: only use CMS-priority card path when mapping defaults exist and pass validation (golden rule).
  const doc = await getCmsMappedSection('homepage')
  const defaults =
    doc?.defaults && typeof doc.defaults === 'object' ? (doc.defaults as Record<string, unknown>) : null
  if (defaults && validateHomepagePayloadForCmsPriority(defaults)) {
    return mergeHomepagePublicPayload(defaults, { cmsPriority: true })
  }
  return mergeHomepagePublicPayload(null, { cmsPriority: false })
}
