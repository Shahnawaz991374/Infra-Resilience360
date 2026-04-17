export type HomepageConfigCard = {
  id: string
  title: string
  color: string
  icon: string
  route: string
  /** 0–1; applied when `color` is a solid hex. */
  transparency: number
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
}
