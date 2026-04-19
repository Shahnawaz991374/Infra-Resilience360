import { buildApiTargets } from './apiBase'
import { mergeRetrofitCmsPublicPayload } from '../utils/retrofitCmsMerge'
import type { RetrofitCmsPayload } from '../types/retrofitCms'

export type { RetrofitCmsPayload } from '../types/retrofitCms'

const LS_KEY = 'r360-retrofit-cms'

export async function fetchRetrofitCms(): Promise<RetrofitCmsPayload> {
  for (const url of buildApiTargets('/api/cms/retrofit')) {
    try {
      const res = await fetch(url, { cache: 'no-store' })
      if (!res.ok) continue
      const data = (await res.json()) as Record<string, unknown>
      if (data && typeof data === 'object') {
        try {
          localStorage.setItem(LS_KEY, JSON.stringify(data))
        } catch {
          /* ignore */
        }
        return mergeRetrofitCmsPublicPayload(data)
      }
    } catch {
      /* try next */
    }
  }
  try {
    const cached = localStorage.getItem(LS_KEY)
    if (cached) {
      const parsed = JSON.parse(cached) as Record<string, unknown>
      return mergeRetrofitCmsPublicPayload(parsed)
    }
  } catch {
    /* ignore */
  }
  return mergeRetrofitCmsPublicPayload(null)
}
