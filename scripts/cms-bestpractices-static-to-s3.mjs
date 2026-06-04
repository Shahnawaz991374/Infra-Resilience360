/**
 * Best Practices static image -> S3 -> Mongo mapper.
 *
 * Scope:
 * - Upload local best-practice images (if present) to S3
 * - Register metadata in `cms_media_library` under section `bestpractices`
 *
 * Non-destructive:
 * - Never deletes local files or S3 objects
 * - Skips missing files safely
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import { uploadBufferToS3 } from '../server/s3CmsHelpers.mjs'
import { registerCmsMediaRecord } from '../server/cmsMediaLibraryHelpers.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.join(__dirname, '..')

const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'])

function slug(v) {
  return String(v || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      walk(abs, out)
      continue
    }
    const ext = path.extname(entry.name).toLowerCase()
    if (!IMAGE_EXT.has(ext)) continue
    out.push(abs)
  }
  return out
}

async function main() {
  const mongoUri = String(process.env.MONGODB_URI || '').trim()
  if (!mongoUri) throw new Error('MONGODB_URI is required')

  await mongoose.connect(mongoUri)

  const roots = [
    path.join(repoRoot, 'src', 'assets', 'best-practices'),
    path.join(repoRoot, 'public', 'assets', 'best-practices'),
    path.join(repoRoot, 'assets', 'best-practices'),
  ]
  const files = roots.flatMap((r) => walk(r))

  let uploaded = 0
  let registered = 0
  for (const abs of files) {
    const fileName = path.basename(abs)
    const id = slug(fileName.replace(/\.[^.]+$/, ''))
    if (!id) continue
    const key = `resilience360-static/bestpractices/${id}/${fileName}`
    const url = await uploadBufferToS3({
      key,
      buffer: fs.readFileSync(abs),
      contentType: undefined,
    })
    uploaded += 1
    await registerCmsMediaRecord({
      section: 'bestpractices',
      matchedId: id,
      folder: id,
      url,
      s3Key: key,
      type: 'image',
      source: 'sync',
      isActive: true,
      fileName,
      title: fileName,
    })
    registered += 1
  }

  console.info('[cms-bestpractices-static-to-s3] done', {
    scanned: files.length,
    uploaded,
    registered,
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

