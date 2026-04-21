import { resolveCmsFirst } from './cmsReadAdapter'

export type GlobalShellConfig = {
  logoUrl: string
  adminTitle: string
  adminNavigationModeLabel: string
  adminEditModeLabel: string
  adminSyncLabel: string
}

const defaults: GlobalShellConfig = {
  logoUrl: '/NDMA-logo.png',
  adminTitle: 'Resilience360 Admin',
  adminNavigationModeLabel: 'Navigation mode',
  adminEditModeLabel: 'Edit mode',
  adminSyncLabel: 'Sync',
}

export async function fetchGlobalShellConfig(): Promise<GlobalShellConfig> {
  return resolveCmsFirst(
    'globalShell',
    defaults,
    (doc) => {
      const logo = doc.elements?.find((e) => e.meta?.matchedId === 'brand-logo')
      const labels = doc.elements?.find((e) => e.meta?.matchedId === 'admin-shell-labels')
      const labelBag = (labels?.content?.labels as Record<string, unknown> | undefined) ?? {}
      return {
        logoUrl: String((logo?.media?.image as string) || defaults.logoUrl),
        adminTitle: String(labelBag.title || defaults.adminTitle),
        adminNavigationModeLabel: String(labelBag.navigationMode || defaults.adminNavigationModeLabel),
        adminEditModeLabel: String(labelBag.editMode || defaults.adminEditModeLabel),
        adminSyncLabel: String(labelBag.sync || defaults.adminSyncLabel),
      }
    },
    'global-shell-config',
  )
}

