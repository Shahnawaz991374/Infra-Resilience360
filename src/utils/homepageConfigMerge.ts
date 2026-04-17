import staticDefaults from '../data/homepageStaticDefaults.json'
import type { HomepageConfigPayload } from '../types/homepageConfig'

type StaticFile = typeof staticDefaults

const safeString = (v: unknown) => String(v ?? '').trim()

function sanitizeCards(incoming: unknown) {
  if (!Array.isArray(incoming)) return []
  return incoming
    .map((c: Record<string, unknown>) => ({
      title: safeString(c?.title),
      color: safeString(c?.color),
      icon: safeString(c?.icon),
      route: safeString(c?.route),
      enabled: c?.enabled !== false,
    }))
    .filter((c: { route: string }) => c.route.length > 0)
}

/**
 * Mirrors server merge for GET /api/homepage-config when the API is unreachable.
 */
export function mergeHomepagePublicPayload(raw: Record<string, unknown> | null | undefined): HomepageConfigPayload {
  const d = staticDefaults as StaticFile
  const base = d
  const o = raw && typeof raw === 'object' ? raw : {}

  const cards =
    Array.isArray(o.cards) && o.cards.length > 0 ? sanitizeCards(o.cards) : sanitizeCards(base.cards)

  const colors = (o.colors && typeof o.colors === 'object' ? o.colors : {}) as Record<string, unknown>
  const text = (o.text && typeof o.text === 'object' ? o.text : {}) as Record<string, unknown>

  return {
    type: 'homepage_config',
    backgroundImage: safeString(o.backgroundImage) || base.backgroundImage,
    backgroundVideo: safeString(o.backgroundVideo),
    isVideoEnabled: Boolean(o.isVideoEnabled),
    colors: {
      primary: safeString(colors.primary) || base.colors.primary,
      secondary: safeString(colors.secondary) || base.colors.secondary,
      text: colors.text !== undefined && colors.text !== null ? safeString(colors.text) : base.colors.text,
    },
    text: {
      title: text.title !== undefined ? safeString(text.title) : '',
      subtitle: text.subtitle !== undefined ? safeString(text.subtitle) : '',
    },
    cards,
    updatedAt:
      typeof o.updatedAt === 'string' && o.updatedAt
        ? o.updatedAt
        : new Date().toISOString(),
    staticSnapshot: base.staticSnapshot,
  }
}
