import mongoose from 'mongoose'

/**
 * Phase-2 CMS mapping documents (infra, learnTrain, portals, risk, etc.).
 * Mongo is the source of truth after seed; media URLs continue to resolve via `cms_media_library` + S3.
 */
const cmsPhase2MappingSchema = new mongoose.Schema(
  {
    section: { type: String, required: true, unique: true, index: true, trim: true },
    /** Same shape as `getCmsMappingDocuments()[section]` from `cmsMappingCatalog.mjs`. */
    document: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { timestamps: true, collection: 'cms_phase2_mappings' },
)

export const CmsPhase2Mapping =
  mongoose.models.CmsPhase2Mapping || mongoose.model('CmsPhase2Mapping', cmsPhase2MappingSchema)
