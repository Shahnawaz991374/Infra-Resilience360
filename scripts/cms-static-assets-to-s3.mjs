/**
 * Static asset -> S3 -> Mongo media mapping migrator.
 *
 * Non-destructive guarantees:
 * - Never deletes local or S3 files
 * - Only uploads missing/new keys and upserts Mongo rows
 *
 * Usage:
 *   node scripts/cms-static-assets-to-s3.mjs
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
import crypto from 'node:crypto'
import mongoose from 'mongoose'
import { uploadBufferToS3 } from '../server/s3CmsHelpers.mjs'
import { registerCmsMediaRecord } from '../server/cmsMediaLibraryHelpers.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.join(__dirname, '..')
const knownIds = JSON.parse(fs.readFileSync(path.join(repoRoot, 'server', 'data', 'cmsKnownIds.json'), 'utf8'))

const INCLUDE_ROOTS = [
  'public',
  'src/assets',
]
const ALLOWED_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.mp4', '.webm', '.mov', '.m4v', '.mp3', '.wav', '.ogg', '.aac', '.m4a', '.pdf'])

const STATIC_MANUAL_MAP = [
  { relPath: 'public/NDMA-logo.png', section: 'homepage', matchedId: 'shell' },
]

function extType(file) {
  const e = path.extname(file).toLowerCase()
  if (['.mp4', '.webm', '.mov', '.m4v'].includes(e)) return 'video'
  if (['.mp3', '.wav', '.ogg', '.aac', '.m4a'].includes(e)) return 'audio'
  if (e === '.pdf') return 'pdf'
  if (['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'].includes(e)) return 'image'
  return 'other'
}

function safeSlug(v) {
  return String(v || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function sectionFromPath(relPath) {
  const p = relPath.replace(/\\/g, '/').toLowerCase()
  if (p.includes('/learn') || p.includes('learn-and-train')) return 'learn'
  if (p.includes('infra-model')) return 'infra-models'
  if (p.includes('disaster-dashboard') || p.includes('earthquake-alert')) return 'disaster-dashboard'
  if (p.includes('/pgbc/')) return 'pgbc'
  if (p.includes('homepage') || p.includes('ndma-logo')) return 'homepage'
  return 'homepage'
}

function matchedIdFromPath(section, relPath) {
  const p = relPath.replace(/\\/g, '/').toLowerCase()
  if (section === 'learn') {
    for (const id of knownIds.learn || []) {
      if (p.includes(id)) return id
    }
  }
  if (section === 'infra-models') {
    for (const id of knownIds['infra-models'] || []) {
      if (p.includes(id)) return id
    }
    return 'layout'
  }
  if (section === 'disaster-dashboard') {
    for (const id of knownIds['disaster-dashboard'] || []) {
      if (p.includes(id)) return id
    }
    return 'general'
  }
  if (section === 'homepage') {
    if (p.includes('logo')) return 'shell'
    return 'background'
  }
  if (section === 'pgbc') return 'general'
  return ''
}

function walkFiles(dir, acc = []) {
  const abs = path.join(repoRoot, dir)
  if (!fs.existsSync(abs)) return acc
  const entries = fs.readdirSync(abs, { withFileTypes: true })
  for (const entry of entries) {
    const full = path.join(abs, entry.name)
    if (entry.isDirectory()) {
      walkFiles(path.relative(repoRoot, full), acc)
      continue
    }
    const rel = path.relative(repoRoot, full).replace(/\\/g, '/')
    const ext = path.extname(rel).toLowerCase()
    if (ALLOWED_EXT.has(ext)) acc.push(rel)
  }
  return acc
}

function buildTargetKey({ section, matchedId, relPath }) {
  const fileName = path.basename(relPath)
  const hash = crypto.createHash('sha1').update(relPath).digest('hex').slice(0, 10)
  const id = safeSlug(matchedId || 'general')
  return `resilience360-static/${safeSlug(section)}/${id}/${hash}-${safeSlug(fileName) || 'asset'}`
}

async function main() {
  const mongoUri = String(process.env.MONGODB_URI || '').trim()
  if (!mongoUri) {
    throw new Error('MONGODB_URI is required')
  }
  await mongoose.connect(mongoUri)

  const scanned = new Set()
  for (const root of INCLUDE_ROOTS) {
    for (const file of walkFiles(root)) scanned.add(file)
  }
  for (const m of STATIC_MANUAL_MAP) scanned.add(m.relPath)

  let uploaded = 0
  let registered = 0
  const warnings = []

  for (const relPath of [...scanned]) {
    const abs = path.join(repoRoot, relPath)
    if (!fs.existsSync(abs)) continue
    const manual = STATIC_MANUAL_MAP.find((m) => m.relPath === relPath)
    const section = manual?.section || sectionFromPath(relPath)
    const matchedId = manual?.matchedId || matchedIdFromPath(section, relPath)
    const known = knownIds[section]
    if (Array.isArray(known) && known.length > 0 && !known.includes(matchedId)) {
      warnings.push(`skip unknown matchedId: ${relPath} -> ${section}/${matchedId}`)
      continue
    }
    const key = buildTargetKey({ section, matchedId, relPath })
    const type = extType(relPath)
    const buffer = fs.readFileSync(abs)
    const url = await uploadBufferToS3({
      key,
      buffer,
      contentType: undefined,
    })
    uploaded += 1
    await registerCmsMediaRecord({
      section,
      matchedId,
      folder: matchedId,
      url,
      s3Key: key,
      type,
      source: 'sync',
      isActive: true,
      fileName: path.basename(relPath),
    })
    registered += 1
  }

  console.info('[cms-static-to-s3] done', {
    scanned: scanned.size,
    uploaded,
    registered,
    warnings: warnings.length,
  })
  for (const w of warnings.slice(0, 20)) console.warn('[cms-static-to-s3]', w)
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

