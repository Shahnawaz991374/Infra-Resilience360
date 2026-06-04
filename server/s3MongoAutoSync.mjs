/**
 * Strict S3 ↔ Mongo sync: only `resilience360/` and `resilience360-static/` keys.
 * Upserts `cms_media_library` from S3 listings; removes Mongo rows for invalid prefixes or missing objects.
 */
import { CmsMediaLibrary } from './models/CmsMediaLibrary.js'
import { isMongoConnected } from './mongoConnection.mjs'
import {
  isS3CmsConfigured,
  listAllObjectKeysUnderPrefix,
  normalizeS3ObjectKey,
  buildPublicS3MediaUrl,
} from './s3CmsHelpers.mjs'
import {
  inferMediaTypeFromFilename,
  normalizePageKey,
  filenameToDisplayTitle,
  syncUniversalCmsPrefixFromS3,
} from './cmsMediaLibraryHelpers.mjs'
import { isAllowedCmsS3Key } from './cmsS3KeyPolicy.mjs'

function inferSectionPageFromResilience360Key(canon) {
  const parts = canon.split('/').filter(Boolean)
  if (parts[0] !== 'resilience360' || parts.length < 2) return null
  const seg = String(parts[1] || '')
    .trim()
    .toLowerCase()
    .replace(/_/g, '-')
  const map = {
    'learn-and-train': 'learn',
    learntrain: 'learn',
    learn: 'learn',
    homepage: 'homepage',
    'disaster-dashboard': 'disaster-dashboard',
    disasterdashboard: 'disaster-dashboard',
    'infra-models': 'infra-models',
    inframodels: 'infra-models',
    retrofit: 'retrofit',
    pgbc: 'pgbc',
    learnandtrain: 'learn',
  }
  const slug = map[seg.replace(/-/g, '')] || map[seg] || seg
  const page = normalizePageKey(slug)
  if (!page) return null
  const sub = parts.length > 2 ? parts.slice(2, -1).join('/') : ''
  const section = String(sub || 'general').trim() || 'general'
  return { page, section }
}

async function upsertResilience360Key(canon) {
  const inferred = inferSectionPageFromResilience360Key(canon)
  if (!inferred) return false
  const { page, section } = inferred
  const url = buildPublicS3MediaUrl(canon)
  const type = inferMediaTypeFromFilename(canon)
  const pathParts = canon.split('/').filter(Boolean)
  const fileName = pathParts.length ? pathParts[pathParts.length - 1] : ''
  const folder = pathParts.length > 2 ? pathParts.slice(2, -1).join('/') : ''
  const setPayload = {
    url,
    page,
    section,
    type,
    source: 'auto-sync',
    isActive: true,
    fileName,
    folder,
  }
  if (page === 'learn' && type === 'video') {
    const folderSlug = folder.split('/').filter(Boolean).pop() || folder
    if (folderSlug) setPayload.matchedId = folderSlug
    try {
      const existing = await CmsMediaLibrary.findOne({ s3Key: canon }).select('title').lean().exec()
      if (!String(existing?.title || '').trim()) {
        setPayload.title = filenameToDisplayTitle(fileName)
      }
    } catch {
      setPayload.title = filenameToDisplayTitle(fileName)
    }
  }
  await CmsMediaLibrary.updateOne(
    { s3Key: canon },
    {
      $set: setPayload,
      $setOnInsert: { s3Key: canon, contentType: '' },
    },
    { upsert: true },
  ).exec()
  return true
}

/**
 * @returns {Promise<{ universal: object, resilience360: { scanned: number, upserted: number }, prunedInvalid: number, prunedOrphan: number }>}
 */
export async function runStrictS3MongoAutoSync() {
  if (!isS3CmsConfigured() || !isMongoConnected()) {
    console.warn('[s3-mongo-auto-sync] skipped (S3 or Mongo unavailable)')
    return { skipped: true }
  }

  let keys = []
  let uniKeys = []
  try {
    keys = await listAllObjectKeysUnderPrefix('resilience360')
  } catch (e) {
    console.error('[s3-mongo-auto-sync] list resilience360 failed:', e?.message || e)
    keys = []
  }
  try {
    uniKeys = await listAllObjectKeysUnderPrefix('resilience360-static')
  } catch (e) {
    console.error('[s3-mongo-auto-sync] list resilience360-static failed:', e?.message || e)
    uniKeys = []
  }

  const s3KeySet = new Set()
  for (const k of keys) {
    const canon = normalizeS3ObjectKey(k)
    if (canon && !canon.endsWith('/')) s3KeySet.add(canon)
  }
  for (const k of uniKeys) {
    const canon = normalizeS3ObjectKey(k)
    if (canon && !canon.endsWith('/')) s3KeySet.add(canon)
  }

  const universal = await syncUniversalCmsPrefixFromS3()

  let upserted = 0
  for (const raw of keys) {
    const canon = normalizeS3ObjectKey(raw)
    if (!canon || canon.endsWith('/')) continue
    try {
      if (await upsertResilience360Key(canon)) upserted += 1
    } catch (e) {
      if (e?.code !== 11000) console.error('[s3-mongo-auto-sync] resilience upsert failed:', canon, e?.message || e)
    }
  }

  let prunedInvalid = 0
  let prunedOrphan = 0
  try {
    const docs = await CmsMediaLibrary.find({}).select('_id s3Key').lean().exec()
    const toDeleteInvalid = []
    const toDeleteOrphan = []
    for (const d of docs) {
      const sk = normalizeS3ObjectKey(d.s3Key || '')
      if (!sk) {
        toDeleteInvalid.push(d._id)
        continue
      }
      if (!isAllowedCmsS3Key(sk)) {
        toDeleteInvalid.push(d._id)
        continue
      }
      if (!s3KeySet.has(sk)) toDeleteOrphan.push(d._id)
    }
    if (toDeleteInvalid.length) {
      const r = await CmsMediaLibrary.deleteMany({ _id: { $in: toDeleteInvalid } }).exec()
      prunedInvalid = Number(r.deletedCount || 0)
    }
    if (toDeleteOrphan.length) {
      const r = await CmsMediaLibrary.deleteMany({ _id: { $in: toDeleteOrphan } }).exec()
      prunedOrphan = Number(r.deletedCount || 0)
    }
  } catch (e) {
    console.error('[s3-mongo-auto-sync] prune failed:', e?.message || e)
  }

  const out = {
    universal,
    resilience360: { scanned: keys.length, upserted },
    prunedInvalid,
    prunedOrphan,
  }
  console.info('[s3-mongo-auto-sync] complete', out)
  return out
}

