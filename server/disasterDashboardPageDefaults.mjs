import { ENTRIES, mapGuidance } from './data/disasterDashboardEntries.mjs'
import { defaultS3MediaForHazardId } from './disasterDashboardHazardMedia.mjs'

export function buildMongoDocFromEntry(d, orderIndex) {
  const pageId = `${d.id}-1`
  const mediaUrls = defaultS3MediaForHazardId(d.id)
  return {
    section: 'disasterdashboard',
    pageId,
    hazardId: d.id,
    title: d.name,
    order: orderIndex,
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
}

export function getDefaultHazardMongoDocs() {
  return ENTRIES.map((d, i) => buildMongoDocFromEntry(d, i))
}

export function getPortalMongoDoc() {
  return {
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
}

/** Hazards + portal row (portal excluded from `pages` in overlay but used for `groupedByFolder`). */
export function leanDefaultAllPagesForOverlay() {
  const now = new Date()
  return [
    ...getDefaultHazardMongoDocs().map((doc) => ({
      ...doc,
      updatedAt: now,
    })),
    { ...getPortalMongoDoc(), updatedAt: now },
  ]
}

/**
 * If no hazard rows exist in Mongo, insert canonical EN defaults (Mongo collection: disasterdashboardpages).
 * Idempotent: skips when at least one non-portal page exists.
 */
export async function ensureDisasterDashboardPagesSeeded(DisasterDashboardPage) {
  const hazardCount = await DisasterDashboardPage.countDocuments({
    section: 'disasterdashboard',
    hazardId: { $ne: 'portal' },
  }).exec()

  if (hazardCount > 0) return

  const hazardDocs = getDefaultHazardMongoDocs()
  try {
    await DisasterDashboardPage.insertMany(hazardDocs, { ordered: false })
  } catch (e) {
    const dupKey =
      e?.code === 11000 ||
      (e?.name === 'MongoBulkWriteError' &&
        Array.isArray(e.writeErrors) &&
        e.writeErrors.length > 0 &&
        e.writeErrors.every((we) => we.err?.code === 11000))
    if (!dupKey) throw e
  }

  const portalExists = await DisasterDashboardPage.findOne({ section: 'disasterdashboard', pageId: 'portal-1' })
    .select('_id')
    .lean()
    .exec()
  if (!portalExists) {
    await DisasterDashboardPage.create(getPortalMongoDoc())
  }

  console.info('[cms] Auto-seeded default disaster dashboard hazard pages (Mongo had none).')
}
