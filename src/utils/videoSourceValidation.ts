/**
 * Valid sources for HTML5 video playback (S3, CloudFront, signed URLs, or relative API media paths).
 */
export function isValidS3VideoSource(url: string): boolean {
  const u = String(url ?? '').trim()
  if (!u) return false
  if (u.includes('amazonaws.com') || u.includes('/api/media/s3/') || /x-amz-signature=/i.test(u)) return true
  try {
    const pathOnly = u.split(/[?#]/)[0]
    if (/\.(mp4|webm|mov|m4v)$/i.test(pathOnly)) return true
  } catch {
    /* ignore */
  }
  if (/^https?:\/\//i.test(u) && (/cloudfront\.net/i.test(u) || /\.s3[.-]/i.test(u))) return true
  return false
}

export function describeInvalidVideoSource(url: string): string {
  const u = String(url ?? '').trim()
  if (!u) return 'empty URL'
  const pathOnly = u.split(/[?#]/)[0]
  if (!/\.(mp4|webm|mov|m4v)$/i.test(pathOnly) && !u.includes('/api/media/s3/') && !/amazonaws\.com/i.test(u)) {
    return 'URL does not look like a video resource (expected .mp4/.webm/.mov, S3, or /api/media/s3/)'
  }
  return 'URL failed video source validation'
}
