import mongoose from 'mongoose'

/**
 * Optional per-disaster video metadata (S3 key only; no file bytes in Mongo).
 * When absent, GET /api/media/:disaster falls back to `DisasterDashboardPage` CMS content.
 */
const disasterVideoMetadataSchema = new mongoose.Schema(
  {
    disaster: { type: String, required: true, trim: true, lowercase: true, index: true },
    title: { type: String, default: '' },
    s3Key: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
  },
  { timestamps: true },
)

disasterVideoMetadataSchema.index({ disaster: 1 }, { unique: true })

export const DisasterVideoMetadata =
  mongoose.models.DisasterVideoMetadata ||
  mongoose.model('DisasterVideoMetadata', disasterVideoMetadataSchema)
