import express from 'express'
import { getCmsMappingDocuments, getUnifiedCmsSchemaDefinition } from './cmsMappingCatalog.mjs'
import { isMongoConnected } from './mongoConnection.mjs'
import { mergeAllSectionsWithLearnTrain, mergeLearnTrainDocumentWithMongo } from './learnTrainCmsMappingMerge.mjs'

export function registerCmsMappingRoutes(app) {
  const router = express.Router()

  /** Phase 2 read-only schema contract (no rendering integration in this phase). */
  router.get('/cms-mapping/schema', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.json(getUnifiedCmsSchemaDefinition())
  })

  /** Phase 2 read-only mapping payloads seeded from static sources. */
  router.get('/cms-mapping/defaults', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    let sections = getCmsMappingDocuments()
    if (isMongoConnected()) {
      try {
        sections = await mergeAllSectionsWithLearnTrain(sections)
      } catch (err) {
        console.error('[cms-mapping] defaults merge failed:', err)
      }
    }
    res.json({
      version: 'phase2-v1',
      generatedAt: new Date().toISOString(),
      sections,
    })
  })

  /** Phase 2: section-scoped mapping fetch for tooling/admin preview. */
  router.get('/cms-mapping/defaults/:section', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    const section = String(req.params?.section || '').trim()
    const sections = getCmsMappingDocuments()
    if (!section || !Object.prototype.hasOwnProperty.call(sections, section)) {
      return res.status(404).json({ error: `Unknown mapped section: ${section}` })
    }
    let document = sections[section]
    if (section === 'learnTrain' && isMongoConnected()) {
      try {
        document = await mergeLearnTrainDocumentWithMongo(document)
      } catch (err) {
        console.error('[cms-mapping] section merge failed:', err)
      }
    }
    return res.json({
      version: 'phase2-v1',
      generatedAt: new Date().toISOString(),
      section,
      document,
    })
  })

  app.use('/api', router)
}

