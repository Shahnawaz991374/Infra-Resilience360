import mongoose from 'mongoose'

/**
 * Generic per-page CMS payload (non-homepage sections or future inline edits).
 * Homepage remains `homepage_config` + /api/admin/homepage-config.
 */
const pageConfigSchema = new mongoose.Schema(
  {
    page: { type: String, required: true, unique: true, index: true, trim: true },
    /** Normalized element list: { id, type, styles, text, media, ... } */
    elements: { type: [mongoose.Schema.Types.Mixed], default: [] },
  },
  { timestamps: true, collection: 'page_config' },
)

export const PageConfig = mongoose.models.PageConfig || mongoose.model('PageConfig', pageConfigSchema)
