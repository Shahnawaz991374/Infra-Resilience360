import { Capacitor } from '@capacitor/core'

/** True when running inside a Capacitor native shell (Android/iOS). */
export function isCapacitorNativeRuntime(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return Capacitor.isNativePlatform() === true
  } catch {
    return false
  }
}
