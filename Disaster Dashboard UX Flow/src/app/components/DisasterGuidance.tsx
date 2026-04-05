import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Expand, Pause, Volume2, X } from 'lucide-react';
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

const imageModules = import.meta.glob('../../../view guidance/*/*.{png,jpg,jpeg,webp}', {
  eager: true,
  import: 'default'
}) as Record<string, string>;
const audioModules = import.meta.glob('../../../view guidance/*/*.{mp3,m4a,wav,ogg}', {
  eager: true,
  import: 'default'
}) as Record<string, string>;
const subtitleModules = import.meta.glob('../../../view guidance/*/*.vtt', {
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

const VIDEO_FILE_BY_DISASTER: Record<string, string> = {
  flood: 'flood',
  earthquake: 'earthquake',
  'urban-fire': 'urban-fire',
  'crop-fire': 'crop-fire',
  heatwave: 'heatwave',
  'load-shedding': 'load-shedding',
  'storm-cyclone': 'storm-cyclone',
  landslide: 'landslide',
  'cold-wave': 'cold-wave',
  smog: 'smog'
};

const SPEED_OPTIONS = [0.5, 1, 1.25, 1.5, 2] as const;
const SUBTITLE_OPTIONS = ['off', 'en', 'ur'] as const;
type SubtitleOption = (typeof SUBTITLE_OPTIONS)[number];

const normalizePath = (value: string): string => value.replace(/\\/g, '/').toLowerCase();
const buildPublicVideoUrl = (videoSlug: string, extension: 'mp4' | 'webm'): string => `/videos/${videoSlug}.${extension}`;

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

const getVideoMimeType = (videoSrc: string): string => {
  const src = videoSrc.toLowerCase();
  if (src.endsWith('.webm')) {
    return 'video/webm';
  }
  if (src.endsWith('.mov')) {
    return 'video/quicktime';
  }
  return 'video/mp4; codecs="avc1.42E01E, mp4a.40.2"';
};

const findAsset = (
  modules: Record<string, string>,
  folderName: string,
  preferredPattern: RegExp
): string | undefined => {
  const folderSegment = `/view guidance/${folderName.toLowerCase()}/`;
  const entries = Object.entries(modules).filter(([path]) => normalizePath(path).includes(folderSegment));

  if (!entries.length) {
    return undefined;
  }

  const preferred = entries.find(([path]) => preferredPattern.test(normalizePath(path)));
  return toWebSafeUrl((preferred ?? entries[0])?.[1]);
};

const findVideoCandidates = (disasterKey: string): string[] => {
  const slug = VIDEO_FILE_BY_DISASTER[disasterKey] ?? 'earthquake';
  return [buildPublicVideoUrl(slug, 'mp4'), buildPublicVideoUrl(slug, 'webm')]
    .map((url) => toWebSafeUrl(url))
    .filter((url): url is string => Boolean(url));
};

export function DisasterGuidance({ disaster, disasterName, guidance }: DisasterGuidanceProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [imageVisible, setImageVisible] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [playVideoRequested, setPlayVideoRequested] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [shouldAutoPlay, setShouldAutoPlay] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [subtitleLang, setSubtitleLang] = useState<SubtitleOption>('en');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const folderName = useMemo(() => FOLDER_BY_DISASTER[disaster], [disaster]);
  const videoPathKey = useMemo(() => String(disaster ?? '').trim().toLowerCase(), [disaster]);

  const media = useMemo(() => {
    if (!folderName) {
      return {
        image: undefined,
        videoCandidates: [] as string[],
        audio: undefined,
        subtitleEn: undefined,
        subtitleUr: undefined
      };
    }

    return {
      image: findAsset(imageModules, folderName, /\/(image|thumbnail)\./),
      videoCandidates: findVideoCandidates(videoPathKey),
      audio: findAsset(audioModules, folderName, /\/(audio|auio)\./),
      subtitleEn: findAsset(subtitleModules, folderName, /\/subtitles_en\.vtt$/),
      subtitleUr: findAsset(subtitleModules, folderName, /\/subtitles_ur\.vtt$/)
    };
  }, [folderName, videoPathKey]);

  const currentVideo = media.videoCandidates[0];

  useEffect(() => {
    setVideoReady(false);
    setPlayVideoRequested(false);
    setVideoError(null);
    setShouldAutoPlay(false);
    setVideoPlaying(false);
    setImageVisible(false);
  }, [disaster]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, videoReady]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) {
      return;
    }

    for (let index = 0; index < video.textTracks.length; index += 1) {
      const track = video.textTracks[index];
      const language = track.language?.toLowerCase();
      const showEnglish = subtitleLang === 'en' && language.startsWith('en');
      const showUrdu = subtitleLang === 'ur' && language.startsWith('ur');
      track.mode = showEnglish || showUrdu ? 'showing' : 'disabled';
    }
  }, [subtitleLang, videoReady]);

  useEffect(() => {
    if (subtitleLang === 'en' && media.subtitleEn) {
      return;
    }

    if (subtitleLang === 'ur' && media.subtitleUr) {
      return;
    }

    if (media.subtitleEn) {
      setSubtitleLang('en');
      return;
    }

    if (media.subtitleUr) {
      setSubtitleLang('ur');
      return;
    }

    setSubtitleLang('off');
  }, [media.subtitleEn, media.subtitleUr, subtitleLang]);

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

  const openVideo = () => {
    setPlayVideoRequested(true);
    setVideoError(null);
    setVideoReady(true);
    setShouldAutoPlay(true);
  };

  const handleVideoCanPlay = () => {
    if (!shouldAutoPlay || !videoRef.current) {
      return;
    }

    videoRef.current.playbackRate = playbackRate;
    void videoRef.current.play().catch(() => {
      setVideoError('Tap play to start the video on your device.');
    });
    setShouldAutoPlay(false);
  };

  const handleVideoPlay = () => {
    setVideoPlaying(true);
    setImageVisible(false);
  };

  const handleVideoPause = () => {
    setVideoPlaying(false);
  };

  const handleVideoError = () => {
    const videoElement = videoRef.current;
    const activeSource = videoElement?.currentSrc || currentVideo || 'unknown';
    console.error('[DisasterGuidance] Video playback error', {
      disaster,
      activeSource,
      readyState: videoElement?.readyState,
      networkState: videoElement?.networkState,
      error: videoElement?.error?.message || videoElement?.error?.code || 'unknown'
    });

    setVideoPlaying(false);
    setVideoReady(false);
    setPlayVideoRequested(false);
    setShouldAutoPlay(false);
    setImageVisible(true);
    setVideoError('Unable to load this guidance video. Check console for source and codec diagnostics.');
  };

  const videoSourceList = useMemo(
    () =>
      media.videoCandidates.map((src) => ({
        src,
        type: getVideoMimeType(src)
      })),
    [media.videoCandidates]
  );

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
              <div className="dg-image-block">
                <button
                  type="button"
                  className="dg-image-toggle-btn"
                  onClick={() => setImageVisible((prev) => !prev)}
                  aria-expanded={imageVisible}
                  aria-controls="dg-image-container"
                >
                  {imageVisible ? 'Hide Image' : 'View Image'}
                </button>

                <div
                  id="dg-image-container"
                  className={`dg-image-collapse ${imageVisible ? 'dg-image-open' : ''}`}
                  aria-hidden={!imageVisible}
                >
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
                </div>

                {videoPlaying && <p className="dg-media-note">Image is hidden while video is playing.</p>}
              </div>
            )}

            {currentVideo && (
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
                      className="dg-video-player"
                      controls
                      playsInline
                      preload="metadata"
                      poster={media.image}
                      onCanPlay={handleVideoCanPlay}
                      onPlay={handleVideoPlay}
                      onPause={handleVideoPause}
                      onEnded={handleVideoPause}
                      onError={handleVideoError}
                    >
                      {videoSourceList.map((videoSource) => (
                        <source key={`${videoSource.src}-${videoSource.type}`} src={videoSource.src} type={videoSource.type} />
                      ))}
                      {media.subtitleEn && (
                        <track
                          kind="subtitles"
                          srcLang="en"
                          label="English"
                          src={media.subtitleEn}
                          default
                        />
                      )}
                      {media.subtitleUr && (
                        <track
                          kind="subtitles"
                          srcLang="ur"
                          label="Urdu"
                          src={media.subtitleUr}
                          default={false}
                        />
                      )}
                      Your browser does not support HTML5 video.
                    </video>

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

                      <label className="dg-speed-label" htmlFor="dg-subtitle-language">
                        Subtitles
                      </label>
                      <select
                        id="dg-subtitle-language"
                        className="dg-speed-select"
                        value={subtitleLang}
                        onChange={(event) => setSubtitleLang(event.target.value as SubtitleOption)}
                        aria-label="Select subtitle language"
                      >
                        <option value="off">Off</option>
                        <option value="en" disabled={!media.subtitleEn}>English</option>
                        <option value="ur" disabled={!media.subtitleUr}>Urdu</option>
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

                    {!media.subtitleEn && !media.subtitleUr && (
                      <p className="dg-media-note">Subtitles are currently unavailable for this video.</p>
                    )}
                  </div>
                )}

                {videoError && (
                  <p className="dg-media-error" role="status" aria-live="polite">
                    {videoError}
                  </p>
                )}

                {!videoReady && playVideoRequested && !videoError && (
                  <p className="dg-media-note" role="status" aria-live="polite">
                    Loading video...
                  </p>
                )}
              </div>
            )}

            {!currentVideo && (
              <p className="dg-media-note">Guidance video is not available for this disaster yet.</p>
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

            {!media.audio && (
              <p className="dg-media-note">Guidance audio is not available for this disaster yet.</p>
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
