export const fixApiUrl = (url?: string | null): string | undefined => {
  if (!url) return url ?? undefined
  if (url.startsWith('http')) return url

  const base = import.meta.env.VITE_API_URL

  if (!base) {
    console.error('VITE_API_URL is missing')
    return url
  }

  return `${String(base).replace(/\/+$/, '')}${url.startsWith('/') ? url : `/${url}`}`
}

