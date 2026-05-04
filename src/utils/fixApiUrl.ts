export const fixApiUrl = (url?: string | null): string | undefined => {
  if (!url) return url ?? undefined
  if (url.startsWith('http')) return url

  const base = String(import.meta.env.VITE_API_BASE_URL ?? import.meta.env.VITE_API_URL ?? '').trim()

  if (!base) {
    return url.startsWith('/') ? url : `/${url}`
  }

  return `${String(base).replace(/\/+$/, '')}${url.startsWith('/') ? url : `/${url}`}`
}

