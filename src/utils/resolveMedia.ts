type MediaLike = {
  url?: string | null
  s3Key?: string | null
}

export function resolveMedia(item?: MediaLike | null, fallback = ''): string {
  const url = String(item?.url ?? '').trim()
  if (url) return url
  return fallback || ''
}

