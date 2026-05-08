import { isS3CmsConfigured, streamS3ObjectToResponse } from '../s3CmsHelpers.mjs'
import { getMongoConnectionState } from '../mongoConnection.mjs'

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

  /** Optional detailed snapshot for ops / dashboards (`?detailed=1`). Never returns secrets. */
  app.get('/api/health/ready', (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    const mongoConfigured = Boolean(String(process.env.MONGODB_URI ?? '').trim())
    const mongo = getMongoConnectionState()
    const mongoOk = mongoConfigured ? mongo.connected : true
    const requireS3 = ['1', 'true', 'yes'].includes(
      String(process.env.HEALTH_READY_REQUIRE_S3 ?? '').trim().toLowerCase(),
    )
    const s3Configured = isS3CmsConfigured()
    const s3Ok = !requireS3 || s3Configured
    const ok = mongoOk && s3Ok

    /** @type Record<string, unknown> */
    const body = {
      ok,
      uptime: process.uptime(),
      node: process.version,
      env: process.env.NODE_ENV || null,
      mongoConfigured,
      mongo,
      mongoOk,
      s3Configured,
      s3Ok,
    }

    const detailed =
      typeof req.query?.detailed === 'string'
        ? ['1', 'true', 'yes'].includes(req.query.detailed.trim().toLowerCase())
        : false
    if (detailed) {
      Object.assign(body, {
        corsOriginsCsv: Boolean(String(process.env.CORS_ORIGINS ?? '').trim()),
        publicApiConfigured: Boolean(
          String(process.env.PUBLIC_API_BASE_URL ?? process.env.API_BASE_URL ?? '').trim(),
        ),
        port: Number.parseInt(String(process.env.PORT ?? ''), 10) || 10000,
      })
    }

    res.status(ok ? 200 : 503).json(body)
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
