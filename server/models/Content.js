import mongoose from 'mongoose'

const contentSchema = new mongoose.Schema(
  {
    section: { type: String, required: true, index: true },
    type: { type: String, required: true },
    title: { type: String, default: '' },
    /** Original upload filename (Learn catalog matching) */
    fileName: { type: String, default: '' },
    url: { type: String, required: true },
    folder: { type: String, default: 'general' },
    /** Full S3 object key (for DeleteObject). */
    s3Key: { type: String, required: true },
    /** Canonical key from normalizeS3ObjectKey(s3Key); used for sync matching and deduplication. */
    s3KeyNormalized: { type: String, default: '', index: true },
    /** Optional id for CMS mapping (e.g. learn card id `flood-barriers`, infra `layout`). */
    externalKey: { type: String, default: '' },
  },
  { timestamps: true },
)

export const Content = mongoose.models.Content || mongoose.model('Content', contentSchema)
