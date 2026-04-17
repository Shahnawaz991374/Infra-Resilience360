import staticDefaults from '../data/homepageStaticDefaults.json'
import type { HomepageConfigCard, HomepageConfigPayload } from '../types/homepageConfig'

type StaticFile = typeof staticDefaults

const safeString = (v: unknown) => String(v ?? '').trim()

function clamp01(v: unknown): number {
  const n = Number(v)
  if (!Number.isFinite(n)) return 1
  return Math.min(1, Math.max(0, n))
}

function normCardSize(v: unknown): 'small' | 'medium' | 'large' {
  const s = safeString(v).toLowerCase()
  if (s === 'small' || s === 'sm') return 'small'
  if (s === 'large' || s === 'lg') return 'large'
  return 'medium'
}

function clampRadius(v: unknown): number | undefined {
  const n = Number(v)
  if (!Number.isFinite(n) || n <= 0) return undefined
  return Math.min(48, Math.max(1, Math.round(n)))
}

function sanitizeCards(incoming: unknown) {
  if (!Array.isArray(incoming)) return []
  return incoming
    .map((c: Record<string, unknown>) => {
      const route = safeString(c?.route)
      const br = clampRadius(c?.borderRadius)
      const row: HomepageConfigCard = {
        id: safeString(c?.id) || route,
        title: safeString(c?.title),
        color: safeString(c?.color),
        icon: safeString(c?.icon),
        route,
        subtitle: safeString(c?.subtitle),
        textColor: safeString(c?.textColor),
        backgroundImage: safeString(c?.backgroundImage),
        transparency: clamp01(c?.transparency),
        size: normCardSize(c?.size),
        shadow: c?.shadow === false ? false : true,
        enabled: c?.enabled !== false,
      }
      if (br !== undefined) row.borderRadius = br
      return row
    })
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
  const snap = base.staticSnapshot || { heroTitle: '', heroSubtitle: '' }

  const titleDb = text.title !== undefined ? safeString(text.title) : ''
  const subtitleDb = text.subtitle !== undefined ? safeString(text.subtitle) : ''

  const hero = {
    title: titleDb || safeString(snap.heroTitle) || '',
    subtitle: subtitleDb || safeString(snap.heroSubtitle) || '',
  }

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
      title: titleDb,
      subtitle: subtitleDb,
    },
    hero,
    cards,
    updatedAt:
      typeof o.updatedAt === 'string' && o.updatedAt
        ? o.updatedAt
        : new Date().toISOString(),
    staticSnapshot: base.staticSnapshot,
  }
}
