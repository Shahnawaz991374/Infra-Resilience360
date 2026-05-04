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

function isExcludedLearnMongoRow(r) {
  const blob = [
    r.matchedId,
    r.folder,
    r.title,
    r.fileName,
    r.url,
    r.s3Key,
    r.externalKey,
  ]
    .map((x) => String(x ?? ''))
    .join('\n')
  const lower = blob.toLowerCase()
  if (lower.includes('01kpqfnpnzennbn6hqtnk3xk8c')) return true
  if (/\bsimple\s+compose\b/i.test(blob)) return true
  const t = String(r.title ?? '').trim()
  const f = String(r.fileName ?? '').trim()
  if (/^\d+\s+\d{8}\s+\d+\s+new\s+video\b/i.test(t) || /^\d+\s+\d{8}\s+\d+\s+new\s+video\b/i.test(f)) return true
  return false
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
    if (isExcludedLearnMongoRow(r)) continue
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
