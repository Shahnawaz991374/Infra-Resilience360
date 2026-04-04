import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Expand, Pause, Play, Volume2, X } from 'lucide-react';
import './DisasterGuidance.css';

type GuidanceContent = {
  before: string[];
  during: string[];
  after: string[];
};

type DisasterGuidanceProps = {
  disaster: string;
  disasterName: string;
  guidance: GuidanceContent;
};

type ImportedAsset = { default: string };
type AssetImporter = () => Promise<ImportedAsset>;

const imageModules = import.meta.glob('../../../view guidance/*/*.{png,jpg,jpeg,webp}') as Record<string, AssetImporter>;
const videoModules = import.meta.glob('../../../view guidance/*/*.{mp4,webm,mov}') as Record<string, AssetImporter>;
const audioModules = import.meta.glob('../../../view guidance/*/*.{mp3,m4a,wav,ogg}') as Record<string, AssetImporter>;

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

const SPEED_OPTIONS = [0.5, 1, 1.25, 1.5, 2] as const;

const normalizePath = (value: string): string => value.replace(/\\/g, '/').toLowerCase();

const findAssetLoader = (
  modules: Record<string, AssetImporter>,
  folderName: string,
  preferredPattern: RegExp
): AssetImporter | undefined => {
  const folderSegment = `/view guidance/${folderName.toLowerCase()}/`;
  const entries = Object.entries(modules).filter(([path]) => normalizePath(path).includes(folderSegment));

  if (!entries.length) {
    return undefined;
  }

  const preferred = entries.find(([path]) => preferredPattern.test(normalizePath(path)));
  return (preferred ?? entries[0])[1];
};

export function DisasterGuidance({ disaster, disasterName, guidance }: DisasterGuidanceProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [media, setMedia] = useState<{ image?: string; video?: string; audio?: string }>({});

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const folderName = useMemo(() => FOLDER_BY_DISASTER[disaster], [disaster]);

  useEffect(() => {
    if (!isOpen || !folderName || media.image || media.video || media.audio) {
      return;
    }

    let isCancelled = false;

    const loadMedia = async () => {
      const imageLoader = findAssetLoader(imageModules, folderName, /\/(image|thumbnail)\./);
      const videoLoader = findAssetLoader(videoModules, folderName, /\/video\./);
      const audioLoader = findAssetLoader(audioModules, folderName, /\/(audio|auio)\./);

      const [imageResult, videoResult, audioResult] = await Promise.all([
        imageLoader?.(),
        videoLoader?.(),
        audioLoader?.()
      ]);

      if (!isCancelled) {
        setMedia({
          image: imageResult?.default,
          video: videoResult?.default,
          audio: audioResult?.default
        });
      }
    };

    void loadMedia();

    return () => {
      isCancelled = true;
    };
  }, [folderName, isOpen, media.audio, media.image, media.video]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, videoReady]);

  useEffect(() => {
    if (!imageModalOpen) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setImageModalOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [imageModalOpen]);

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
      audioRef.current.playbackRate = playbackRate;
      await audioRef.current.play();
      setAudioPlaying(true);
    } catch {
      setAudioPlaying(false);
    }
  };

  const openVideo = async () => {
    setVideoReady(true);
    requestAnimationFrame(() => {
      if (videoRef.current) {
        videoRef.current.playbackRate = playbackRate;
        void videoRef.current.play();
      }
    });
  };

  const openVideoFullscreen = async () => {
    if (!videoRef.current) {
      return;
    }
    const element = videoRef.current as HTMLVideoElement & { webkitEnterFullscreen?: () => void };
    if (element.requestFullscreen) {
      await element.requestFullscreen();
    } else if (element.webkitEnterFullscreen) {
      element.webkitEnterFullscreen();
    }
  };

  return (
    <section className="dg-card" aria-label="Disaster guidance">
      <button
        type="button"
        className="dg-toggle"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-controls="disaster-guidance-content"
      >
        <span className="dg-toggle-left">
          <span className="dg-toggle-icon" aria-hidden="true">
            <BookOpen className="h-5 w-5" />
          </span>
          <span className="dg-toggle-text">View Guidance</span>
        </span>
        {isOpen ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
      </button>

      {isOpen && (
        <div id="disaster-guidance-content" className="dg-content">
          <div className="dg-media-stack">
            {media.image && (
              <button
                type="button"
                className="dg-media-image-shell"
                onClick={() => setImageModalOpen(true)}
                aria-label={`Open ${disasterName} guidance image in fullscreen`}
              >
                <img
                  src={media.image}
                  alt={`${disasterName} guidance illustration`}
                  className="dg-media-image"
                  loading="lazy"
                  decoding="async"
                />
              </button>
            )}

            {media.video && (
              <div className="dg-media-video-shell">
                {!videoReady ? (
                  <button
                    type="button"
                    className="dg-video-poster"
                    onClick={openVideo}
                    aria-label={`Play ${disasterName} guidance video`}
                  >
                    {media.image ? (
                      <img
                        src={media.image}
                        alt={`${disasterName} video thumbnail`}
                        className="dg-video-thumb"
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <div className="dg-video-fallback" />
                    )}
                    <span className="dg-video-overlay" />
                    <span className="dg-video-play">▶ Play Video</span>
                  </button>
                ) : (
                  <div className="dg-video-player-wrap">
                    <video
                      ref={videoRef}
                      src={media.video}
                      className="dg-video-player"
                      controls
                      playsInline
                      preload="metadata"
                    />
                    <div className="dg-controls-row">
                      <label className="dg-speed-label" htmlFor="dg-video-speed">
                        Speed
                      </label>
                      <select
                        id="dg-video-speed"
                        className="dg-speed-select"
                        value={playbackRate}
                        onChange={(event) => setPlaybackRate(Number(event.target.value))}
                        aria-label="Set media playback speed"
                      >
                        {SPEED_OPTIONS.map((speed) => (
                          <option key={speed} value={speed}>
                            {speed}x
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="dg-fullscreen-btn"
                        onClick={openVideoFullscreen}
                        aria-label="Open video in fullscreen"
                      >
                        <Expand className="h-4 w-4" />
                        Fullscreen
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {media.audio && (
              <div className="dg-media-audio-shell">
                <audio
                  ref={audioRef}
                  src={media.audio}
                  preload="none"
                  onEnded={() => setAudioPlaying(false)}
                />
                <div className="dg-controls-row">
                  <button
                    type="button"
                    className="dg-audio-btn"
                    onClick={toggleAudio}
                    aria-label="Listen guidance audio"
                  >
                    {audioPlaying ? <Pause className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                    🎧 Listen Guidance
                  </button>

                  <label className="dg-speed-label" htmlFor="dg-audio-speed">
                    Speed
                  </label>
                  <select
                    id="dg-audio-speed"
                    className="dg-speed-select"
                    value={playbackRate}
                    onChange={(event) => setPlaybackRate(Number(event.target.value))}
                    aria-label="Set audio playback speed"
                  >
                    {SPEED_OPTIONS.map((speed) => (
                      <option key={`audio-${speed}`} value={speed}>
                        {speed}x
                      </option>
                    ))}
                  </select>
                  <span className="dg-speed-current" aria-live="polite">
                    {playbackRate}x
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="dg-guidance-section">
            <h3>Before Disaster (Preparedness)</h3>
            <ul>
              {guidance.before.map((item, index) => (
                <li key={`before-${index}`}>{item}</li>
              ))}
            </ul>
          </div>

          <div className="dg-guidance-section">
            <h3>During Disaster</h3>
            <ul>
              {guidance.during.map((item, index) => (
                <li key={`during-${index}`}>{item}</li>
              ))}
            </ul>
          </div>

          <div className="dg-guidance-section">
            <h3>After Disaster</h3>
            <ul>
              {guidance.after.map((item, index) => (
                <li key={`after-${index}`}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div
        className={`dg-modal ${imageModalOpen ? 'dg-modal-open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={`${disasterName} guidance image fullscreen`}
        onClick={() => setImageModalOpen(false)}
      >
        <button
          type="button"
          className="dg-modal-close"
          onClick={() => setImageModalOpen(false)}
          aria-label="Close fullscreen image"
        >
          <X className="h-5 w-5" />
        </button>

        {media.image && (
          <img
            src={media.image}
            alt={`${disasterName} guidance full preview`}
            className="dg-modal-image"
            onClick={(event) => event.stopPropagation()}
          />
        )}
      </div>
    </section>
  );
}
