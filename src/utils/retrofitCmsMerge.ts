import staticDefaults from '../data/retrofitCmsStaticDefaults.json'
import type { RetrofitCmsPayload } from '../types/retrofitCms'

const safeString = (v: unknown) => String(v ?? '').trim()

function clamp01(v: unknown): number {
  const n = Number(v)
  if (!Number.isFinite(n)) return 1
  return Math.min(1, Math.max(0, n))
}

function mergeTextOverrides(base: Record<string, string>, incoming: Record<string, string>) {
  return { ...base, ...incoming }
}

/**
 * Mirrors server merge for GET /api/cms/retrofit when offline or parsing cached payloads.
 */
export function mergeRetrofitCmsPublicPayload(raw: Record<string, unknown> | null | undefined): RetrofitCmsPayload {
  const d = staticDefaults as unknown as RetrofitCmsPayload
  const o = raw && typeof raw === 'object' ? raw : {}

  const textOverrides = {
    en: mergeTextOverrides(
      (d.textOverrides?.en as Record<string, string>) || {},
      (o.textOverrides as { en?: Record<string, string> } | undefined)?.en || {},
    ),
    ur: mergeTextOverrides(
      (d.textOverrides?.ur as Record<string, string>) || {},
      (o.textOverrides as { ur?: Record<string, string> } | undefined)?.ur || {},
    ),
  }

  const gs = (o.globalStyles && typeof o.globalStyles === 'object' ? o.globalStyles : {}) as Record<string, unknown>
  const dg = d.globalStyles

  const globalStyles = {
    backgroundColor: safeString(gs.backgroundColor ?? dg.backgroundColor),
    backgroundImage: safeString(gs.backgroundImage ?? dg.backgroundImage),
    backgroundVideo: safeString(gs.backgroundVideo ?? dg.backgroundVideo),
    isVideoEnabled: Boolean(gs.isVideoEnabled ?? dg.isVideoEnabled),
    textColor: safeString(gs.textColor ?? dg.textColor),
    transparency: clamp01(gs.transparency !== undefined ? gs.transparency : dg.transparency),
  }

  const pages = Array.isArray(o.pages) && o.pages.length > 0 ? o.pages : d.pages

  return {
    type: 'retrofit_cms',
    section: 'retrofit',
    pages: pages as RetrofitCmsPayload['pages'],
    textOverrides,
    globalStyles,
    updatedAt:
      typeof o.updatedAt === 'string' && o.updatedAt ? o.updatedAt : new Date().toISOString(),
  }
}

/** Merge CMS string overrides onto base locale strings (flat object). Empty / whitespace = keep default. */
export function mergeRetrofitCopy<T extends Record<string, string>>(
  base: T,
  overrides?: Record<string, string> | null,
): T {
  if (!overrides || typeof overrides !== 'object') return base
  const next = { ...base }
  for (const [k, v] of Object.entries(overrides)) {
    if (v === undefined || v === null) continue
    if (String(v).trim() === '') continue
    if (Object.prototype.hasOwnProperty.call(next, k)) (next as Record<string, string>)[k] = String(v)
  }
  return next
}
