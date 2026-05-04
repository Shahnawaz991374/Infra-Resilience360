import { DisasterDashboardPage } from './models/DisasterDashboardPage.js'
import { isMongoConnected } from './mongoConnection.mjs'
import { defaultS3MediaForHazardId } from './disasterDashboardHazardMedia.mjs'
import { ensureDisasterDashboardPagesSeeded } from './disasterDashboardPageDefaults.mjs'

function hasAnyMediaUrl(content) {
  const c = content && typeof content === 'object' ? content : {}
  const gm = c.guidanceMedia && typeof c.guidanceMedia === 'object' && !Array.isArray(c.guidanceMedia) ? c.guidanceMedia : {}
  const med = c.media && typeof c.media === 'object' && !Array.isArray(c.media) ? c.media : {}
  return [gm.video, gm.audio, gm.image, med.video, med.audio, med.image].some((x) => String(x ?? '').trim())
}

/**
 * For each hazard page with no media URLs at all, writes canonical public S3 template URLs
 * into Mongo (`content.guidanceMedia` + `content.media`) so APIs and sync stay consistent.
 * @returns {Promise<number>} number of documents updated
 */
export async function persistTemplateDisasterMediaUrlsIfMissing() {
  if (!isMongoConnected()) return 0
  await ensureDisasterDashboardPagesSeeded(DisasterDashboardPage)
  const docs = await DisasterDashboardPage.find({
    section: 'disasterdashboard',
    hazardId: { $nin: ['', null, 'portal'] },
  })
    .select('_id hazardId content')
    .lean()
    .exec()

  let n = 0
  for (const doc of docs) {
    const c = doc.content && typeof doc.content === 'object' ? doc.content : {}
    if (hasAnyMediaUrl(c)) continue
    const hid = String(doc.hazardId ?? '').trim().toLowerCase()
    if (!hid || hid === 'portal') continue
    const urls = defaultS3MediaForHazardId(hid)
    if (!urls.video) continue
    await DisasterDashboardPage.updateOne(
      { _id: doc._id },
      {
        $set: {
          'content.guidanceMedia.video': urls.video,
          'content.guidanceMedia.audio': urls.audio,
          'content.guidanceMedia.image': urls.image,
          'content.media.video': urls.video,
          'content.media.audio': urls.audio,
          'content.media.image': urls.image,
        },
      },
    ).exec()
    n += 1
  }
  if (n > 0) {
    console.info('[cms] persistTemplateDisasterMediaUrlsIfMissing wrote default S3 URLs for', n, 'hazard page(s)')
  }
  return n
}
