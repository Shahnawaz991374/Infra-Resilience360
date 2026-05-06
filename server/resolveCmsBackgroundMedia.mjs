import { HomepageConfig } from './models/HomepageConfig.js'
import { isMongoConnected } from './mongoConnection.mjs'

const safeString = (v) => String(v ?? '').trim()

function normalizeMediaIdentity(value) {
  const raw = safeString(value).split(/[?#]/)[0].toLowerCase()
  if (!raw) return ''
  const parts = raw.split('/').filter(Boolean)
  const last = parts[parts.length - 1] || raw
  return last.replace(/\.(mp4|webm|mov|m4v|ogg|ogv)$/i, '')
}

function rankBackgroundVideoRow(row) {
  const section = String(row?.section || '').toLowerCase()
  const folder = String(row?.folder || '').toLowerCase()
  const s3 = String(row?.s3Key || '').toLowerCase()
  if (section && section !== 'background') return 6
  if (folder && folder !== 'background') return 5
  if (s3.startsWith('resilience360/background/')) return 4
  if (s3) return 3
  return 1
}

function pickActiveBackgroundVideoFromLibrary(mediaLibrary) {
  const rows = Array.isArray(mediaLibrary) ? mediaLibrary : []
  const bg = rows.filter(
    (r) => {
      const type = String(r.type || '').toLowerCase()
      const section = String(r.section || '').toLowerCase()
      const folder = String(r.folder || '').toLowerCase()
      const isBackgroundBucket = type === 'background' || section === 'background' || folder === 'background'
      return isBackgroundBucket && r.isActive !== false
    },
  )
  const videos = bg.filter(
    (r) =>
      String(r.type || '').toLowerCase() === 'video' ||
      String(r.mediaType || '').toLowerCase() === 'video' ||
      /\.(mp4|webm|mov|m4v)(\?|$)/i.test(String(r.url || '').split('?')[0]),
  )
  if (videos.length === 0) return ''

  const byIdentity = new Map()
  for (const row of videos) {
    const url = safeString(row.url)
    if (!url) continue
    const identity =
      normalizeMediaIdentity(row.s3Key) ||
      normalizeMediaIdentity(row.fileName) ||
      normalizeMediaIdentity(url)
    if (!identity) continue
    const rank = rankBackgroundVideoRow(row)
    const prev = byIdentity.get(identity)
    if (!prev || rank > prev.rank) byIdentity.set(identity, { url, rank })
  }
  const unique = [...byIdentity.values()]
  if (unique.length === 0) return ''
  unique.sort((a, b) => b.rank - a.rank)
  return unique[0].url
}

function pickActiveBackgroundImageFromLibrary(mediaLibrary) {
  const rows = Array.isArray(mediaLibrary) ? mediaLibrary : []
  const bg = rows.filter(
    (r) => {
      const type = String(r.type || '').toLowerCase()
      const section = String(r.section || '').toLowerCase()
      const folder = String(r.folder || '').toLowerCase()
      const isBackgroundBucket = type === 'background' || section === 'background' || folder === 'background'
      return isBackgroundBucket && r.isActive !== false
    },
  )
  const img = bg.find(
    (r) =>
      String(r.type || '').toLowerCase() === 'image' ||
      String(r.mediaType || '').toLowerCase() === 'image' ||
      /\.(png|jpe?g|webp|gif|svg|avif)(\?|$)/i.test(String(r.url || '').split('?')[0]),
  )
  return img ? safeString(img.url) : ''
}

/**
 * Resolves shell background URLs from Mongo first (`page_config.backgroundMedia`,
 * active `cms_media_library` background rows, then `homepage_config` when applicable.
 */
export async function resolveCmsBackgroundMedia(page, doc, mediaLibrary) {
  let video = ''
  let image = ''
  const bm =
    doc?.backgroundMedia && typeof doc.backgroundMedia === 'object' && !Array.isArray(doc.backgroundMedia) ?
      doc.backgroundMedia
    : {}
  video = safeString(bm.video)
  image = safeString(bm.image)

  if (!video) video = pickActiveBackgroundVideoFromLibrary(mediaLibrary)
  if (!image) image = pickActiveBackgroundImageFromLibrary(mediaLibrary)

  if (isMongoConnected()) {
    try {
      const hp = await HomepageConfig.findOne({ docKey: 'singleton' }).lean().exec()
      if (hp) {
        const pk = safeString(page).toLowerCase()
        if (pk === 'homepage') {
          if (!video && hp.isVideoEnabled && safeString(hp.backgroundVideo)) {
            video = safeString(hp.backgroundVideo)
          }
          if (!image && safeString(hp.backgroundImage)) {
            image = safeString(hp.backgroundImage)
          }
        } else if (hp.backgroundScope === 'global') {
          if (!video && hp.isVideoEnabled && safeString(hp.backgroundVideo)) {
            video = safeString(hp.backgroundVideo)
          }
          if (!image && safeString(hp.backgroundImage)) {
            image = safeString(hp.backgroundImage)
          }
        }
      }
    } catch (e) {
      console.warn('[cms-background] homepage_config read failed:', e?.message || e)
    }
  }

  return { video, image }
}
