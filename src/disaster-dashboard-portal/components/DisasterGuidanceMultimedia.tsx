import { Film, ImageIcon, Volume2 } from 'lucide-react'
import { disasterDashboardGuidanceMedia } from '@/config/disasterDashboardMedia'
import { DisasterMediaAudioPlayer } from './DisasterMediaAudioPlayer'
import { DisasterMediaImageViewer } from './DisasterMediaImageViewer'
import { DisasterMediaVideoPlayer } from './DisasterMediaVideoPlayer'

type DisasterGuidanceMultimediaProps = {
  disasterId: string
  disasterName: string
}

export function DisasterGuidanceMultimedia({ disasterId, disasterName }: DisasterGuidanceMultimediaProps) {
  const media = disasterDashboardGuidanceMedia(disasterId)

  return (
    <div className="border-t pt-6 dd-multimedia">
      <div className="flex items-center gap-3 mb-5">
        <div className="bg-indigo-100 p-2 rounded-lg shrink-0">
          <Film className="w-5 h-5 text-indigo-600" />
        </div>
        <h3 className="font-semibold text-gray-900">Multimedia Guidance</h3>
      </div>

      <div className="space-y-8">
        <section>
          <h4 className="dd-multimedia__label">
            <ImageIcon className="w-4 h-4 shrink-0" aria-hidden />
            Guidance image
          </h4>
          <DisasterMediaImageViewer src={media.imageUrl} alt={`${disasterName} guidance`} />
        </section>

        <section>
          <h4 className="dd-multimedia__label">
            <Film className="w-4 h-4 shrink-0" aria-hidden />
            Guidance video
          </h4>
          <DisasterMediaVideoPlayer
            src={media.videoUrl}
            poster={media.imageUrl}
            title={disasterName}
          />
        </section>

        <section>
          <h4 className="dd-multimedia__label">
            <Volume2 className="w-4 h-4 shrink-0" aria-hidden />
            Guidance audio
          </h4>
          <DisasterMediaAudioPlayer src={media.audioUrl} title={disasterName} />
        </section>
      </div>
    </div>
  )
}
