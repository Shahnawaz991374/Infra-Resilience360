/**
 * Injects Mongo `cms_media_library` learn video rows into static learnTrain mapping
 * so GET /api/cms-mapping/defaults exposes content.videos: [{ matchedId, url }] for CMS priority.
 */
import { CmsMediaLibrary } from './models/CmsMediaLibrary.js'
import { isMongoConnected } from './mongoConnection.mjs'

function buildVideosFromMongo() {
  return CmsMediaLibrary.find({
    section: 'learn',
    type: 'video',
    isActive: true,
    $or: [
      { matchedId: { $exists: true, $nin: [null, ''] } },
      { folder: { $exists: true, $nin: [null, ''] } },
    ],
  })
    .sort({ updatedAt: -1 })
    .lean()
    .exec()
}

export async function mergeAllSectionsWithLearnTrain(sections) {
  if (!isMongoConnected() || !sections || typeof sections !== 'object') return sections
  try {
    const lt = sections.learnTrain
    if (!lt) return sections
    const merged = await mergeLearnTrainDocumentWithMongo(lt)
    return { ...sections, learnTrain: merged }
  } catch (err) {
    console.error('[cms-mapping] mergeAllSectionsWithLearnTrain failed:', err)
    return sections
  }
}

export async function mergeLearnTrainDocumentWithMongo(doc) {
  if (!doc || typeof doc !== 'object') return doc
  let rows = []
  try {
    rows = await buildVideosFromMongo()
  } catch (e) {
    console.error('[cms-mapping] mergeLearnTrainDocumentWithMongo query failed:', e)
    return doc
  }

  const videos = []
  const seen = new Set()
  for (const r of rows) {
    const mid = String(r.matchedId || r.folder || '').trim()
    const url = String(r.url || '').trim().split(/[?#]/)[0]
    if (!mid || !url || seen.has(mid)) continue
    seen.add(mid)
    const sk = String(r.s3Key || '').trim()
    videos.push(sk ? { matchedId: mid, url: r.url, s3Key: sk } : { matchedId: mid, url: r.url })
  }

  const out = JSON.parse(JSON.stringify(doc))
  const mergedAt = new Date().toISOString()
  out.defaults =
    out.defaults && typeof out.defaults === 'object' ?
      { ...out.defaults, videos, mergedVideosAt: mergedAt }
    : { videos, mergedVideosAt: mergedAt }

  const cat = Array.isArray(out.elements) ? out.elements.find((e) => e?.meta?.matchedId === 'learn-video-catalog') : null
  if (cat) {
    cat.content = cat.content && typeof cat.content === 'object' ? { ...cat.content } : {}
    cat.content.videos = videos
    cat.content.mergedVideosAt = mergedAt
  }

  return out
}
