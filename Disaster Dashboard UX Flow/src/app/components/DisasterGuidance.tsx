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
const videoModules = import.meta.glob('../../../view guidance/*/*.{mp4,webm,mov}', {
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

const SPEED_OPTIONS = [0.5, 1, 1.25, 1.5, 2] as const;
const SUBTITLE_OPTIONS = ['off', 'en', 'ur'] as const;
type SubtitleOption = (typeof SUBTITLE_OPTIONS)[number];

const normalizePath = (value: string): string => value.replace(/\\/g, '/').toLowerCase();

const toSlug = (value: string): string => value.toLowerCase().replace(/\s+/g, '-');

const resolveDashboardBasePath = (): string => {
  if (typeof window === 'undefined') {
    return '';
  }

  const marker = '/disaster-dashboard';
  const markerIndex = window.location.pathname.indexOf(marker);
  return markerIndex === -1 ? '' : window.location.pathname.slice(0, markerIndex + marker.length);
};

const uniqueValues = (values: string[]): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const value of values) {
    if (!value || seen.has(value)) {
      continue;
    }
    seen.add(value);
    result.push(value);
  }

  return result;
};

const buildPublicVideoCandidates = (folderName: string): string[] => {
  const basePath = resolveDashboardBasePath();
  const slug = toSlug(folderName);
  const prefixed = [
    `${basePath}/assets/videos/${slug}/video_h264.mp4`,
    `${basePath}/assets/videos/${slug}/video_baseline.mp4`,
    `${basePath}/assets/videos/${slug}/video.mp4`,
    `${basePath}/assets/videos/${slug}/video.webm`
  ];
  const root = [
    `/assets/videos/${slug}/video_h264.mp4`,
    `/assets/videos/${slug}/video_baseline.mp4`,
    `/assets/videos/${slug}/video.mp4`,
    `/assets/videos/${slug}/video.webm`
  ];

  return uniqueValues([...prefixed, ...root]);
};

const buildBundledVideoCandidates = (folderName: string): string[] => {
  const folderSegment = `/view guidance/${folderName.toLowerCase()}/`;
  const entries = Object.entries(videoModules)
    .filter(([assetPath]) => normalizePath(assetPath).includes(folderSegment))
    .sort(([a], [b]) => {
      const normalizedA = normalizePath(a);
      const normalizedB = normalizePath(b);
      const score = (value: string) => {
        if (value.includes('/video_h264.mp4')) return 0;
        if (value.includes('/video_baseline.mp4')) return 1;
        if (value.includes('/video.mp4')) return 2;
        if (value.endsWith('.webm')) return 3;
        if (value.endsWith('.mov')) return 4;
        return 5;
      };
      return score(normalizedA) - score(normalizedB);
    });

  return entries.map(([, src]) => src);
};

const getVideoMimeType = (src: string): string => {
  const normalized = src.toLowerCase();
  if (normalized.endsWith('.webm')) {
    return 'video/webm';
  }
  if (normalized.endsWith('.mov')) {
    return 'video/quicktime';
  }
  return 'video/mp4';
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
  return (preferred ?? entries[0])?.[1];
};


const getMediaErrorDescription = (code?: number): string => {
  switch (code) {
    case 1:
      return 'aborted';
    case 2:
      return 'network error';
    case 3:
      return 'decode error';
    case 4:
      return 'unsupported format';
    default:
      return 'unknown error';
  }
};

export function DisasterGuidance({ disaster, disasterName, guidance }: DisasterGuidanceProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [imageVisible, setImageVisible] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [videoLoading, setVideoLoading] = useState(false);
  const [videoUnavailable, setVideoUnavailable] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [shouldAutoPlay, setShouldAutoPlay] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [videoSourceIndex, setVideoSourceIndex] = useState(0);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [subtitleLang, setSubtitleLang] = useState<SubtitleOption>('en');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const folderName = useMemo(() => FOLDER_BY_DISASTER[disaster], [disaster]);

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
      videoCandidates: uniqueValues([
        ...buildPublicVideoCandidates(folderName),
        ...buildBundledVideoCandidates(folderName)
      ]),
      audio: findAsset(audioModules, folderName, /\/(audio|auio)\./),
      subtitleEn: findAsset(subtitleModules, folderName, /\/subtitles_en\.vtt$/),
      subtitleUr: findAsset(subtitleModules, folderName, /\/subtitles_ur\.vtt$/)
    };
  }, [folderName]);

  const currentVideo = media.videoCandidates[videoSourceIndex];
  const currentVideoMime = currentVideo ? getVideoMimeType(currentVideo) : 'video/mp4';

  useEffect(() => {
    setVideoSourceIndex(0);
    setVideoReady(false);
    setVideoLoading(false);
    setVideoUnavailable(false);
    setVideoError(null);
    setShouldAutoPlay(false);
    setVideoPlaying(false);
    setImageVisible(false);
  }, [disaster]);

  useEffect(() => {
    if (!videoRef.current) {
      return;
    }
    videoRef.current.setAttribute('playsinline', 'true');
    videoRef.current.setAttribute('webkit-playsinline', 'true');
  }, [videoReady, currentVideo]);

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
    setVideoSourceIndex(0);
    setVideoError(null);
    setVideoUnavailable(false);
    setVideoReady(true);
    setVideoLoading(true);
    setShouldAutoPlay(true);
  };

  const handleVideoCanPlay = () => {
    setVideoLoading(false);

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
    const mediaError = videoRef.current?.error;
    const errorDetail = getMediaErrorDescription(mediaError?.code);
    console.error('Video error:', {
      src: currentVideo,
      code: mediaError?.code,
      message: mediaError?.message,
      detail: errorDetail
    });

    if (videoSourceIndex < media.videoCandidates.length - 1) {
      setVideoSourceIndex((prev) => prev + 1);
      setVideoError('Trying an alternate video format...');
      setVideoLoading(true);
      setShouldAutoPlay(true);
      return;
    }

    setVideoReady(false);
    setVideoLoading(false);
    setVideoUnavailable(true);
    setVideoError('Video not supported or failed to load.');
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

            {!videoUnavailable && currentVideo && (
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
                      key={currentVideo}
                      ref={videoRef}
                      className="dg-video-player"
                      controls
                      playsInline
                      muted={shouldAutoPlay}
                      preload="metadata"
                      poster={media.image}
                      onCanPlay={handleVideoCanPlay}
                      onPlay={handleVideoPlay}
                      onPause={handleVideoPause}
                      onEnded={handleVideoPause}
                      onError={handleVideoError}
                    >
                      <source src={currentVideo} type={currentVideoMime} />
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

                    {videoLoading && <div className="dg-video-loading">Loading video...</div>}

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

                    {videoError && <p className="dg-media-error">{videoError}</p>}
                    {!media.subtitleEn && !media.subtitleUr && (
                      <p className="dg-media-note">Subtitles are currently unavailable for this video.</p>
                    )}
                  </div>
                )}
              </div>
            )}

            {(videoUnavailable || !media.videoCandidates.length) && (
              <p className="dg-media-error">Video not supported or failed to load on this device.</p>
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
