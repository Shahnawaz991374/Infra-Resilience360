/** Full HTTPS URLs pointing at S3/CloudFront (set in Vercel after upload). */

export type ProfilePromoUrls = {
  guideVideoUrl: string
  adImageUrl: string
}

export function getProfilePromoUrls(): ProfilePromoUrls {
  return {
    guideVideoUrl: String(import.meta.env.VITE_PROFILE_GUIDE_VIDEO_URL ?? '').trim(),
    adImageUrl: String(import.meta.env.VITE_PROFILE_AD_IMAGE_URL ?? '').trim(),
  }
}
