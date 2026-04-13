type CapacitorBrowserPlugin = {
  open: (options: { url: string }) => Promise<void>
}

type CapacitorRuntime = {
  Plugins?: {
    Browser?: CapacitorBrowserPlugin
  }
}

declare global {
  interface Window {
    Capacitor?: CapacitorRuntime
  }
}

const DEFAULT_DISASTER_DASHBOARD_LOCAL_PATH = 'F:\\Resilience360\\Disaster Dashboard UX Flow\\index.html'
const DEFAULT_SMART_CONSTRUCTION_LOCAL_PATH = 'F:\\Resilience360\\Smart construction\\index.html'

const toFileUrl = (rawPath: string): string => {
  if (rawPath.startsWith('file://')) {
    return rawPath
  }

  const normalizedPath = rawPath.replace(/\\/g, '/')

  if (/^[A-Za-z]:\//.test(normalizedPath)) {
    return `file:///${encodeURI(normalizedPath)}`
  }

  if (normalizedPath.startsWith('/')) {
    return `file://${encodeURI(normalizedPath)}`
  }

  return `file://${encodeURI(`/${normalizedPath}`)}`
}

export const buildDisasterDashboardPortalCandidates = (): string[] => {
  const basePath = import.meta.env.BASE_URL
  const normalizedBasePath = basePath.endsWith('/') ? basePath : `${basePath}/`

  // Only same-origin paths under Vite base (e.g. /Resilience360/). Do not use leading "/"-only
  // paths: they resolve to the host root and load the wrong document (often the main SPA).
  const packagedCandidates = [`${normalizedBasePath}disaster-dashboard/index.html`]

  const localFileCandidates = [
    DEFAULT_DISASTER_DASHBOARD_LOCAL_PATH,
    'F:/Resilience360/Disaster Dashboard UX Flow/index.html',
  ].map(toFileUrl)

  return [...new Set([...packagedCandidates, ...localFileCandidates])]
}

export const buildSmartConstructionPortalCandidates = (): string[] => {
  const basePath = import.meta.env.BASE_URL
  const normalizedBasePath = basePath.endsWith('/') ? basePath : `${basePath}/`

  const packagedCandidates = [`${normalizedBasePath}smart-construction/index.html`]

  const localFileCandidates = [
    DEFAULT_SMART_CONSTRUCTION_LOCAL_PATH,
    'F:/Resilience360/Smart construction/index.html',
  ].map(toFileUrl)

  return [...new Set([...packagedCandidates, ...localFileCandidates])]
}

export const openInSystemBrowser = async (url: string): Promise<boolean> => {
  try {
    const capacitorBrowser = window.Capacitor?.Plugins?.Browser
    if (capacitorBrowser?.open) {
      await capacitorBrowser.open({ url })
      return true
    }
  } catch {
    // Fallback to window.open below.
  }

  const popup = window.open(url, '_blank', 'noopener,noreferrer')
  return Boolean(popup)
}
