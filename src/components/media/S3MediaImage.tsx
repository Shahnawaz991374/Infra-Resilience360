import { useEffect, useMemo, useState, type ImgHTMLAttributes } from 'react'
import {
  MEDIA_UNAVAILABLE_MESSAGE,
  resolveContentMediaCandidates,
  type MediaLike,
} from '../../utils/contentMediaResolver'
import './mediaLoading.css'

export type S3MediaImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & {
  media?: string | MediaLike | null
  apiBaseHint?: string
  wrapperClassName?: string
}

export function S3MediaImage({
  media,
  apiBaseHint,
  wrapperClassName = '',
  className = '',
  alt = '',
  onError,
  onLoad,
  ...rest
}: S3MediaImageProps) {
  const candidates = useMemo(
    () => resolveContentMediaCandidates(media, { apiBaseHint, includePlaceholder: true }),
    [media, apiBaseHint],
  )
  const [index, setIndex] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setIndex(0)
    setLoaded(false)
    setFailed(false)
  }, [candidates.join('|')])

  const src = candidates[index] ?? ''

  if (failed || !src) {
    return (
      <div className={`s3-media-unavailable ${wrapperClassName}`.trim()} role="status">
        {MEDIA_UNAVAILABLE_MESSAGE}
      </div>
    )
  }

  return (
    <div className={`s3-media-wrap ${wrapperClassName}`.trim()}>
      {!loaded ? <div className="s3-media-skeleton" aria-hidden="true" /> : null}
      <img
        {...rest}
        src={src}
        alt={alt}
        className={`s3-media-img ${loaded ? 'is-loaded' : 'is-loading'} ${className}`.trim()}
        onLoad={(e) => {
          setLoaded(true)
          onLoad?.(e)
        }}
        onError={(e) => {
          if (index + 1 < candidates.length) {
            setIndex((i) => i + 1)
            setLoaded(false)
            return
          }
          setFailed(true)
          onError?.(e)
        }}
      />
    </div>
  )
}
