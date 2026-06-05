import { useEffect, useRef, useState } from 'react'
import { Video } from 'lucide-react'
import { DisasterMediaPlaybackRateSelect } from './DisasterMediaPlaybackRates'

const VIDEO_UNAVAILABLE = 'Video unavailable'

type DisasterMediaVideoPlayerProps = {
  src: string
  poster?: string
  title: string
}

export function DisasterMediaVideoPlayer({ src, poster, title }: DisasterMediaVideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [failed, setFailed] = useState(false)
  const [playbackRate, setPlaybackRate] = useState(1)

  useEffect(() => {
    setFailed(false)
  }, [src])

  useEffect(() => {
    const el = videoRef.current
    if (el) el.playbackRate = playbackRate
  }, [playbackRate])

  if (!src?.trim() || failed) {
    return (
      <div className="dd-media-fallback" role="status">
        <Video className="dd-media-fallback__icon" aria-hidden />
        {VIDEO_UNAVAILABLE}
      </div>
    )
  }

  return (
    <div className="dd-media-video">
      <video
        ref={videoRef}
        className="dd-media-video__el"
        src={src}
        poster={poster}
        controls
        playsInline
        preload="metadata"
        onError={() => setFailed(true)}
        aria-label={`${title} guidance video`}
      />
      <DisasterMediaPlaybackRateSelect
        id={`dd-video-rate-${title.replace(/\s+/g, '-')}`}
        value={playbackRate}
        onChange={setPlaybackRate}
      />
    </div>
  )
}
