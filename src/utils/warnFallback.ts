export function warnFallback(section: string, detail?: string): void {
  const suffix = detail ? ` (${detail})` : ''
  console.warn(`⚠️ Using fallback data for: ${section}${suffix}`)
}

