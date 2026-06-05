import { memo, useLayoutEffect, useMemo } from 'react'
import { Film, ImageIcon, Volume2 } from 'lucide-react'
import { disasterDashboardGuidanceMedia, preloadDisasterMedia } from '@/config/disasterDashboardMedia'
import { DisasterMediaAudioPlayer } from './DisasterMediaAudioPlayer'
import { DisasterMediaImageViewer } from './DisasterMediaImageViewer'
import { DisasterMediaVideoPlayer } from './DisasterMediaVideoPlayer'

type DisasterGuidanceMultimediaProps = {
  disasterId: string
  disasterName: string
}

export const DisasterGuidanceMultimedia = memo(function DisasterGuidanceMultimedia({
  disasterId,
  disasterName,
}: DisasterGuidanceMultimediaProps) {
  const media = useMemo(() => disasterDashboardGuidanceMedia(disasterId), [disasterId])
  const poster = media.imageCandidates[0] ?? ''

  useLayoutEffect(() => {
    preloadDisasterMedia(disasterId)
  }, [disasterId])

  return (
    <section className="dd-section dd-section--multimedia dd-animate-in" aria-labelledby="dd-multimedia-heading">
      <header className="dd-section__head">
        <div className="dd-section__icon dd-section__icon--indigo">
          <Film className="w-5 h-5" aria-hidden />
        </div>
        <div>
          <h2 id="dd-multimedia-heading" className="dd-section__title">
            Multimedia Guidance
          </h2>
          <p className="dd-section__subtitle">Direct NDMA S3 media — image, video, and audio briefings</p>
        </div>
      </header>

      <div className="dd-multimedia-grid">
        <article className="dd-glass-panel dd-multimedia-tile dd-multimedia-tile--image">
          <h3 className="dd-multimedia-tile__label">
            <ImageIcon className="w-4 h-4" aria-hidden />
            Guidance image
          </h3>
          <DisasterMediaImageViewer candidates={media.imageCandidates} alt={`${disasterName} guidance`} />
        </article>

        <article className="dd-glass-panel dd-multimedia-tile dd-multimedia-tile--video">
          <h3 className="dd-multimedia-tile__label">
            <Film className="w-4 h-4" aria-hidden />
            Guidance video
          </h3>
          <DisasterMediaVideoPlayer candidates={media.videoCandidates} poster={poster} title={disasterName} />
        </article>

        <article className="dd-glass-panel dd-multimedia-tile dd-multimedia-tile--audio dd-multimedia-tile--full">
          <h3 className="dd-multimedia-tile__label">
            <Volume2 className="w-4 h-4" aria-hidden />
            Guidance audio
          </h3>
          <DisasterMediaAudioPlayer candidates={media.audioCandidates} title={disasterName} />
        </article>
      </div>
    </section>
  )
})
