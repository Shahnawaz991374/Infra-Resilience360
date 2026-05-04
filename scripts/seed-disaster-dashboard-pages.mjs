/**
 * Upserts default Disaster Dashboard CMS pages from static EN copy (mirrors disasters.ts).
 * Run: node scripts/seed-disaster-dashboard-pages.mjs
 * Requires MONGODB_URI (or MONGO_URI) in env.
 */
import mongoose from 'mongoose'
import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { ENTRIES, mapGuidance } from '../server/data/disasterDashboardEntries.mjs'
import { defaultS3MediaForHazardId } from '../server/disasterDashboardHazardMedia.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.join(__dirname, '..', '.env') })

async function run() {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI
  if (!uri) {
    console.error('Missing MONGODB_URI (or MONGO_URI).')
    process.exit(1)
  }

  await mongoose.connect(uri)
  const { DisasterDashboardPage } = await import('../server/models/DisasterDashboardPage.js')

  let n = 0
  for (let i = 0; i < ENTRIES.length; i += 1) {
    const d = ENTRIES[i]
    const pageId = `${d.id}-1`
    const mediaUrls = defaultS3MediaForHazardId(d.id)
    const doc = {
      section: 'disasterdashboard',
      pageId,
      hazardId: d.id,
      title: d.name,
      order: i,
      content: {
        textBlocks: [],
        images: [],
        videos: [],
        audios: [],
        icons: [],
        backgroundImage: '',
        backgroundVideo: '',
        description: d.description,
        icon: d.icon,
        cardColorClass: d.color,
        timeline: d.timeline,
        seasonalPeriod: d.seasonalPeriod,
        seasonalMonths: d.seasonalMonths,
        guidance: mapGuidance(d.guidance),
        guidanceMedia: { ...mediaUrls },
        media: { ...mediaUrls },
      },
      styles: {
        primaryColor: '',
        secondaryColor: '',
        textColor: '',
      },
    }

    await DisasterDashboardPage.findOneAndUpdate(
      { pageId },
      { $set: doc },
      { upsert: true, new: true },
    )
    n += 1
    console.log('Upserted', pageId)
  }

  const portalDoc = {
    section: 'disasterdashboard',
    pageId: 'portal-1',
    hazardId: 'portal',
    title: 'Portal background',
    order: 1000,
    content: {
      textBlocks: [],
      images: [],
      videos: [],
      audios: [],
      icons: [],
      backgroundImage: '',
      backgroundVideo: '',
      guidance: { before: [], during: [], after: [] },
      guidanceMedia: { image: '', video: '', audio: '' },
      media: { image: '', video: '', audio: '' },
    },
    styles: {},
  }
  await DisasterDashboardPage.findOneAndUpdate(
    { pageId: 'portal-1' },
    { $set: portalDoc },
    { upsert: true, new: true },
  )
  console.log('Upserted portal-1')

  console.log(`Done. Upserted ${n} hazard pages + portal.`)
  await mongoose.disconnect()
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
