/**
 * One-shot S3 -> Mongo sync for Learn & Train videos.
 *
 * Uses existing server sync pipeline:
 * - runStrictS3MongoAutoSync (resilience360/* + resilience360-static/*)
 * - autoSyncLearnVideos (legacy learn-and-train/* + learn/*)
 * - fixMissingUrls (derive canonical /static/media/s3/* from s3Key)
 *
 * Usage:
 *   node scripts/sync-s3.js
 *
 * Required env:
 *   MONGODB_URI
 *   AWS_REGION
 *   AWS_ACCESS_KEY_ID
 *   AWS_SECRET_ACCESS_KEY
 *   S3_MEDIA_BUCKET
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import mongoose from 'mongoose'
import { runCmsMediaLibraryAutoSync } from '../server/s3AutoSync.mjs'
import { CmsMediaLibrary } from '../server/models/CmsMediaLibrary.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
dotenv.config({ path: path.join(__dirname, '..', '.env') })

async function main() {
  const mongo = String(process.env.MONGODB_URI || '').trim()
  if (!mongo) {
    throw new Error('MONGODB_URI is required')
  }

  await mongoose.connect(mongo)
  console.log('[sync-s3] Mongo connected')

  const syncOut = await runCmsMediaLibraryAutoSync()
  console.log('[sync-s3] Sync result:', JSON.stringify(syncOut, null, 2))

  const videos = await CmsMediaLibrary.find({
    $or: [{ page: 'learn' }, { page: { $exists: false }, section: { $in: ['learn', 'learn-and-train'] } }],
    type: 'video',
    isActive: { $ne: false },
    url: { $exists: true, $ne: '' },
  })
    .sort({ updatedAt: -1 })
    .limit(5)
    .lean()
    .exec()

  console.log('Videos fetched:', videos.length)
  console.log(
    '[sync-s3] API sample payload:',
    JSON.stringify(
      {
        success: true,
        data: videos.map((v) => ({
          title: String(v.title || v.fileName || v.matchedId || '').trim(),
          videoUrl: String(v.url || '').trim(),
          s3Key: String(v.s3Key || '').trim(),
        })),
      },
      null,
      2,
    ),
  )
}

main()
  .catch((err) => {
    console.error('[sync-s3] failed:', err?.message || err)
    process.exitCode = 1
  })
  .finally(async () => {
    try {
      await mongoose.disconnect()
    } catch {
      /* ignore */
    }
  })


