import { useMemo, useRef, useState } from 'react';
import { Play, Pause, Volume2 } from 'lucide-react';

type DisasterGuidanceMediaProps = {
  disasterId: string;
  disasterName: string;
};

const imageModules = import.meta.glob('../../../view guidance/*/*.{png,jpg,jpeg,webp}', {
  eager: true,
  import: 'default'
}) as Record<string, string>;

const videoModules = import.meta.glob('../../../view guidance/*/*.{mp4,webm}', {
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

const toWebSafeUrl = (value?: string): string | undefined => {
  if (!value) {
    return undefined;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }

  if (/^[a-zA-Z]:\\/.test(trimmed) || /^file:\/\//i.test(trimmed)) {
    return undefined;
  }

  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/')) {
    return trimmed;
  }

  try {
    return new URL(trimmed, window.location.origin).toString();
  } catch {
    return undefined;
  }
};

const videoTypeFor = (src: string) => (src.toLowerCase().endsWith('.webm') ? 'video/webm' : 'video/mp4');

const pickVideoCandidates = (modules: Record<string, string>, folderName: string): string[] => {
  const folderSegment = `/view guidance/${folderName.toLowerCase()}/`;
  const entries = Object.entries(modules).filter(([path]) => normalizePath(path).includes(folderSegment));

  const extPriority = (pathValue: string): number => {
    const normalized = normalizePath(pathValue);
    if (normalized.endsWith('.mp4')) return 0;
    if (normalized.endsWith('.webm')) return 1;
    return 2;
  };

  return entries
    .sort(([pathA], [pathB]) => extPriority(pathA) - extPriority(pathB))
    .map(([, assetUrl]) => toWebSafeUrl(assetUrl))
    .filter((assetUrl): assetUrl is string => Boolean(assetUrl));
};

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
  const [showVideoPlayer, setShowVideoPlayer] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const folderName = FOLDER_BY_DISASTER[disasterId];

  const media = useMemo(() => {
    if (!folderName) {
      return { image: undefined, video: undefined, audio: undefined };
    }

    return {
      image: pickAsset(imageModules, folderName, /\/(image|thumbnail)\./),
      videoCandidates: pickVideoCandidates(videoModules, folderName),
      audio: pickAsset(audioModules, folderName, /\/(audio|auio)\./)
    };
  }, [folderName]);

  const currentVideo = media.videoCandidates[0];

  const handleVideoError = () => {
    setVideoFailed(true);
    setShowVideoPlayer(false);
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

      {currentVideo && !videoFailed && (
        <div className="mb-4 overflow-hidden rounded-xl border border-slate-200 bg-slate-950/90">
          {showVideoPlayer ? (
            <video
              className="w-full h-52 sm:h-64 md:h-72 object-cover"
              controls
              autoPlay
              playsInline
              preload="metadata"
              onError={handleVideoError}
            >
              {media.videoCandidates.map((videoSource) => (
                <source key={videoSource} src={videoSource} type={videoTypeFor(videoSource)} />
              ))}
            </video>
          ) : (
            <button
              type="button"
              onClick={() => {
                setVideoFailed(false);
                setShowVideoPlayer(true);
              }}
              className="relative w-full h-52 sm:h-64 md:h-72"
              aria-label={`Play ${disasterName} guidance video`}
            >
              {media.image ? (
                <img src={media.image} alt={`${disasterName} video thumbnail`} className="w-full h-full object-cover opacity-90" />
              ) : (
                <div className="w-full h-full bg-slate-900" />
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

      {videoFailed && media.image && (
        <p className="text-sm font-medium text-slate-600 mb-4">Video unsupported on this device. Showing image guidance instead.</p>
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
