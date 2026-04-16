import { useEffect, useMemo, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { useDisasterDashboardStrings } from '../../i18n/disasterDashboardStrings';
import {
  getGuidanceAudioCandidates,
  getGuidanceVideoCandidates,
  loadDisasterDashboardMediaFromApi,
  toWebSafeUrl
} from '../../utils/guidanceVideoUrls';

type DisasterGuidanceMediaProps = {
  disasterId: string;
  disasterName: string;
};

const imageModules = import.meta.glob('../../../view guidance/*/*.{png,jpg,jpeg,webp}', {
  eager: true,
  import: 'default'
}) as Record<string, string>;

const FOLDER_BY_DISASTER: Record<string, string> = {
  flood: 'Flood',
  earthquake: 'Earthquake',
  'urban-fire': 'Urban fire',
  'crop-fire': 'Crop Fire',
  heatwave: 'Heatwave',
  'load-shedding': 'Loadshedding',
  'storm-cyclone': 'Storm Cyclone',
  landslide: 'Landslide',
  'cold-wave': 'Cold wave',
  smog: 'Smog'
};

const normalizePath = (value: string): string => value.replace(/\\/g, '/').toLowerCase();

const pickAsset = (
  modules: Record<string, string>,
  folderName: string,
  preferredNamePattern: RegExp
): string | undefined => {
  const folderSegment = `/view guidance/${folderName.toLowerCase()}/`;
  const entries = Object.entries(modules).filter(([path]) => normalizePath(path).includes(folderSegment));

  if (entries.length === 0) {
    return undefined;
  }

  const preferred = entries.find(([path]) => preferredNamePattern.test(normalizePath(path)));
  return toWebSafeUrl((preferred ?? entries[0])?.[1]);
};

const MAX_S3_RELOAD_ATTEMPTS = 2;

export function DisasterGuidanceMedia({ disasterId, disasterName }: DisasterGuidanceMediaProps) {
  const { guidanceUi: ui } = useDisasterDashboardStrings();
  const [showVideoPlayer, setShowVideoPlayer] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [videoLoadFailed, setVideoLoadFailed] = useState(false);
  const [guidanceVideoBust, setGuidanceVideoBust] = useState(() => Date.now());
  const [apiMediaGen, setApiMediaGen] = useState(0);
  const [videoCandidateIndex, setVideoCandidateIndex] = useState(0);
  const s3ReloadAttemptsRef = useRef(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const folderName = FOLDER_BY_DISASTER[disasterId];
  const videoPathKey = String(disasterId ?? '').trim().toLowerCase();

  const videoCandidates = useMemo(
    () => getGuidanceVideoCandidates(videoPathKey, guidanceVideoBust),
    [videoPathKey, guidanceVideoBust, apiMediaGen]
  );

  const audioCandidates = useMemo(
    () => getGuidanceAudioCandidates(videoPathKey, guidanceVideoBust),
    [videoPathKey, guidanceVideoBust, apiMediaGen]
  );

  const image = useMemo(() => {
    if (!folderName) return undefined;
    return pickAsset(imageModules, folderName, /\/(image|thumbnail)\./);
  }, [folderName]);

  const currentVideo = videoCandidates[0];
  const [videoSrc, setVideoSrc] = useState('');
  const [audioSrc, setAudioSrc] = useState('');

  useEffect(() => {
    void loadDisasterDashboardMediaFromApi().then(() => setApiMediaGen((n) => n + 1))
    setVideoLoadFailed(false)
    setVideoError(null)
    setShowVideoPlayer(false)
    setVideoCandidateIndex(0)
    s3ReloadAttemptsRef.current = 0
    setGuidanceVideoBust(Date.now())
  }, [disasterId])

  useEffect(() => {
    setVideoSrc(videoCandidates[0] ?? '');
    setAudioSrc(audioCandidates[0] ?? '');
  }, [videoCandidates, audioCandidates]);

  const handleGuidanceVideoError = () => {
    const el = videoRef.current;
    const cur = el?.currentSrc || videoSrc;
    const mediaErr = el?.error ?? undefined;
    console.error('Video failed:', cur, mediaErr);

    const nextIndex = videoCandidateIndex + 1;
    if (nextIndex < videoCandidates.length) {
      const nextSrc = videoCandidates[nextIndex];
      setVideoCandidateIndex(nextIndex);
      setVideoSrc(nextSrc);
      return;
    }

    if (s3ReloadAttemptsRef.current >= MAX_S3_RELOAD_ATTEMPTS) {
      setVideoLoadFailed(true);
      setVideoError(null);
      setShowVideoPlayer(false);
      return;
    }

    s3ReloadAttemptsRef.current += 1;
    setVideoCandidateIndex(0);
    setGuidanceVideoBust(Date.now());
  };

  const hasAudio = audioCandidates.length > 0;
  if (!image && !currentVideo && !hasAudio) {
    return null;
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white/75 backdrop-blur-sm p-4 sm:p-6 mb-6">
      {image && (
        <div className="mb-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <img
            src={image}
            alt={`${disasterName} guidance`}
            className="w-full h-52 sm:h-64 md:h-72 object-cover"
            loading="lazy"
            decoding="async"
          />
        </div>
      )}

      {currentVideo && !videoLoadFailed && (
        <div className="relative mb-4 overflow-hidden rounded-xl border border-slate-200 bg-slate-950/90 h-52 sm:h-64 md:h-72">
          <video
            key={`${videoSrc}-${videoCandidateIndex}-${guidanceVideoBust}`}
            ref={videoRef}
            className={
              showVideoPlayer
                ? 'relative z-10 h-full w-full object-cover'
                : 'pointer-events-none absolute inset-0 z-0 h-full w-full object-cover opacity-0'
            }
            src={videoSrc}
            controls
            playsInline
            preload="metadata"
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            onError={handleGuidanceVideoError}
          />
          {!showVideoPlayer && (
            <button
              type="button"
              onClick={() => {
                setVideoError(null);
                setShowVideoPlayer(true);
                const el = videoRef.current;
                if (!el) {
                  return;
                }
                void el.play().catch((err) => {
                  console.error('Video failed:', err);
                  setVideoError(ui.tapToPlay);
                });
              }}
              className="absolute inset-0 z-20 w-full"
              aria-label={`Play ${disasterName} guidance video`}
            >
              {image ? (
                <img src={image} alt={`${disasterName} video thumbnail`} className="h-full w-full object-cover opacity-90" />
              ) : (
                <div className="h-full w-full bg-slate-900" />
              )}
              <div className="absolute inset-0 bg-black/30" />
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="inline-flex items-center gap-2 rounded-full px-5 py-3 bg-white/92 text-slate-900 font-semibold shadow-lg">
                  <Play className="h-5 w-5 fill-current" />
                  Play Video
                </span>
              </div>
            </button>
          )}
        </div>
      )}
      {videoError && (
        <p className="text-sm font-medium text-red-700 mb-4 whitespace-pre-line leading-relaxed">{videoError}</p>
      )}

      {currentVideo && videoLoadFailed && (
        <p className="text-sm font-medium text-slate-600 mb-4">{ui.videoUnavailable}</p>
      )}

      {(audioSrc || audioCandidates[0]) ? (
        <audio controls preload="none" className="w-full mt-4">
          <source src={audioSrc || audioCandidates[0]} type="audio/mp4" />
        </audio>
      ) : null}
    </div>
  );
}
