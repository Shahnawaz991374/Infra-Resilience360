import type { CmsMediaLibraryItem } from './cmsMedia'

export type HomepageConfigCard = {
  id: string
  title: string
  /** Card background color (hex/CSS); mirrors CMS “background color”. */
  color: string
  icon: string
  route: string
  /** Per-card subtitle; empty uses i18n `homeCards[route].subtitle`. */
  subtitle: string
  /** Optional title + subtitle color. */
  textColor: string
  /** Optional full-bleed card background image URL. */
  backgroundImage: string
  /** 0–1; applied when `color` is a solid hex. */
  transparency: number
  /** Visual scale in the home grid. */
  size: 'small' | 'medium' | 'large'
  /** Custom corner radius in px (omit for default). */
  borderRadius?: number
  /** When false, drop default card shadow. */
  shadow: boolean
  enabled: boolean
}

export type HomepageConfigPayload = {
  type: string
  backgroundImage: string
  backgroundVideo: string
  isVideoEnabled: boolean
  colors: { primary: string; secondary: string; text: string }
  /** Raw CMS fields (may be empty to mean “use i18n” for title/subtitle). */
  text: { title: string; subtitle: string }
  /** Resolved hero strings (snapshot fallback when `text` is empty). */
  hero: { title: string; subtitle: string }
  cards: HomepageConfigCard[]
  updatedAt: string
  staticSnapshot?: { heroTitle: string; heroSubtitle: string }
  /** S3 assets registered for section `homepage` (Mongo media library). */
  mediaLibrary?: CmsMediaLibraryItem[]
}
