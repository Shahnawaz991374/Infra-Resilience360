/** Temporarily allow real navigation clicks after choosing "Navigate" in the edit panel. */
let bypassUntil = 0

export function allowAdminNavigationBypass(ms = 800): void {
  bypassUntil = Date.now() + Math.max(200, ms)
}

export function isAdminNavigationBypassActive(): boolean {
  return Date.now() < bypassUntil
}
