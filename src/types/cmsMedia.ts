/** Row from Mongo `cms_media_library` (S3-backed assets indexed per section). */
export type CmsMediaLibraryItem = {
  id: string
  url: string
  type: 'image' | 'video' | 'pdf' | 'audio' | 'other' | 'background'
  mediaType?: 'image' | 'video' | 'audio' | 'pdf' | 'other'
  section: string
  s3Key: string
  createdAt: string | null
  updatedAt?: string | null
  isActive?: boolean
  source?: string
}
