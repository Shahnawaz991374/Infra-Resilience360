interface ImportMetaEnv {
  readonly BASE_URL: string
  /** When "true", client treats builds as admin service (with /admin.html route). */
  readonly VITE_ADMIN_SERVICE_MODE?: string
  /** Deployed API origin (no trailing slash), e.g. https://api.example.execute-api.region.amazonaws.com */
  readonly VITE_API_BASE_URL?: string
  /** Alias for `VITE_API_BASE_URL` (either may be set in CI). */
  readonly VITE_API_URL?: string
  /** Must match server `ADMIN_API_KEY` for `/api/admin/*` requests. */
  readonly VITE_ADMIN_API_KEY?: string
  readonly [key: string]: string | undefined
}

interface ImportMeta {
  readonly env: ImportMetaEnv
  glob: (
    pattern: string | readonly string[],
    options?: {
      as?: string
      eager?: boolean
      import?: string
      query?: Record<string, string | number | boolean> | string
    }
  ) => Record<string, unknown>
}

declare module '*.css'

declare module '*.geojson?url' {
  const src: string
  export default src
}

declare module 'virtual:pwa-register' {
  export function registerSW(options?: {
    immediate?: boolean
    onNeedRefresh?: () => void
    onOfflineReady?: () => void
  }): (reloadPage?: boolean) => Promise<void>
}
