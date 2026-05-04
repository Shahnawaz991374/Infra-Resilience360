import API_BASE from '../config/api'
import { buildApiUrl } from '../services/apiBase'
import { isLearnTrainCatalogVideoUrl, stripMediaUrlQueryAndHash } from './learnTrainVideoUrl'

/**
 * Absolute Learn `<video src>` for static hosts. Only accepts Mongo/CMS URLs whose path is `/api/media/s3/...`.
 * Strips all query strings and hashes.
 */
export function ensureAbsoluteLearnVideoUrl(url: string | undefined): string {
  const cleaned = stripMediaUrlQueryAndHash(url)
  if (!cleaned || !isLearnTrainCatalogVideoUrl(cleaned)) return ''

  if (/^https?:\/\//i.test(cleaned)) {
    try {
      const built = new URL(cleaned)
      return `${built.origin}${built.pathname}`
    } catch {
      return ''
    }
  }

  if (!cleaned.startsWith('/api/media/s3/')) return ''

  try {
    return buildApiUrl(cleaned)
  } catch {
    return `${API_BASE}${cleaned.startsWith('/') ? cleaned : `/${cleaned}`}`
  }
}
