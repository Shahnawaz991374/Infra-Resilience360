import express from 'express'
import { getCmsMappingDocuments, getUnifiedCmsSchemaDefinition } from './cmsMappingCatalog.mjs'

export function registerCmsMappingRoutes(app) {
  const router = express.Router()

  /** Phase 2 read-only schema contract (no rendering integration in this phase). */
  router.get('/cms-mapping/schema', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.json(getUnifiedCmsSchemaDefinition())
  })

  /** Phase 2 read-only mapping payloads seeded from static sources. */
  router.get('/cms-mapping/defaults', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.json({
      version: 'phase2-v1',
      generatedAt: new Date().toISOString(),
      sections: getCmsMappingDocuments(),
    })
  })

  /** Phase 2: section-scoped mapping fetch for tooling/admin preview. */
  router.get('/cms-mapping/defaults/:section', (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    const section = String(req.params?.section || '').trim()
    const sections = getCmsMappingDocuments()
    if (!section || !Object.prototype.hasOwnProperty.call(sections, section)) {
      return res.status(404).json({ error: `Unknown mapped section: ${section}` })
    }
    return res.json({
      version: 'phase2-v1',
      generatedAt: new Date().toISOString(),
      section,
      document: sections[section],
    })
  })

  app.use('/api', router)
}

