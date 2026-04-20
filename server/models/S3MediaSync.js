import mongoose from 'mongoose'

const s3MediaSyncSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, index: true },
    type: { type: String, required: true, index: true },
    image: { type: String, default: '' },
    video: { type: String, default: '' },
    pdf: { type: String, default: '' },
    audio: { type: String, default: '' },
    file: { type: String, default: '' },
  },
  { timestamps: true },
)

s3MediaSyncSchema.index({ name: 1, type: 1 }, { unique: true })

export const S3MediaSync = mongoose.models.S3MediaSync || mongoose.model('S3MediaSync', s3MediaSyncSchema)

