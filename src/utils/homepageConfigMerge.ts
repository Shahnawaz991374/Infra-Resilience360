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

function mergeDefaultCardWithMongo(def: HomepageConfigCard, mongo: HomepageConfigCard | undefined) {
  if (!mongo) return { ...def }
  const out: HomepageConfigCard = { ...def }
  const skipEmptyOverwrite = ['title', 'icon', 'color', 'subtitle', 'textColor', 'backgroundImage'] as const
  for (const k of Object.keys(mongo) as (keyof HomepageConfigCard)[]) {
    if (k === 'id' || k === 'route') continue
    const v = mongo[k]
    if (v === undefined || v === null) continue
    if (
      typeof v === 'string' &&
      (skipEmptyOverwrite as readonly string[]).includes(k) &&
      !v.trim()
    ) {
      continue
    }
    ;(out as Record<string, unknown>)[k as string] = v as unknown
  }
  out.id = def.id
  out.route = def.route
  if (Object.prototype.hasOwnProperty.call(mongo, 'enabled')) {
    out.enabled = mongo.enabled !== false
  }
  return out
}

/**
 * Overlay CMS rows onto static defaults (same rules as server GET /api/homepage-config).
 */
export function mergeHomepageCardsWithDefaults(rawMongoCards: unknown): HomepageConfigCard[] {
  const d = staticDefaults as StaticFile
  const defaultCards = sanitizeCards(d.cards)
  const mongoCards = Array.isArray(rawMongoCards) ? sanitizeCards(rawMongoCards) : []

  const mongoById = new Map<string, HomepageConfigCard>()
  const mongoByRoute = new Map<string, HomepageConfigCard>()
  for (const c of mongoCards) {
    if (c.id && !mongoById.has(c.id)) mongoById.set(c.id, c)
    if (c.route && !mongoByRoute.has(c.route)) mongoByRoute.set(c.route, c)
  }

  const merged = defaultCards.map((def) => {
    const m = mongoById.get(def.id) || mongoByRoute.get(def.route)
    return mergeDefaultCardWithMongo(def, m)
  })

  const defaultIds = new Set(defaultCards.map((c) => c.id))
  const defaultRoutes = new Set(defaultCards.map((c) => c.route))
  for (const c of mongoCards) {
    if (defaultIds.has(c.id) || defaultRoutes.has(c.route)) continue
    merged.push(c)
  }
  return merged
}

/**
 * Mirrors server merge for GET /api/homepage-config when the API is unreachable.
 */
export function mergeHomepagePublicPayload(raw: Record<string, unknown> | null | undefined): HomepageConfigPayload {
  const d = staticDefaults as StaticFile
  const base = d
  const o = raw && typeof raw === 'object' ? raw : {}

  const cards = mergeHomepageCardsWithDefaults(o.cards)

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
