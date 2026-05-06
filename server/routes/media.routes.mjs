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

function mediaKeyCandidates(rawKey) {
  const out = []
  const add = (k) => {
    const key = safeString(k).replace(/^\/+/, '')
    if (!key || out.includes(key)) return
    out.push(key)
  }
  const key = safeString(rawKey).replace(/^\/+/, '')
  add(key)

  // Legacy typo in some stored paths
  if (/\/auio\.m4a(?:[?#]|$)/i.test(key)) add(key.replace(/\/auio\.m4a(?=([?#].*)?$)/i, '/audio.m4a'))
  if (/\/audio\.m4a(?:[?#]|$)/i.test(key)) add(key.replace(/\/audio\.m4a(?=([?#].*)?$)/i, '/auio.m4a'))

  if (key.startsWith('resilience360/disaster-dashboard/')) {
    add(key.replace(/^resilience360\/disaster-dashboard\//, 'universal-cms/disaster-dashboard/'))
  }
  if (key.startsWith('universal-cms/disaster-dashboard/')) {
    add(key.replace(/^universal-cms\/disaster-dashboard\//, 'resilience360/disaster-dashboard/'))
  }

  // Hazard alias fallbacks
  if (key.includes('/storm-cyclone/')) add(key.replace('/storm-cyclone/', '/cyclone/'))
  if (key.includes('/cyclone/')) add(key.replace('/cyclone/', '/storm-cyclone/'))
  if (key.includes('/load-shedding/')) add(key.replace('/load-shedding/', '/loadshedding/'))
  if (key.includes('/loadshedding/')) add(key.replace('/loadshedding/', '/load-shedding/'))

  return out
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
    const candidates = mediaKeyCandidates(key)
    let last = { ok: false, status: 404, code: 'not_found' }
    for (const candidate of candidates) {
      // eslint-disable-next-line no-await-in-loop
      const out = await streamS3ObjectToResponse(res, candidate, { cacheControl: 'public, max-age=86400' })
      if (out.ok) return
      last = out
      if (out.status !== 404) break
    }
    if (last.status === 404) return res.status(404).json({ error: 'Not found.' })
    if (last.status === 503) return res.status(503).json({ error: 'S3 not configured.' })
    return res.status(500).json({ error: 'Media stream failed.' })
  })

  app.get('/api/media/:disaster', respondPublicDisasterMediaPresign)
}
