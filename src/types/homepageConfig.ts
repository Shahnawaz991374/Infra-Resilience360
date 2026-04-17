export type HomepageConfigCard = {
  title: string
  color: string
  icon: string
  route: string
  enabled: boolean
}

export type HomepageConfigPayload = {
  type: string
  backgroundImage: string
  backgroundVideo: string
  isVideoEnabled: boolean
  colors: { primary: string; secondary: string; text: string }
  text: { title: string; subtitle: string }
  cards: HomepageConfigCard[]
  updatedAt: string
  staticSnapshot?: { heroTitle: string; heroSubtitle: string }
}
