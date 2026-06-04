/**
 * Repair `cms_media_library`: every document must have a usable `url` derived only from `s3Key`
 * (no filename guessing). Canonical form: `/static/media/s3/{encodedKey}` via buildPublicS3MediaUrl.
 *
 * Usage (repo root, MONGODB_URI in .env or environment):
 *   node scripts/fix-media-urls.mjs
 */
import mongoose from 'mongoose'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

import { CmsMediaLibrary } from '../server/models/CmsMediaLibrary.js'
import {
  buildPublicS3MediaUrl,
  extractS3KeyFromPublicUrl,
  normalizeS3ObjectKey,
} from '../server/s3CmsHelpers.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.join(__dirname, '..')
dotenv.config({ path: path.join(rootDir, '.env') })

function urlMatchesS3Key(storedUrl, canonKey) {
  if (!canonKey) return false
  const extracted = extractS3KeyFromPublicUrl(String(storedUrl ?? ''))
  return extracted === canonKey
}

async function main() {
  const uri = String(process.env.MONGODB_URI || '').trim()
  if (!uri) {
    console.error('MONGODB_URI is required')
    process.exit(1)
  }

  await mongoose.connect(uri)
  console.log('[fix-media-urls] connected')

  const rows = await CmsMediaLibrary.find({}).lean().exec()

  let fixed = 0
  let skippedOk = 0
  let skippedNoKey = 0

  for (const doc of rows) {
    const id = doc._id
    const canonKey = normalizeS3ObjectKey(doc.s3Key || '')
    if (!canonKey) {
      console.warn('[SKIPPED — NO s3Key]', id)
      skippedNoKey += 1
      continue
    }

    const current = String(doc.url ?? '').trim()
    if (current && urlMatchesS3Key(current, canonKey)) {
      skippedOk += 1
      continue
    }

    const url = buildPublicS3MediaUrl(canonKey)
    console.log('[FIXED URL]', id, url)
    await CmsMediaLibrary.updateOne({ _id: id }, { $set: { url } }).exec()
    fixed += 1
  }

  console.log('[fix-media-urls] done', { scanned: rows.length, fixed, skippedOk, skippedNoKey })
  await mongoose.disconnect()
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})

