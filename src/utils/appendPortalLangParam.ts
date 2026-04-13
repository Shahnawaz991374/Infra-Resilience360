/**
 * Appends `lang=en|ur` to same-origin portal URLs so embedded static apps can
 * read the selected language. Skips `file:` URLs (local dev fallbacks).
 */
export function appendPortalLangParam(url: string, language: 'en' | 'ur'): string {
  if (!url || url.startsWith('file:')) return url
  const lang = language === 'ur' ? 'ur' : 'en'
  try {
    const base = typeof window !== 'undefined' ? window.location.href : 'http://localhost/'
    const resolved = new URL(url, base)
    resolved.searchParams.set('lang', lang)
    if (/^https?:\/\//i.test(url)) {
      return resolved.href
    }
    return resolved.pathname + resolved.search + resolved.hash
  } catch {
    const sep = url.includes('?') ? '&' : '?'
    return `${url}${sep}lang=${encodeURIComponent(lang)}`
  }
}
