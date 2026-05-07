import { getCmsMappedSection } from './cmsReadAdapter'
import { warnFallback } from '../utils/warnFallback'

export type GlobalShellConfig = {
  logoUrl: string
  adminTitle: string
  adminNavigationModeLabel: string
  adminEditModeLabel: string
  adminSyncLabel: string
}

export const DEFAULT_SHELL_LOGO_URL =
  'https://pak-population-data.s3.eu-north-1.amazonaws.com/universal-cms/homepage/shell/ndma-logo.png'

/** Primary app mark / favicon source (S3 universal-cms homepage). */
export const APP_BRAND_ICON_URL =
  'https://pak-population-data.s3.eu-north-1.amazonaws.com/universal-cms/homepage/shell/icon%20of%20application.png'

const LOCAL_APP_BRAND_ICON_FALLBACK = `${import.meta.env.BASE_URL}icons/icon.svg`

/** Ordered fallbacks for app icon keys used across older/newer uploads. */
export const APP_BRAND_ICON_URL_CANDIDATES = [
  APP_BRAND_ICON_URL,
  'https://pak-population-data.s3.eu-north-1.amazonaws.com/universal-cms/homepage/shell/Icon%20of%20application.png',
  'https://pak-population-data.s3.eu-north-1.amazonaws.com/universal-cms/homepage/icon%20of%20application.png',
  'https://pak-population-data.s3.eu-north-1.amazonaws.com/universal-cms/homepage/Icon%20of%20application.png',
  'https://pak-population-data.s3.eu-north-1.amazonaws.com/universal-cms/homepage/icon-of-application.png',
  'https://pak-population-data.s3.eu-north-1.amazonaws.com/universal-cms/homepage/shell/icon-of-application.png',
  LOCAL_APP_BRAND_ICON_FALLBACK,
] as const

const defaults: GlobalShellConfig = {
  logoUrl: DEFAULT_SHELL_LOGO_URL,
  adminTitle: 'Resilience360 Admin',
  adminNavigationModeLabel: 'Navigation mode',
  adminEditModeLabel: 'Edit mode',
  adminSyncLabel: 'Sync',
}

const LS_KEY = 'r360-global-shell-config'

function safeString(v: unknown): string {
  return String(v ?? '').trim()
}

function selectShellFromMappedDoc(doc: {
  defaults?: Record<string, unknown>
  elements?: Array<{
    meta?: { matchedId?: string }
    content?: Record<string, unknown>
    media?: Record<string, unknown>
  }>
}): Record<string, unknown> {
  const fromDefaults =
    doc.defaults && typeof doc.defaults === 'object' ? (doc.defaults as Record<string, unknown>) : null
  if (fromDefaults) return fromDefaults

  const logo = doc.elements?.find((e) => e.meta?.matchedId === 'brand-logo')
  const labels = doc.elements?.find((e) => e.meta?.matchedId === 'admin-shell-labels')
  const labelBag = (labels?.content?.labels as Record<string, unknown> | undefined) ?? {}
  return {
    logoUrl: logo?.media?.image,
    adminTitle: labelBag.title,
    adminNavigationModeLabel: labelBag.navigationMode,
    adminEditModeLabel: labelBag.editMode,
    adminSyncLabel: labelBag.sync,
  }
}

function normalizeGlobalShellFromCms(raw: Record<string, unknown>): GlobalShellConfig {
  return {
    logoUrl: safeString(raw.logoUrl),
    adminTitle: safeString(raw.adminTitle),
    adminNavigationModeLabel: safeString(raw.adminNavigationModeLabel),
    adminEditModeLabel: safeString(raw.adminEditModeLabel),
    adminSyncLabel: safeString(raw.adminSyncLabel),
  }
}

export function validateGlobalShellForCmsPriority(raw: Record<string, unknown>): boolean {
  if (!raw || typeof raw !== 'object') return false
  return (
    safeString(raw.logoUrl).length > 0 &&
    safeString(raw.adminTitle).length > 0 &&
    safeString(raw.adminNavigationModeLabel).length > 0 &&
    safeString(raw.adminEditModeLabel).length > 0 &&
    safeString(raw.adminSyncLabel).length > 0
  )
}

export async function fetchGlobalShellConfig(): Promise<GlobalShellConfig> {
  let cachedRaw: Record<string, unknown> | null = null
  const doc = await getCmsMappedSection('globalShell')
  const rawFromMapping = doc ? selectShellFromMappedDoc(doc) : null

  try {
    const cached = localStorage.getItem(LS_KEY)
    if (cached) {
      const parsed = JSON.parse(cached) as Record<string, unknown>
      if (validateGlobalShellForCmsPriority(parsed)) {
        cachedRaw = parsed
      }
    }
  } catch {
    /* ignore */
  }

  if (!rawFromMapping || !validateGlobalShellForCmsPriority(rawFromMapping)) {
    warnFallback('globalShell', cachedRaw ? 'cached' : 'defaults')
  }

  const merged = {
    ...defaults,
    ...(cachedRaw ? normalizeGlobalShellFromCms(cachedRaw) : {}),
    ...(rawFromMapping && validateGlobalShellForCmsPriority(rawFromMapping) ? normalizeGlobalShellFromCms(rawFromMapping) : {}),
  }

  if (rawFromMapping && validateGlobalShellForCmsPriority(rawFromMapping)) {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(rawFromMapping))
    } catch {
      /* ignore */
    }
  }

  return merged
}

