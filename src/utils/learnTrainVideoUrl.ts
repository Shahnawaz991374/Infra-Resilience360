/** Learn catalog `video.url` must map to the S3 proxy path `/api/media/s3/...`. */

export function stripMediaUrlQueryAndHash(url: string | undefined): string {
  return String(url ?? '').trim().split('#')[0].split('?')[0]
}

export function isLearnTrainCatalogVideoUrl(url: string | undefined): boolean {
  const base = stripMediaUrlQueryAndHash(url)
  if (!base) return false
  if (base.startsWith('/api/media/s3/')) return true
  try {
    return new URL(base).pathname.startsWith('/api/media/s3/')
  } catch {
    return false
  }
}
