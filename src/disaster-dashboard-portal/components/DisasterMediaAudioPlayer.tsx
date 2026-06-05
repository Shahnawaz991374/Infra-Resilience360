import { useEffect, useRef, useState } from 'react'
import { Download, Volume2 } from 'lucide-react'
import { useMediaCandidates } from '../hooks/useMediaCandidates'
import { DisasterMediaPlaybackRateSelect } from './DisasterMediaPlaybackRates'
import { DisasterMediaSkeleton } from './DisasterMediaSkeleton'

type DisasterMediaAudioPlayerProps = {
  candidates: string[]
  title: string
}

export function DisasterMediaAudioPlayer({ candidates, title }: DisasterMediaAudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const { src, loaded, failed, pending, onLoad, onError } = useMediaCandidates(candidates)
  const [playbackRate, setPlaybackRate] = useState(1)
  const [volume, setVolume] = useState(1)

  useEffect(() => {
    const el = audioRef.current
    if (el) el.playbackRate = playbackRate
  }, [playbackRate, src])

  useEffect(() => {
    const el = audioRef.current
    if (el) el.volume = volume
  }, [volume, src])

  if (failed) {
    return (
      <div className="dd-media-fallback dd-media-fallback--glass" role="status">
        <Volume2 className="dd-media-fallback__icon" aria-hidden />
        <span>Guidance audio will be published soon</span>
      </div>
    )
  }

  return (
    <div className="dd-glass-media-card dd-media-audio">
      {pending ? <DisasterMediaSkeleton variant="audio" className="dd-skeleton--fill" /> : null}
      {src ? (
        <audio
          key={src}
          ref={audioRef}
          className={`dd-media-audio__el${loaded ? ' is-loaded' : ''}`}
          src={src}
          controls
          preload="metadata"
          onLoadedData={onLoad}
          onError={onError}
          aria-label={`${title} guidance audio`}
        />
      ) : null}
      <div className="dd-media-controls-row">
        <DisasterMediaPlaybackRateSelect
          id={`dd-audio-rate-${title.replace(/\s+/g, '-')}`}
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
        {src && loaded ? (
          <a href={src} download className="dd-media-audio__download" rel="noopener noreferrer">
            <Download className="w-4 h-4 shrink-0" aria-hidden />
            Download
          </a>
        ) : null}
      </div>
    </div>
  )
}
