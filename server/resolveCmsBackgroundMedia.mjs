import { HomepageConfig } from './models/HomepageConfig.js'
import { isMongoConnected } from './mongoConnection.mjs'
import { buildPublicS3HttpUrl, buildPublicS3MediaUrl, isS3CmsConfigured } from './s3CmsHelpers.mjs'

const safeString = (v) => String(v ?? '').trim()

function pickActiveBackgroundVideoFromLibrary(mediaLibrary) {
  const rows = Array.isArray(mediaLibrary) ? mediaLibrary : []
  const bg = rows.filter(
    (r) => String(r.type || '').toLowerCase() === 'background' && r.isActive !== false,
  )
  const v = bg.find(
    (r) =>
      String(r.mediaType || '').toLowerCase() === 'video' ||
      /\.(mp4|webm|mov|m4v)(\?|$)/i.test(String(r.url || '').split('?')[0]),
  )
  return v ? safeString(v.url) : ''
}

function pickActiveBackgroundImageFromLibrary(mediaLibrary) {
  const rows = Array.isArray(mediaLibrary) ? mediaLibrary : []
  const bg = rows.filter(
    (r) => String(r.type || '').toLowerCase() === 'background' && r.isActive !== false,
  )
  const img = bg.find(
    (r) =>
      String(r.mediaType || '').toLowerCase() === 'image' ||
      /\.(png|jpe?g|webp|gif|svg|avif)(\?|$)/i.test(String(r.url || '').split('?')[0]),
  )
  return img ? safeString(img.url) : ''
}

function urlFromOptionalS3Key(key) {
  const k = safeString(key)
  if (!k) return ''
  try {
    if (isS3CmsConfigured()) {
      return buildPublicS3HttpUrl(k)
    }
  } catch {
    /* fall through */
  }
  return buildPublicS3MediaUrl(k)
}

/**
 * Mongo + `cms_media_library` (S3 URLs) are source of truth; optional env keys fill gaps.
 * `CMS_DEFAULT_BACKGROUND_VIDEO_S3_KEY` / `CMS_DEFAULT_BACKGROUND_IMAGE_S3_KEY` = object keys (not hardcoded URLs).
 */
export async function resolveCmsBackgroundMedia(page, doc, mediaLibrary) {
  let video = ''
  let image = ''
  const bm = doc?.backgroundMedia && typeof doc.backgroundMedia === 'object' ? doc.backgroundMedia : {}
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

  const vk = safeString(process.env.CMS_DEFAULT_BACKGROUND_VIDEO_S3_KEY)
  const ik = safeString(process.env.CMS_DEFAULT_BACKGROUND_IMAGE_S3_KEY)
  if (!video && vk) video = urlFromOptionalS3Key(vk)
  if (!image && ik) image = urlFromOptionalS3Key(ik)

  return { video, image }
}
