/**
 * Optional last-resort background URLs when Mongo/library/homepage leave fields empty.
 * Prefer setting real URLs in Mongo; use env for disaster-recovery / cold start only.
 */
const safe = (v) => String(v ?? '').trim()

/**
 * @returns {{ video: string, image: string }}
 */
export function defaultBackgroundMediaFromEnv() {
  const videoDirect = safe(process.env.DEFAULT_BG_VIDEO)
  const imageDirect = safe(process.env.DEFAULT_BG_IMAGE)
  const bucket = safe(process.env.S3_MEDIA_BUCKET || process.env.S3_BUCKET)
  const region = safe(process.env.AWS_REGION)
  const keyVideo = safe(process.env.DEFAULT_BG_VIDEO_S3_KEY) || 'resilience360/background/home.mp4'
  const keyImage = safe(process.env.DEFAULT_BG_IMAGE_S3_KEY) || 'resilience360/background/home.jpg'

  let video = videoDirect
  let image = imageDirect
  if (!video && bucket && region) {
    video = `https://${bucket}.s3.${region}.amazonaws.com/${keyVideo.replace(/^\/+/, '')}`
  }
  if (!image && bucket && region) {
    image = `https://${bucket}.s3.${region}.amazonaws.com/${keyImage.replace(/^\/+/, '')}`
  }
  return { video, image }
}

/** Fill `homepage_config`-style `backgroundVideo` / `backgroundImage` when still empty. */
export function applyEnvBackgroundToHomepageFields(payload) {
  const out = payload && typeof payload === 'object' ? { ...payload } : {}
  const { video, image } = defaultBackgroundMediaFromEnv()
  if (!safe(out.backgroundVideo) && video) out.backgroundVideo = video
  if (!safe(out.backgroundImage) && image) out.backgroundImage = image
  return out
}
