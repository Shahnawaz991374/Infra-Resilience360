#!/usr/bin/env node
/**
 * Remove invalid `cms_media_library` rows and duplicate `s3Key` entries.
 * Keeps only keys under resilience360/ or resilience360-static/ whose `url` resolves to the configured bucket.
 *
 * Usage (repo root, MONGODB_URI required):
 *   node scripts/clean-invalid-mongo-media.mjs
 */
import { initMongoConnection, waitForMongoReady } from '../server/mongoConnection.mjs'
import { CmsMediaLibrary } from '../server/models/CmsMediaLibrary.js'
import { extractS3KeyFromPublicUrl, getS3CmsConfig, normalizeS3ObjectKey } from '../server/s3CmsHelpers.mjs'
import { isAllowedCmsS3Key } from '../server/cmsS3KeyPolicy.mjs'

function urlReferencesBucket(url, bucketNorm) {
  const u = String(url || '').trim().split('?')[0]
  if (!u || !bucketNorm) return false
  try {
    const host = new URL(u).hostname.toLowerCase()
    return host.includes(bucketNorm)
  } catch {
    return false
  }
}

async function main() {
  const uri = String(process.env.MONGODB_URI || '').trim()
  if (!uri) {
    console.error('[clean-mongo-media] MONGODB_URI is required')
    process.exit(1)
  }

  initMongoConnection(uri)
  const ok = await waitForMongoReady(60_000)
  if (!ok) {
    console.error('[clean-mongo-media] Mongo did not become ready')
    process.exit(1)
  }

  const cfg = getS3CmsConfig()
  const bucketNorm = String(cfg.bucket || '').trim().toLowerCase()

  const all = await CmsMediaLibrary.find({}).select('_id s3Key url updatedAt').lean().exec()
  const invalidIds = []
  for (const d of all) {
    const sk = normalizeS3ObjectKey(String(d.s3Key || ''))
    const url = String(d.url || '').trim()
    if (!sk || !isAllowedCmsS3Key(sk)) {
      invalidIds.push(d._id)
      continue
    }
    const extracted = extractS3KeyFromPublicUrl(url.split('?')[0])
    if (!extracted || normalizeS3ObjectKey(extracted) !== sk) {
      invalidIds.push(d._id)
      continue
    }
    if (bucketNorm && !urlReferencesBucket(url, bucketNorm)) {
      invalidIds.push(d._id)
      continue
    }
  }

  if (invalidIds.length) {
    const r = await CmsMediaLibrary.deleteMany({ _id: { $in: invalidIds } }).exec()
    console.info('[clean-mongo-media] deleted invalid rows:', Number(r.deletedCount || 0))
  } else {
    console.info('[clean-mongo-media] no invalid rows by prefix/url/bucket rules')
  }

  const remaining = await CmsMediaLibrary.find({}).select('_id s3Key updatedAt').lean().exec()
  const byKey = new Map()
  for (const d of remaining) {
    const k = normalizeS3ObjectKey(String(d.s3Key || ''))
    if (!k) continue
    if (!byKey.has(k)) byKey.set(k, [])
    byKey.get(k).push(d)
  }
  const dupIds = []
  for (const arr of byKey.values()) {
    if (arr.length <= 1) continue
    arr.sort((a, b) => {
      const tb = new Date(b.updatedAt || 0).getTime()
      const ta = new Date(a.updatedAt || 0).getTime()
      if (tb !== ta) return tb - ta
      return String(b._id).localeCompare(String(a._id))
    })
    for (let i = 1; i < arr.length; i += 1) dupIds.push(arr[i]._id)
  }
  if (dupIds.length) {
    const r2 = await CmsMediaLibrary.deleteMany({ _id: { $in: dupIds } }).exec()
    console.info('[clean-mongo-media] deleted duplicate s3Key rows:', Number(r2.deletedCount || 0))
  } else {
    console.info('[clean-mongo-media] no duplicate s3Key groups')
  }

  console.info('[clean-mongo-media] done')
  process.exit(0)
}

main().catch((e) => {
  console.error('[clean-mongo-media] failed:', e)
  process.exit(1)
})

