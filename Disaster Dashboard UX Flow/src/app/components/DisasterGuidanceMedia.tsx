import { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, Volume2 } from 'lucide-react';
import { useDisasterDashboardStrings } from '../../i18n/disasterDashboardStrings';
import {
  getGuidanceVideoCandidates,
  getResolvedGuidanceVideoSrc,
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

const audioModules = import.meta.glob('../../../view guidance/*/*.{mp3,m4a,wav,ogg}', {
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

export function DisasterGuidanceMedia({ disasterId, disasterName }: DisasterGuidanceMediaProps) {
  const { guidanceUi: ui } = useDisasterDashboardStrings();
  const [showVideoPlayer, setShowVideoPlayer] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [videoLoadFailed, setVideoLoadFailed] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const folderName = FOLDER_BY_DISASTER[disasterId];
  const videoPathKey = String(disasterId ?? '').trim().toLowerCase();
  const guidanceResolved = useMemo(() => getResolvedGuidanceVideoSrc(videoPathKey), [videoPathKey]);

  const media = useMemo(() => {
    const videoCandidates = getGuidanceVideoCandidates(videoPathKey);
    if (!folderName) {
      return { image: undefined, videoCandidates, audio: undefined };
    }

    return {
      image: pickAsset(imageModules, folderName, /\/(image|thumbnail)\./),
      videoCandidates,
      audio: pickAsset(audioModules, folderName, /\/(audio|auio)\./)
    };
  }, [folderName, videoPathKey]);

  const currentVideo = media.videoCandidates[0];
  const [videoSrc, setVideoSrc] = useState(guidanceResolved.primary);

  useEffect(() => {
    setVideoLoadFailed(false);
    setVideoError(null);
    setShowVideoPlayer(false);
    setVideoSrc(guidanceResolved.primary);
  }, [disasterId, guidanceResolved.primary]);

  const handleGuidanceVideoError = () => {
    const el = videoRef.current;
    const cur = el?.currentSrc || videoSrc;
    const mediaErr = el?.error ?? undefined;
    console.error('Video failed:', cur, mediaErr);
    const fallback = guidanceResolved.fallback;
    if (cur.includes('default.mp4') || videoSrc === fallback) {
      setVideoLoadFailed(true);
      setVideoError(null);
      setShowVideoPlayer(false);
      return;
    }
    setVideoSrc(fallback);
  };

  const toggleAudio = async () => {
    if (!audioRef.current) {
      return;
    }

    if (audioPlaying) {
      audioRef.current.pause();
      setAudioPlaying(false);
      return;
    }

    try {
      await audioRef.current.play();
      setAudioPlaying(true);
    } catch {
      setAudioPlaying(false);
    }
  };

  if (!media.image && !currentVideo && !media.audio) {
    return null;
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white/75 backdrop-blur-sm p-4 sm:p-6 mb-6">
      {media.image && (
        <div className="mb-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <img
            src={media.image}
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
            style={{ width: '100%' }}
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
              {media.image ? (
                <img src={media.image} alt={`${disasterName} video thumbnail`} className="h-full w-full object-cover opacity-90" />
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

      {media.audio && (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <audio
            ref={audioRef}
            src={media.audio}
            preload="none"
            onEnded={() => setAudioPlaying(false)}
          />
          <button
            type="button"
            onClick={toggleAudio}
            className="inline-flex items-center gap-2 rounded-lg px-4 py-2 bg-gradient-to-br from-emerald-500 to-teal-600 text-white font-medium shadow-md hover:brightness-105 transition"
            aria-label="Listen guidance"
          >
            {audioPlaying ? <Pause className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            Listen Guidance
          </button>
        </div>
      )}
    </div>
  );
}
