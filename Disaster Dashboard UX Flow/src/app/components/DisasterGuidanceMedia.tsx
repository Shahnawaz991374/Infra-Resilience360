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

const videoModules = import.meta.glob('../../../view guidance/*/*.{mp4,webm,mov}', {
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
  return (preferred ?? entries[0])?.[1];
};

export function DisasterGuidanceMedia({ disasterId, disasterName }: DisasterGuidanceMediaProps) {
  const [showVideoPlayer, setShowVideoPlayer] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const folderName = FOLDER_BY_DISASTER[disasterId];

  const media = useMemo(() => {
    if (!folderName) {
      return { image: undefined, video: undefined, audio: undefined };
    }

    return {
      image: pickAsset(imageModules, folderName, /\/(image|thumbnail)\./),
      video: pickAsset(videoModules, folderName, /\/video\./),
      audio: pickAsset(audioModules, folderName, /\/(audio|auio)\./)
    };
  }, [folderName]);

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

  if (!media.image && !media.video && !media.audio) {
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

      {media.video && (
        <div className="mb-4 overflow-hidden rounded-xl border border-slate-200 bg-slate-950/90">
          {showVideoPlayer ? (
            <video
              src={media.video}
              className="w-full h-52 sm:h-64 md:h-72 object-cover"
              controls
              autoPlay
              playsInline
              preload="metadata"
            />
          ) : (
            <button
              type="button"
              onClick={() => setShowVideoPlayer(true)}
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
