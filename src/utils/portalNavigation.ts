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

export const buildDisasterDashboardPortalCandidates = (): string[] => {
  const basePath = import.meta.env.BASE_URL
  const normalizedBasePath = basePath.endsWith('/') ? basePath : `${basePath}/`

  // Only same-origin paths under Vite base (e.g. /Resilience360/). Do not use leading "/"-only
  // paths: they resolve to the host root and load the wrong document (often the main SPA).
  // Production uses the in-app React portal (`DisasterDashboardPage`); this list supports legacy iframe fallbacks.
  return [`${normalizedBasePath}disaster-dashboard/index.html`]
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
