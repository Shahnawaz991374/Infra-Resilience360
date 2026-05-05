#!/usr/bin/env node
/**
 * Backfill `page_config.backgroundMedia` from Mongo (`cms_media_library` + `homepage_config`)
 * when stored fields are empty. Does not overwrite non-empty URLs.
 *
 * Usage (from repo root, with MONGODB_URI set):
 *   node server/scripts/backfillPageConfigBackgroundMedia.mjs
 */
import { initMongoConnection, waitForMongoReady } from '../mongoConnection.mjs'
import { PageConfig } from '../models/PageConfig.js'
import { listMediaBySection } from '../cmsMediaLibraryHelpers.mjs'
import { resolveCmsBackgroundMedia } from '../resolveCmsBackgroundMedia.mjs'

const KNOWN_PAGES = [
  'homepage',
  'learn',
  'retrofit',
  'disaster-dashboard',
  'apply-region',
  'smart-construction',
  'retrofit-calculator',
]

async function main() {
  const uri = String(process.env.MONGODB_URI || '').trim()
  if (!uri) {
    console.error('[backfill] MONGODB_URI is required')
    process.exit(1)
  }

  initMongoConnection(uri)
  const ok = await waitForMongoReady(60_000)
  if (!ok) {
    console.error('[backfill] Mongo did not become ready')
    process.exit(1)
  }

  const fromDb = await PageConfig.find({}).select('page backgroundMedia').lean().exec()
  const pageSet = new Set([...KNOWN_PAGES, ...fromDb.map((d) => String(d.page || '').trim()).filter(Boolean)])

  let updated = 0
  for (const page of pageSet) {
    if (!page) continue
    const doc = await PageConfig.findOne({ page }).lean().exec()
    const stub = doc || { page, backgroundMedia: {} }
    const lib = await listMediaBySection(page)
    const resolved = await resolveCmsBackgroundMedia(page, stub, lib)
    const prev =
      stub.backgroundMedia && typeof stub.backgroundMedia === 'object' && !Array.isArray(stub.backgroundMedia) ?
        stub.backgroundMedia
      : {}
    const pv = String(prev.video || '').trim()
    const pi = String(prev.image || '').trim()
    const patch = {}
    if (!pv && String(resolved.video || '').trim()) patch.video = resolved.video.trim()
    if (!pi && String(resolved.image || '').trim()) patch.image = resolved.image.trim()
    if (!patch.video && !patch.image) continue

    const next = {
      video: pv || String(patch.video || '').trim(),
      image: pi || String(patch.image || '').trim(),
    }

    await PageConfig.findOneAndUpdate(
      { page },
      { $set: { page, backgroundMedia: next } },
      { upsert: true, new: true },
    ).exec()
    updated += 1
    console.info('[backfill]', page, next)
  }

  console.info('[backfill] complete, documents touched:', updated)
  process.exit(0)
}

main().catch((e) => {
  console.error('[backfill] failed:', e)
  process.exit(1)
})
