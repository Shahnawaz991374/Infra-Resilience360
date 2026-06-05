import { useEffect, useRef, useState } from 'react'
import { Video, Volume2 } from 'lucide-react'
import { useMediaCandidates } from '../hooks/useMediaCandidates'
import { DisasterMediaPlaybackRateSelect } from './DisasterMediaPlaybackRates'
import { DisasterMediaSkeleton } from './DisasterMediaSkeleton'

type DisasterMediaVideoPlayerProps = {
  candidates: string[]
  poster?: string
  title: string
}

export function DisasterMediaVideoPlayer({ candidates, poster, title }: DisasterMediaVideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const { src, loaded, failed, pending, onLoad, onError } = useMediaCandidates(candidates)
  const [playbackRate, setPlaybackRate] = useState(1)
  const [volume, setVolume] = useState(1)

  useEffect(() => {
    const el = videoRef.current
    if (el) el.playbackRate = playbackRate
  }, [playbackRate, src])

  useEffect(() => {
    const el = videoRef.current
    if (el) el.volume = volume
  }, [volume, src])

  if (failed) {
    return (
      <div className="dd-media-fallback dd-media-fallback--glass" role="status">
        <Video className="dd-media-fallback__icon" aria-hidden />
        <span>Guidance video will be published soon</span>
      </div>
    )
  }

  return (
    <div className="dd-glass-media-card dd-media-video">
      {pending ? <DisasterMediaSkeleton variant="video" className="dd-skeleton--fill" /> : null}
      {src ? (
        <video
          key={src}
          ref={videoRef}
          className={`dd-media-video__el${loaded ? ' is-loaded' : ''}`}
          src={src}
          poster={poster}
          controls
          playsInline
          preload="metadata"
          onLoadedData={onLoad}
          onError={onError}
          aria-label={`${title} guidance video`}
        />
      ) : null}
      <div className="dd-media-controls-row">
        <DisasterMediaPlaybackRateSelect
          id={`dd-video-rate-${title.replace(/\s+/g, '-')}`}
          value={playbackRate}
          onChange={setPlaybackRate}
        />
        <label className="dd-media-volume">
          <Volume2 className="w-4 h-4 shrink-0" aria-hidden />
          <span className="sr-only">Volume</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
          />
        </label>
      </div>
    </div>
  )
}
