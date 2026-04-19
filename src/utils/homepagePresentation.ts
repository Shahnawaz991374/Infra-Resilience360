import type { CSSProperties } from 'react'
import type { HomepageConfigCard, HomepageConfigPayload } from '../types/homepageConfig'
import type { AppLocaleStrings } from '../i18n/appLocale'
import type { Language, SectionKey } from '../types/sectionKeys'
import type { RoleOption } from '../constants/homepageGrid'
import { homeSectionKeysByRole, isHomeSectionKey } from '../constants/homepageGrid'
import {
  HOMEPAGE_FIXED_CARD_ROUTE_ORDER,
  normalizeHomepageCardRoute,
} from './homepageConfigMerge'
import { finalizeRemoteMediaUrl, resolveSectionMediaUrl } from './sectionMediaUrl'

export type HomeCardRow = {
  key: SectionKey
  cardId?: string
  customTitle?: string
  customSubtitle?: string
  customColor?: string
  customIcon?: string
  customTextColor?: string
  customBgImage?: string
  transparency?: number
  cardSize?: 'small' | 'medium' | 'large'
  borderRadius?: number
  shadowEnabled?: boolean
}

export function computeHomePresentation(params: {
  homepageConfig: HomepageConfigPayload
  selectedRole: RoleOption
  language: Language
  t: AppLocaleStrings
  /** When false (user navigated into a section), shell hero/video styles are not applied. */
  isHomeView: boolean
}) {
  const { homepageConfig, selectedRole, language, t, isHomeView } = params

  const fixedOrder = HOMEPAGE_FIXED_CARD_ROUTE_ORDER as readonly string[]
  const fixedSet = new Set<string>(fixedOrder)
  const allowedKeys = homeSectionKeysByRole[selectedRole]
  const allowed = new Set(allowedKeys)

  /** Normalized CMS rows, then role filter: `allowedKeys.includes(route)` (+ fixed grid + enabled). */
  const normalizedCards: HomepageConfigCard[] = (homepageConfig.cards ?? []).map((c) => ({
    ...c,
    route: normalizeHomepageCardRoute(c.route) || String(c.route ?? '').trim(),
  }))
  const filteredByRole = normalizedCards.filter(
    (c) =>
      c.enabled !== false &&
      Boolean(c.route) &&
      allowed.has(c.route as SectionKey) &&
      fixedSet.has(c.route) &&
      isHomeSectionKey(c.route),
  )

  const cardByRoute = new Map<string, HomepageConfigCard>()
  for (const c of filteredByRole) {
    if (!cardByRoute.has(c.route)) cardByRoute.set(c.route, c)
  }

  const homeDynamicCards: HomepageConfigCard[] = []
  const homeCardRows: HomeCardRow[] = []

  for (const route of fixedOrder) {
    if (!allowed.has(route as SectionKey)) continue
    const c = cardByRoute.get(route)
    if (c && c.enabled === false) continue
    if (c) {
      homeDynamicCards.push(c)
      homeCardRows.push({
        key: c.route as SectionKey,
        cardId: c.id?.trim() || undefined,
        customTitle: c.title?.trim() || undefined,
        customSubtitle: (c.subtitle && String(c.subtitle).trim()) || undefined,
        customColor: c.color?.trim() || undefined,
        customIcon: c.icon?.trim() || undefined,
        customTextColor: c.textColor?.trim() || undefined,
        customBgImage: c.backgroundImage?.trim() || undefined,
        transparency: typeof c.transparency === 'number' ? c.transparency : 1,
        cardSize: c.size === 'small' || c.size === 'large' ? c.size : 'medium',
        borderRadius: typeof c.borderRadius === 'number' ? c.borderRadius : undefined,
        shadowEnabled: c.shadow !== false,
      })
    } else {
      homeCardRows.push({ key: route as SectionKey })
    }
  }

  const { backgroundImage, isVideoEnabled, backgroundVideo } = homepageConfig

  const homeShellMediaStyle: CSSProperties | undefined =
    !isHomeView ?
      undefined
    : isVideoEnabled && String(backgroundVideo || '').trim() ?
      { backgroundImage: 'none' }
    : (() => {
        const img = String(backgroundImage || '').trim()
        if (!img) return undefined
        const url = resolveSectionMediaUrl(img)
        const sep = url.includes('?') ? '&' : '?'
        const cv = homepageConfig.updatedAt ? `${sep}cv=${encodeURIComponent(homepageConfig.updatedAt)}` : ''
        const full = `${url}${cv}`
        return {
          backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0.28), rgba(0,0,0,0.12)), url("${full}")`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundAttachment: 'fixed',
          backgroundRepeat: 'no-repeat',
        }
      })()

  const homeVideoSrc =
    !isHomeView ?
      ''
    : homepageConfig?.isVideoEnabled ?
      (() => {
        const v = String(homepageConfig.backgroundVideo || '').trim()
        if (!v) return ''
        const ts = Date.parse(homepageConfig.updatedAt || '') || Date.now()
        return finalizeRemoteMediaUrl(resolveSectionMediaUrl(v), ts, homepageConfig.updatedAt)
      })()
    : ''

  const homeHeroColorStyle: CSSProperties | undefined =
    !isHomeView ?
      undefined
    : homepageConfig?.colors?.text ?
      { color: homepageConfig.colors.text }
    : undefined

  const homeHeroTitleDisplay = !isHomeView ?
      ''
    : (() => {
        const cms = homepageConfig.text?.title?.trim()
        if (cms) return cms
        return language === 'ur' ? t.heroTitle : homepageConfig.hero?.title?.trim() || t.heroTitle
      })()

  const homeHeroSubtitleDisplay = !isHomeView ?
      ''
    : (() => {
        const cms = homepageConfig.text?.subtitle?.trim()
        if (cms) return cms
        return language === 'ur' ? t.heroSubtitle : homepageConfig.hero?.subtitle?.trim() || t.heroSubtitle
      })()

  const homeShellThemeVars: CSSProperties | undefined = !isHomeView ?
      undefined
    : (() => {
        const p = homepageConfig.colors?.primary?.trim()
        const s = homepageConfig.colors?.secondary?.trim()
        if (!p && !s) return undefined
        return {
          ['--home-primary' as string]: p || '#005f73',
          ['--home-secondary' as string]: s || '#0a9396',
        }
      })()

  return {
    homeDynamicCards,
    homeCardRows,
    homeShellMediaStyle,
    homeVideoSrc,
    homeHeroColorStyle,
    homeHeroTitleDisplay,
    homeHeroSubtitleDisplay,
    homeShellThemeVars,
  }
}
