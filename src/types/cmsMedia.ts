/** Row from Mongo `cms_media_library` (S3-backed assets indexed per section). */
export type CmsMediaLibraryItem = {
  id: string
  url: string
  type: 'image' | 'video' | 'pdf' | 'audio' | 'other' | 'background'
  mediaType?: 'image' | 'video' | 'audio' | 'pdf' | 'other'
  section: string
  s3Key: string
  contentType?: string
  /** Learn card id slug (e.g. `flood-barriers`) when keyed under learn-and-train/{folder}/… */
  folder?: string
  /** Learn card id for CMS-priority mapping (same as folder for video rows when set). */
  matchedId?: string
  /** Original filename for strict UI catalog matching */
  fileName?: string
  /** Optional display title from Mongo (smart match against catalog title). */
  title?: string
  /** Optional stable key when `matchedId` is absent (e.g. card id). */
  externalKey?: string
  createdAt: string | null
  updatedAt?: string | null
  isActive?: boolean
  source?: string
}
