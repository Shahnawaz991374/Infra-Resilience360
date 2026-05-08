import mongoose from 'mongoose'

/**
 * NET360 preparation accounts — isolated collection (does not overlap MCQ / quiz schemas).
 */
const platformUserSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    displayName: { type: String, default: '', trim: true },
  },
  { timestamps: true },
)

export const PlatformUser =
  mongoose.models.PlatformUser ||
  mongoose.model('PlatformUser', platformUserSchema, 'net360_platform_users')
