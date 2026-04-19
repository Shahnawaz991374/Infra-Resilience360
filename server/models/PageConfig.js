import mongoose from 'mongoose'

/**
 * Generic per-page CMS: `elements` is a map id → payload (Mixed for forward compatibility).
 */
const pageConfigSchema = new mongoose.Schema(
  {
    page: { type: String, required: true, unique: true, index: true, trim: true },
    elements: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true, collection: 'page_config' },
)

export const PageConfig = mongoose.models.PageConfig || mongoose.model('PageConfig', pageConfigSchema)
