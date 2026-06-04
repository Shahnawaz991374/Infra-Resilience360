/**
 * Infra Models local PDF -> S3 -> Mongo mapper.
 *
 * Uploads known static model PDFs (when present locally) and registers them
 * in `cms_media_library` so frontend can load docs from S3/Mongo only.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import { uploadBufferToS3 } from '../server/s3CmsHelpers.mjs'
import { registerCmsMediaRecord } from '../server/cmsMediaLibraryHelpers.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.join(__dirname, '..')

const INFRA_PDF_SEEDS = [
  { matchedId: 'bamboo-frame-wattle-daub', fileName: 'bamboo-frame-wattle-daub.pdf' },
  { matchedId: 'cement-bamboo', fileName: 'cement-bamboo.pdf' },
  { matchedId: 'confined-concrete', fileName: 'confined-concrete.pdf' },
  { matchedId: 'earthbag', fileName: 'earthbag.pdf' },
  { matchedId: 'elevated-flood', fileName: 'elevated-flood.pdf' },
  { matchedId: 'floating-amphibious', fileName: 'floating-amphibious.pdf' },
  { matchedId: 'fly-ash', fileName: 'fly-ash.pdf' },
  { matchedId: 'geogrid', fileName: 'geogrid.pdf' },
  { matchedId: 'light-gauge-steel', fileName: 'light-gauge-steel.pdf' },
  { matchedId: 'loh-kaat-timber', fileName: 'loh-kaat-timber.pdf' },
  { matchedId: 'prefabricated', fileName: 'prefabricated.pdf' },
  { matchedId: 'raised-plinth', fileName: 'raised-plinth.pdf' },
  { matchedId: 'rat-trap', fileName: 'rat-trap.pdf' },
  { matchedId: 'adobe-brick', fileName: 'adobe-brick.pdf' },
  { matchedId: 'timber-frame-lath-plaster', fileName: 'timber-frame-lath-plaster.pdf' },
  { matchedId: 'elevated-flood-resilient-housing-cluster', fileName: 'Elevated Flood Resilient House Structure Updated.pdf' },
]

function resolveLocalPdf(fileName) {
  const candidates = [
    path.join(repoRoot, 'public', 'assets', 'models', fileName),
    path.join(repoRoot, 'assets', 'models', fileName),
    path.join(repoRoot, 'docs', 'models', fileName),
  ]
  for (const p of candidates) {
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
  for (const seed of INFRA_PDF_SEEDS) {
    const localAbs = resolveLocalPdf(seed.fileName)
    if (!localAbs) {
      missing.push(seed.fileName)
      continue
    }
    const key = `resilience360-static/infra-models/${seed.matchedId}/${seed.fileName}`
    const url = await uploadBufferToS3({
      key,
      buffer: fs.readFileSync(localAbs),
      contentType: 'application/pdf',
    })
    uploaded += 1
    await registerCmsMediaRecord({
      section: 'infra-models',
      matchedId: seed.matchedId,
      folder: seed.matchedId,
      url,
      s3Key: key,
      type: 'pdf',
      source: 'sync',
      isActive: true,
      fileName: seed.fileName,
      title: seed.fileName,
    })
    registered += 1
  }

  console.info('[cms-inframodels-pdf-static-to-s3] done', {
    scanned: INFRA_PDF_SEEDS.length,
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

