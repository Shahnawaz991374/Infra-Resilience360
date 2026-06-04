import mongoose from 'mongoose'

/**
 * Every S3 object used by the universal CMS is registered here (Mongo = index of storage).
 * UI reads URLs from page_config elements + this library via GET /api/page-config & GET /static/media.
 */
const cmsMediaLibrarySchema = new mongoose.Schema(
  {
    /** Logical CMS page (e.g. learn, homepage) — matches first folder under `resilience360-static/`. */
    page: { type: String, required: true, index: true, trim: true },
    /** Sub-area under the page (e.g. card id, `general`) — matches path after `resilience360-static/{page}/`. */
    section: { type: String, required: true, index: true, trim: true },
    url: { type: String, required: true },
    s3Key: { type: String, required: true, unique: true, trim: true },
    contentType: { type: String, default: '', trim: true },
    /** e.g. Learn card id slug (`flood-barriers`) for learn-and-train/{folder}/… */
    folder: { type: String, default: '', trim: true, index: true },
    /** Learn & Train: stable card id (same as folder for video rows); required for CMS-priority { matchedId, url }. */
    matchedId: { type: String, default: '', trim: true, index: true },
    /** Original filename for UI catalog matching */
    fileName: { type: String, default: '', trim: true },
    /** Display title (admin / sync); API may derive from filename when empty. */
    title: { type: String, default: '', trim: true },
    /** Asset class; must stay aligned with frontend `src/types/media.ts` `MediaType` plus `background`. */
    type: {
      type: String,
      enum: ['image', 'video', 'pdf', 'audio', 'other', 'background'],
      default: 'other',
    },
    /** Sub-kind when `type` is `background`; aligned with `MediaType` in `src/types/media.ts`. */
    mediaType: {
      type: String,
      enum: ['image', 'video', 'pdf', 'audio', 'other'],
      default: undefined,
    },
    isActive: { type: Boolean, default: true, index: true },
    source: { type: String, enum: ['upload', 'sync', 'auto-sync'], default: 'upload' },
  },
  { timestamps: true, collection: 'cms_media_library' },
)

export const CmsMediaLibrary =
  mongoose.models.CmsMediaLibrary || mongoose.model('CmsMediaLibrary', cmsMediaLibrarySchema)

