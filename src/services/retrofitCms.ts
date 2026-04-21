import { mergeRetrofitCmsPublicPayload } from '../utils/retrofitCmsMerge'
import { sameOriginApiBase } from './cmsApiOrigin'
import { resolveCmsFirst } from './cmsReadAdapter'
import type { RetrofitCmsPayload } from '../types/retrofitCms'

export type { RetrofitCmsPayload } from '../types/retrofitCms'

const LS_KEY = 'r360-retrofit-cms'

export async function fetchRetrofitCms(): Promise<RetrofitCmsPayload> {
  const url = `${sameOriginApiBase()}/api/cms/retrofit`
  try {
    const res = await fetch(url, { cache: 'no-store' })
    if (res.ok) {
      const data = (await res.json()) as Record<string, unknown>
      if (data && typeof data === 'object') {
        try {
          localStorage.setItem(LS_KEY, JSON.stringify(data))
        } catch {
          /* ignore */
        }
        return mergeRetrofitCmsPublicPayload(data)
      }
    }
  } catch {
    /* offline / API error */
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
  const fallback = mergeRetrofitCmsPublicPayload(null)
  const mapped = await resolveCmsFirst(
    'retrofit',
    fallback,
    (doc) => (doc.defaults as Record<string, unknown> | undefined) ?? null,
    'retrofit-cms',
  )
  return mergeRetrofitCmsPublicPayload(mapped as Record<string, unknown>)
}
