import { useEffect, useRef, useState } from 'react'
import { Download, Volume2 } from 'lucide-react'
import { DisasterMediaPlaybackRateSelect } from './DisasterMediaPlaybackRates'

const AUDIO_UNAVAILABLE = 'Audio unavailable'

type DisasterMediaAudioPlayerProps = {
  src: string
  title: string
}

export function DisasterMediaAudioPlayer({ src, title }: DisasterMediaAudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const [failed, setFailed] = useState(false)
  const [playbackRate, setPlaybackRate] = useState(1)

  useEffect(() => {
    setFailed(false)
  }, [src])

  useEffect(() => {
    const el = audioRef.current
    if (el) el.playbackRate = playbackRate
  }, [playbackRate])

  if (!src?.trim() || failed) {
    return (
      <div className="dd-media-fallback" role="status">
        <Volume2 className="dd-media-fallback__icon" aria-hidden />
        {AUDIO_UNAVAILABLE}
      </div>
    )
  }

  return (
    <div className="dd-media-audio">
      <audio
        ref={audioRef}
        className="dd-media-audio__el"
        src={src}
        controls
        preload="metadata"
        onError={() => setFailed(true)}
        aria-label={`${title} guidance audio`}
      />
      <div className="dd-media-audio__meta">
        <DisasterMediaPlaybackRateSelect
          id={`dd-audio-rate-${title.replace(/\s+/g, '-')}`}
          value={playbackRate}
          onChange={setPlaybackRate}
        />
        <a
          href={src}
          download
          className="dd-media-audio__download"
          rel="noopener noreferrer"
        >
          <Download className="w-4 h-4 shrink-0" aria-hidden />
          Download
        </a>
      </div>
    </div>
  )
}
