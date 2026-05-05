import { streamS3ObjectToResponse } from '../s3CmsHelpers.mjs'

/**
 * Instant probes before CORS / JSON / admin middleware so load balancers always get a response.
 */
export function registerInstantProbeRoutes(app) {
  app.get('/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.status(200).json({ status: 'ok' })
  })

  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.status(200).json({ status: 'ok', uptime: process.uptime() })
  })

  /** GeoTIFF used by live-earthquake / population raster when public S3 GET returns 403. */
  app.get('/api/geo/pak-cog.tif', async (_req, res) => {
    const keys = ['pak_cog.tif', 'pak-cog.tif']
    for (const k of keys) {
      const r = await streamS3ObjectToResponse(res, k)
      if (r.ok) return
      if (r.status !== 404) {
        if (!res.headersSent) res.status(r.status).json({ ok: false, error: 'Geo raster unavailable.' })
        return
      }
    }
    if (!res.headersSent) res.status(404).json({ ok: false, error: 'Geo raster not found in bucket.' })
  })

  /** Plain-text liveness (does not replace `/`, which remains the SPA via static + fallback). */
  app.get('/server-alive', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.status(200).type('text/plain').send('Server is alive')
  })
}
