/**
 * Infra Models static image -> S3 -> Mongo mapper.
 *
 * Scope (Step 3):
 * - Upload known Infra Models fallback images when present locally
 * - Register image metadata in `cms_media_library` using matched ids
 *
 * Non-destructive guarantees:
 * - Never deletes local files
 * - Never deletes S3 objects
 * - Skips missing files safely
 *
 * Usage:
 *   node scripts/cms-inframodels-static-to-s3.mjs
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

const INFRA_IMAGE_SEEDS = [
  {
    matchedId: 'flood-housing-cluster-pk',
    fileName: 'flood-housing-cluster-pk.jpg',
  },
  {
    matchedId: 'seismic-school-block-pk',
    fileName: 'seismic-school-block-pk.jpg',
  },
  {
    matchedId: 'bridge-approach-resilience-pk',
    fileName: 'bridge-approach-resilience-pk.jpg',
  },
  {
    matchedId: 'community-shelter-hub-pk',
    fileName: 'community-shelter-hub-pk.jpg',
  },
  {
    matchedId: 'flood-health-post-pk',
    fileName: 'flood-health-post-pk.jpg',
  },
  {
    matchedId: 'lifeline-utility-corridor-pk',
    fileName: 'lifeline-utility-corridor-pk.jpg',
  },
  {
    matchedId: 'sponge-street-drainage-pk',
    fileName: 'sponge-street-drainage-pk.jpg',
  },
  {
    matchedId: 'resilient-waterpoint-pk',
    fileName: 'resilient-waterpoint-pk.jpg',
  },
]

function candidatePaths(fileName) {
  return [
    path.join(repoRoot, 'src', 'assets', 'infra-models', fileName),
    path.join(repoRoot, 'public', 'assets', 'infra-models', fileName),
    path.join(repoRoot, 'assets', 'infra-models', fileName),
  ]
}

function firstExistingFile(paths) {
  for (const p of paths) {
    if (fs.existsSync(p) && fs.statSync(p).isFile()) return p
  }
  return ''
}

async function main() {
  const mongoUri = String(process.env.MONGODB_URI || '').trim()
  if (!mongoUri) throw new Error('MONGODB_URI is required')

  await mongoose.connect(mongoUri)

  let uploaded = 0
  let registered = 0
  const missing = []

  for (const seed of INFRA_IMAGE_SEEDS) {
    const localAbs = firstExistingFile(candidatePaths(seed.fileName))
    if (!localAbs) {
      missing.push(seed.fileName)
      continue
    }
    const key = `universal-cms/infra-models/${seed.matchedId}/${seed.fileName}`
    const buffer = fs.readFileSync(localAbs)
    const url = await uploadBufferToS3({
      key,
      buffer,
      contentType: undefined,
    })
    uploaded += 1
    await registerCmsMediaRecord({
      section: 'infra-models',
      matchedId: seed.matchedId,
      folder: seed.matchedId,
      url,
      s3Key: key,
      type: 'image',
      source: 'sync',
      isActive: true,
      fileName: seed.fileName,
      title: seed.fileName,
    })
    registered += 1
  }

  console.info('[cms-inframodels-static-to-s3] done', {
    scanned: INFRA_IMAGE_SEEDS.length,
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
