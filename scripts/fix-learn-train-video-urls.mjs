/**
 * One-time repair: Learn & Train video rows in `cms_media_library` must have
 * `url` pointing at `/static/media/s3/{s3Key}`. Rows with missing/wrong `url` are
 * fixed from `s3Key` only (no filename guessing).
 *
 * Usage (from repo root, with MONGODB_URI in .env or env):
 *   node scripts/fix-learn-train-video-urls.mjs
 *
 * Required: MONGODB_URI
 */
import mongoose from 'mongoose'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

import { CmsMediaLibrary } from '../server/models/CmsMediaLibrary.js'
import { buildPublicS3MediaUrl, normalizeS3ObjectKey } from '../server/s3CmsHelpers.mjs'
import { isLearnTrainCmsVideoUrlValid, isLearnTrainMediaSection } from '../server/learnTrainVideoUrl.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.join(__dirname, '..')
dotenv.config({ path: path.join(rootDir, '.env') })

const LEARN_SECTIONS = ['learn', 'learn-and-train', 'learnandtrain', 'learntrain']

async function main() {
  const uri = String(process.env.MONGODB_URI || '').trim()
  if (!uri) {
    console.error('MONGODB_URI is required')
    process.exit(1)
  }

  await mongoose.connect(uri)
  console.log('[fix-learn-train-video-urls] connected')

  const rows = await CmsMediaLibrary.find({
    type: 'video',
    section: { $in: LEARN_SECTIONS },
  })
    .lean()
    .exec()

  let fixed = 0
  let skippedOk = 0
  let skippedNoKey = 0

  for (const doc of rows) {
    const sec = String(doc.section || '')
    if (!isLearnTrainMediaSection(sec)) continue

    if (isLearnTrainCmsVideoUrlValid(doc.url)) {
      skippedOk += 1
      continue
    }

    const key = normalizeS3ObjectKey(doc.s3Key || '')
    if (!key) {
      console.warn('[SKIP — no s3Key]', String(doc._id), doc.fileName, doc.matchedId, 'url=', doc.url)
      skippedNoKey += 1
      continue
    }

    const url = buildPublicS3MediaUrl(key)
    console.log('[UPDATE]', String(doc._id), doc.url, '->', url)
    await CmsMediaLibrary.updateOne({ _id: doc._id }, { $set: { url } }).exec()
    fixed += 1
  }

  console.log('[fix-learn-train-video-urls] done', { scanned: rows.length, fixed, skippedOk, skippedNoKey })
  await mongoose.disconnect()
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})

