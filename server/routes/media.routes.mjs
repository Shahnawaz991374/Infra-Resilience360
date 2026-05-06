import { respondPublicDisasterMediaPresign } from '../controllers/cms.controller.mjs'
import { streamS3ObjectToResponse } from '../s3CmsHelpers.mjs'

const safeString = (v) => String(v ?? '').trim()

function decodeS3PathPathParam(rawPath) {
  const raw = safeString(rawPath)
  if (!raw) return ''
  const pathOnly = raw.split('?')[0].replace(/^\/+/, '')
  if (!pathOnly) return ''
  try {
    return decodeURIComponent(pathOnly)
  } catch {
    return pathOnly
  }
}

export function registerMediaRoutes(app) {
  /**
   * Same-origin media proxy for S3 objects.
   * Supports legacy and normalized keys under `/api/media/s3/<key...>`.
   */
  app.get('/api/media/s3/*', async (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=86400')
    const key = decodeS3PathPathParam(req.params?.[0])
    if (!key) {
      return res.status(400).json({ error: 'Missing S3 key.' })
    }
    const out = await streamS3ObjectToResponse(res, key, { cacheControl: 'public, max-age=86400' })
    if (out.ok) return
    if (out.status === 404) return res.status(404).json({ error: 'Not found.' })
    if (out.status === 503) return res.status(503).json({ error: 'S3 not configured.' })
    return res.status(500).json({ error: 'Media stream failed.' })
  })

  app.get('/api/media/:disaster', respondPublicDisasterMediaPresign)
}
