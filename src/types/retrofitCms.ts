export type RetrofitCmsPageRecord = {
  pageId: string
  order: number
  content: {
    texts: unknown[]
    images: Record<string, string>
    videos: Record<string, string>
    audios: Record<string, string>
    icons: Record<string, string>
  }
  styles: Record<string, unknown>
}

export type RetrofitCmsPayload = {
  type: string
  section: string
  pages: RetrofitCmsPageRecord[]
  textOverrides: { en: Record<string, string>; ur: Record<string, string> }
  globalStyles: {
    backgroundColor: string
    backgroundImage: string
    backgroundVideo: string
    isVideoEnabled: boolean
    textColor: string
    transparency: number
  }
  updatedAt: string
}
