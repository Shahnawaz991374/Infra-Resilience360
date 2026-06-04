/**
 * Homepage-only static media -> S3 -> Mongo migrator.
 *
 * Scope (Step 1):
 * - public/NDMA-logo.png
 * - public/app-background.webp
 *
 * Non-destructive guarantees:
 * - Keeps local static files untouched (fallback remains)
 * - Uploads and upserts metadata only
 *
 * Usage:
 *   node scripts/cms-homepage-static-to-s3.mjs
 *
 * Required env:
 * - MONGODB_URI
 * - AWS_REGION
 * - AWS_ACCESS_KEY_ID
 * - AWS_SECRET_ACCESS_KEY
 * - S3_MEDIA_BUCKET
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import { uploadBufferToS3 } from '../server/s3CmsHelpers.mjs'
import { registerCmsMediaRecord } from '../server/cmsMediaLibraryHelpers.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.join(__dirname, '..')

const HOMEPAGE_STATIC_ASSETS = [
  {
    relPath: 'public/NDMA-logo.png',
    key: 'resilience360-static/homepage/shell/ndma-logo.png',
    type: 'image',
    matchedId: 'shell',
    folder: 'shell',
  },
  {
    relPath: 'public/app-background.webp',
    key: 'resilience360-static/homepage/background/app-background.webp',
    type: 'image',
    matchedId: 'background',
    folder: 'background',
  },
]

async function main() {
  const mongoUri = String(process.env.MONGODB_URI || '').trim()
  if (!mongoUri) throw new Error('MONGODB_URI is required')

  await mongoose.connect(mongoUri)

  let uploaded = 0
  let registered = 0
  const missing = []

  for (const asset of HOMEPAGE_STATIC_ASSETS) {
    const abs = path.join(repoRoot, asset.relPath)
    if (!fs.existsSync(abs)) {
      missing.push(asset.relPath)
      continue
    }
    const buffer = fs.readFileSync(abs)
    const url = await uploadBufferToS3({
      key: asset.key,
      buffer,
      contentType: undefined,
    })
    uploaded += 1
    await registerCmsMediaRecord({
      section: 'homepage',
      matchedId: asset.matchedId,
      folder: asset.folder,
      url,
      s3Key: asset.key,
      type: asset.type,
      source: 'sync',
      isActive: true,
      fileName: path.basename(asset.relPath),
      title: path.basename(asset.relPath),
    })
    registered += 1
  }

  console.info('[cms-homepage-static-to-s3] done', {
    scanned: HOMEPAGE_STATIC_ASSETS.length,
    uploaded,
    registered,
    missing,
  })

  await mongoose.disconnect()
}

main().catch(async (e) => {
  console.error(e)
  try {
    await mongoose.disconnect()
  } catch {
    /* noop */
  }
  process.exit(1)
})

