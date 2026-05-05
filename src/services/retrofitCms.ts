import {
  mergeRetrofitCmsPublicPayload,
  validateRetrofitPayloadForCmsPriority,
} from '../utils/retrofitCmsMerge'
import { sameOriginApiBase } from './cmsApiOrigin'
import { fetchApi } from './apiBase'
import { getCmsMappedSection } from './cmsReadAdapter'
import type { RetrofitCmsPayload } from '../types/retrofitCms'

export type { RetrofitCmsPayload } from '../types/retrofitCms'

const LS_KEY = 'r360-retrofit-cms'

export async function fetchRetrofitCms(): Promise<RetrofitCmsPayload> {
  const url = `${sameOriginApiBase()}/api/cms/retrofit`
  try {
    const res = await fetchApi(url, { cache: 'no-store' })
    if (res.ok) {
      const data = (await res.json()) as Record<string, unknown>
      if (data && typeof data === 'object') {
        try {
          localStorage.setItem(LS_KEY, JSON.stringify(data))
        } catch {
          /* ignore */
        }
        return mergeRetrofitCmsPublicPayload(data, {
          cmsPriority: validateRetrofitPayloadForCmsPriority(data),
        })
      }
    }
  } catch {
    /* offline / API error */
  }
  try {
    const cached = localStorage.getItem(LS_KEY)
    if (cached) {
      const parsed = JSON.parse(cached) as Record<string, unknown>
      return mergeRetrofitCmsPublicPayload(parsed, {
        cmsPriority: validateRetrofitPayloadForCmsPriority(parsed),
      })
    }
  } catch {
    /* ignore */
  }
  // Strict mapping path: only raw mapping defaults can enable CMS-priority mode.
  const doc = await getCmsMappedSection('retrofit')
  const defaults =
    doc?.defaults && typeof doc.defaults === 'object' ? (doc.defaults as Record<string, unknown>) : null
  if (defaults && validateRetrofitPayloadForCmsPriority(defaults)) {
    return mergeRetrofitCmsPublicPayload(defaults, { cmsPriority: true })
  }
  return mergeRetrofitCmsPublicPayload(null, { cmsPriority: false })
}
