interface ImportMetaEnv {
  readonly BASE_URL: string
  /** When "true", client treats builds as admin service (with /admin.html route). */
  readonly VITE_ADMIN_SERVICE_MODE?: string
  /** Primary: deployed API origin (no trailing slash), e.g. https://api.resilience360.com */
  readonly VITE_API_BASE_URL?: string
  /** Optional alias; prefer `VITE_API_BASE_URL` for new configs. */
  readonly VITE_API_URL?: string
  /** When "1" or "true", production builds default the API origin to the Capacitor HTTPS host (see `src/config/api.ts`). */
  readonly VITE_CAPACITOR?: string
  readonly VITE_ADMIN_API_KEY?: string
  /** Profile page (/profile): onboarding video and announcement image (S3/CloudFront HTTPS URLs). */
  readonly VITE_PROFILE_GUIDE_VIDEO_URL?: string
  readonly VITE_PROFILE_AD_IMAGE_URL?: string
  /** Optional wa.me / WhatsApp deeplink shown on Profile. */
  readonly VITE_WHATSAPP_ADMIN_URL?: string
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
