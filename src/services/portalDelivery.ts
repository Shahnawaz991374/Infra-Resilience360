export function normalizeBaseUrl(raw: string): string {
  return String(raw || '').trim().replace(/\/+$/, '')
}

export function toPortalBaseWithSlash(raw: string): string {
  const base = normalizeBaseUrl(raw)
  return base ? `${base}/` : '/'
}

export function resolvePortalSourceRuntime({
  cmsSource,
  localPath,
  isCapacitorBuild,
  normalizedAppBase,
  mobilePortalBaseUrl,
  normalizePortalIframeSrc,
}: {
  cmsSource: string | undefined
  localPath: string
  isCapacitorBuild: boolean
  normalizedAppBase: string
  mobilePortalBaseUrl: string
  normalizePortalIframeSrc: (raw: string, normalizedAppBase: string) => string
}): string {
  if (!isCapacitorBuild) {
    return cmsSource ? normalizePortalIframeSrc(cmsSource, normalizedAppBase) : `${normalizedAppBase}${localPath}`
  }
  const source = String(cmsSource ?? '').trim()
  if (/^https?:\/\//i.test(source)) return source
  return `${toPortalBaseWithSlash(mobilePortalBaseUrl)}${localPath}`
}

export function buildDisasterDashboardCandidatesRuntime({
  fromCms,
  isCapacitorBuild,
  mobilePortalBaseUrl,
  buildPackagedCandidates,
}: {
  fromCms: string[]
  isCapacitorBuild: boolean
  mobilePortalBaseUrl: string
  buildPackagedCandidates: () => string[]
}): string[] {
  if (isCapacitorBuild) {
    const remoteDefault = `${toPortalBaseWithSlash(mobilePortalBaseUrl)}disaster-dashboard/index.html`
    const remoteCms = fromCms.filter((src) => /^https?:\/\//i.test(src))
    return [...new Set([remoteDefault, ...remoteCms])]
  }

  const packaged = buildPackagedCandidates()
  const merged = [...new Set([...packaged, ...fromCms])]
  return merged.length > 0 ? merged : packaged
}

