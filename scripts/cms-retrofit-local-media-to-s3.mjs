/**
 * Retrofit section media migrator (local path -> S3 -> Mongo).
 *
 * Scope (Step 2):
 * - Reads `retrofit_cms_config` singleton document
 * - Finds local-file media references in:
 *   - globalStyles.backgroundImage/backgroundVideo
 *   - pages[].content.images/videos/audios/icons
 * - Uploads local files to S3 and updates Mongo URLs in-place
 * - Registers each uploaded item in `cms_media_library`
 *
 * Non-destructive guarantees:
 * - Never deletes local files
 * - Never deletes S3 objects
 * - Skips third-party/remote URLs and data URIs
 *
 * Usage:
 *   node scripts/cms-retrofit-local-media-to-s3.mjs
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
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'
import { RetrofitCmsConfig } from '../server/models/RetrofitCmsConfig.js'
import { uploadBufferToS3 } from '../server/s3CmsHelpers.mjs'
import { registerCmsMediaRecord } from '../server/cmsMediaLibraryHelpers.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.join(__dirname, '..')

const MEDIA_BUCKET_ROOT = 'resilience360-static/retrofit'

const LOCAL_MEDIA_EXT = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.svg',
  '.mp4',
  '.webm',
  '.mov',
  '.m4v',
  '.mp3',
  '.wav',
  '.ogg',
  '.aac',
  '.m4a',
  '.pdf',
])

function safeString(v) {
  return String(v ?? '').trim()
}

function slug(v) {
  return safeString(v)
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function mediaTypeFromPath(filePath) {
  const ext = path.extname(filePath).toLowerCase()
  if (['.mp4', '.webm', '.mov', '.m4v'].includes(ext)) return 'video'
  if (['.mp3', '.wav', '.ogg', '.aac', '.m4a'].includes(ext)) return 'audio'
  if (ext === '.pdf') return 'pdf'
  if (['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'].includes(ext)) return 'image'
  return 'other'
}

function shouldSkipUrl(rawUrl) {
  const u = safeString(rawUrl).toLowerCase()
  if (!u) return true
  return (
    u.startsWith('http://') ||
    u.startsWith('https://') ||
    u.startsWith('//') ||
    u.startsWith('data:') ||
    u.startsWith('blob:')
  )
}

function candidateLocalPaths(rawUrl) {
  const url = safeString(rawUrl).split('?')[0].replace(/\\/g, '/')
  if (!url) return []
  const normalized = decodeURIComponent(url).replace(/^\/+/, '')
  const directAbs = path.resolve(repoRoot, normalized)
  const publicAbs = path.resolve(repoRoot, 'public', normalized)
  return [directAbs, publicAbs]
}

function resolveLocalFile(rawUrl) {
  const candidates = candidateLocalPaths(rawUrl)
  for (const abs of candidates) {
    if (!fs.existsSync(abs)) continue
    if (!fs.statSync(abs).isFile()) continue
    const ext = path.extname(abs).toLowerCase()
    if (!LOCAL_MEDIA_EXT.has(ext)) continue
    return abs
  }
  return ''
}

function buildS3Key({ pageId, kind, fieldKey, localAbsPath }) {
  const fileName = path.basename(localAbsPath)
  const hash = crypto
    .createHash('sha1')
    .update(`${pageId}:${kind}:${fieldKey}:${localAbsPath}`)
    .digest('hex')
    .slice(0, 10)
  return `${MEDIA_BUCKET_ROOT}/${slug(pageId) || 'main'}/${slug(kind) || 'media'}/${hash}-${slug(fileName) || 'asset'}`
}

async function uploadAndRegister({
  pageId,
  kind,
  fieldKey,
  localAbsPath,
}) {
  const buffer = fs.readFileSync(localAbsPath)
  const s3Key = buildS3Key({ pageId, kind, fieldKey, localAbsPath })
  const mediaType = mediaTypeFromPath(localAbsPath)
  const isGlobalBg = pageId === 'global' && (fieldKey === 'backgroundImage' || fieldKey === 'backgroundVideo')
  const type = isGlobalBg ? 'background' : mediaType
  const url = await uploadBufferToS3({
    key: s3Key,
    buffer,
    contentType: undefined,
  })
  await registerCmsMediaRecord({
    section: 'retrofit',
    matchedId: `${pageId}-${fieldKey}`,
    folder: pageId,
    url,
    s3Key,
    type,
    ...(isGlobalBg ? { mediaType } : {}),
    source: 'sync',
    isActive: true,
    fileName: path.basename(localAbsPath),
    title: path.basename(localAbsPath),
  })
  return { url, s3Key, mediaType }
}

function asObject(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {}
  return v
}

async function main() {
  const mongoUri = safeString(process.env.MONGODB_URI)
  if (!mongoUri) throw new Error('MONGODB_URI is required')

  await mongoose.connect(mongoUri)
  const doc = await RetrofitCmsConfig.findOne({ docKey: 'singleton' }).exec()
  if (!doc) {
    console.info('[cms-retrofit-local-media-to-s3] no singleton document found; nothing to migrate')
    await mongoose.disconnect()
    return
  }

  let uploaded = 0
  let updated = 0
  let skippedRemote = 0
  let skippedMissing = 0

  const gs = asObject(doc.globalStyles)
  const processGlobal = async (fieldKey, kind) => {
    const current = safeString(gs[fieldKey])
    if (!current) return
    if (shouldSkipUrl(current)) {
      skippedRemote += 1
      return
    }
    const localAbs = resolveLocalFile(current)
    if (!localAbs) {
      skippedMissing += 1
      return
    }
    const out = await uploadAndRegister({
      pageId: 'global',
      kind,
      fieldKey,
      localAbsPath: localAbs,
    })
    gs[fieldKey] = out.url
    uploaded += 1
    updated += 1
  }

  await processGlobal('backgroundImage', 'background')
  await processGlobal('backgroundVideo', 'background')
  doc.globalStyles = gs

  const pages = Array.isArray(doc.pages) ? doc.pages : []
  for (const page of pages) {
    const pageId = safeString(page?.pageId) || 'main'
    const content = asObject(page?.content)
    const migrateMap = async (bucketKey, kind) => {
      const bucket = asObject(content[bucketKey])
      for (const [fieldKey, rawUrl] of Object.entries(bucket)) {
        const current = safeString(rawUrl)
        if (!current) continue
        if (shouldSkipUrl(current)) {
          skippedRemote += 1
          continue
        }
        const localAbs = resolveLocalFile(current)
        if (!localAbs) {
          skippedMissing += 1
          continue
        }
        const out = await uploadAndRegister({
          pageId,
          kind,
          fieldKey,
          localAbsPath: localAbs,
        })
        bucket[fieldKey] = out.url
        uploaded += 1
        updated += 1
      }
      content[bucketKey] = bucket
    }

    await migrateMap('images', 'image')
    await migrateMap('videos', 'video')
    await migrateMap('audios', 'audio')
    await migrateMap('icons', 'icon')
    page.content = content
  }

  if (updated > 0) {
    doc.markModified('globalStyles')
    doc.markModified('pages')
    await doc.save()
  }

  console.info('[cms-retrofit-local-media-to-s3] done', {
    uploaded,
    updated,
    skippedRemote,
    skippedMissing,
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

