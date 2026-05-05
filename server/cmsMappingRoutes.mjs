import express from 'express'
import { getCmsMappingDocuments, getUnifiedCmsSchemaDefinition } from './cmsMappingCatalog.mjs'
import { isMongoConnected } from './mongoConnection.mjs'
import { mergeAllSectionsWithLearnTrain, mergeLearnTrainDocumentWithMongo } from './learnTrainCmsMappingMerge.mjs'
import { ensureAndLoadPhase2MappingSections } from './cmsPhase2MappingStore.mjs'
import { CmsPhase2Mapping } from './models/CmsPhase2Mapping.js'

export function registerCmsMappingRoutes(app, opts = {}) {
  const { requireAdminSession } = opts
  const router = express.Router()

  /** Phase 2 read-only schema contract (no rendering integration in this phase). */
  router.get('/cms-mapping/schema', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.json(getUnifiedCmsSchemaDefinition())
  })

  /** Phase 2 mapping payloads: Mongo `cms_phase2_mappings` (SSoT) merged over catalog seed; learn rows merged from `cms_media_library` (S3 URLs). */
  router.get('/cms-mapping/defaults', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    let sections = getCmsMappingDocuments()
    if (isMongoConnected()) {
      try {
        sections = await ensureAndLoadPhase2MappingSections(sections)
      } catch (err) {
        console.error('[cms-mapping] Mongo phase2 merge failed:', err)
      }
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
    let sections = getCmsMappingDocuments()
    if (isMongoConnected()) {
      try {
        sections = await ensureAndLoadPhase2MappingSections(sections)
      } catch (err) {
        console.error('[cms-mapping] section list Mongo merge failed:', err)
      }
    }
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

  /** Upsert a full phase-2 section document (Mongo SSoT for mapping; binary assets stay in S3 + `cms_media_library`). */
  if (typeof requireAdminSession === 'function') {
    router.put('/admin/cms-mapping/sections/:section', async (req, res) => {
      requireAdminSession(req, res)
      const catalog = getCmsMappingDocuments()
      const section = String(req.params?.section || '').trim()
      if (!section || !Object.prototype.hasOwnProperty.call(catalog, section)) {
        return res.status(404).json({ error: `Unknown mapped section: ${section}` })
      }
      const doc = req.body?.document
      if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
        return res.status(400).json({ error: 'JSON body.document (object) required' })
      }
      if (!isMongoConnected()) {
        return res.status(503).json({ error: 'MongoDB unavailable' })
      }
      try {
        await CmsPhase2Mapping.findOneAndUpdate(
          { section },
          { $set: { section, document: doc } },
          { upsert: true, new: true },
        )
        return res.json({ ok: true, section })
      } catch (e) {
        console.error('[cms-mapping] admin upsert failed:', e)
        return res.status(500).json({ error: 'Failed to save mapping document' })
      }
    })
  }

  app.use('/api', router)
}
