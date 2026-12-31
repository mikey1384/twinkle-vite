import React, { memo, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import usePreview, { SoundButton } from './usePreview';
import { css, cx } from '@emotion/css';
import Icon from '~/components/Icon';
import PlayButton from '~/components/PlayButton';
import VideoPlayer from '~/components/VideoPlayer';
import ConversionProgress, {
  GETTING_READY
} from '~/components/VideoPlayer/ConversionProgress';
import NearScreen from '~/components/VideoPlayer/NearScreen';
import { formatTime } from '~/components/VideoPlayer/VideoControls';
import { cinemaBoxClass, useCinemaMode } from '~/components/CinemaMode';
import { MEDIA_FRAME_RADIUS } from '~/components/MediaFrame';
import { mobileMaxWidth } from '~/constants/css';
import { isMobile } from '~/helpers';
import useConvertedVideo from '~/helpers/hooks/useConvertedVideo';
import { captureVideoPoster } from '~/helpers/videoPoster';
import {
  getPlaybackOutcome,
  getVideoFormat,
  reportVideoPlayback,
  reportVideoPosterFailure
} from '~/helpers/videoTelemetry';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import {
  preferSound,
  claimPlayback,
  isShownOutsidePage,
  releasePlayback
} from './activeVideo';
import { DEFAULT_RATIO, getVideoFrameColors, toFrameRatio } from './appearance';

const deviceIsMobile = isMobile(navigator);
const REMEMBERED_VIDEOS = 400;
// Shape and length of videos seen this session, so a post that scrolls back in
// takes its final size at once.
const rememberedVideos = new Map<string, { ratio: number; duration: number }>();

interface FrameProps {
  previewVideo?: boolean;
  // opened by a tap that already asked for the video, so it plays at once
  startNow?: boolean;
  src: string;
  posterUrl?: string;
  themeName?: string;
  initialTime?: number;
  maxHeight?: string;
  mobileMaxHeight?: string;
  onPlay?: () => void;
  onPause?: () => void;
  onProgress?: (currentTime: number) => void;
  // called with a picture taken from the video when it had none
  onPosterCaptured?: (imageUrl: string) => void;
  // the signed-in member posted it, and follows how a copy is coming along
  isUploader?: boolean;
}

/*
 * The frame an uploaded video sits in: the same full-width, rounded frame with
 * soft blurred sides that image posts have (MediaFrame), holding the video's
 * own shape, its picture, length and play button, and then Twinkle's player.
 *
 * The frame keeps one size from the picture to playback, only one video on the
 * page plays at a time, and a video that is scrolled away pauses.
 *
 * Used by subjects and comments. It knows nothing about posts, so other
 * surfaces can use it as is.
 */
function VideoFrame({ src, isUploader, ...props }: FrameProps) {
  const converted = useConvertedVideo(src, isUploader);
  return (
    // A copy that is ready starts over as a fresh video.
    <Frame
      key={converted.src}
      {...props}
      src={converted.src}
      originalSrc={src}
      converted={converted}
      onRefused={() => converted.setRefusedSrc(src)}
    />
  );
}

function Frame({
  previewVideo,
  startNow = false,
  src,
  originalSrc,
  converted,
  posterUrl,
  themeName,
  initialTime = 0,
  maxHeight = '680px',
  mobileMaxHeight = 'min(680px, 78vh)',
  onPlay,
  onPause,
  onProgress,
  onPosterCaptured,
  onRefused
}: Omit<FrameProps, 'isUploader'> & {
  originalSrc: string;
  converted: ReturnType<typeof useConvertedVideo>;
  onRefused: () => void;
}) {
  // A converted copy has the shape its original was shown in.
  const remembered =
    rememberedVideos.get(src) || rememberedVideos.get(originalSrc);
  const frameRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hasStartedRef = useRef(false);
  const [ratio, setRatio] = useState(remembered?.ratio || 0);
  const [duration, setDuration] = useState(remembered?.duration || 0);
  const [isNear, setIsNear] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [problem, setFailure] = useState<'' | 'unplayable' | 'connection'>('');
  const { progress } = converted;
  const failure = progress
    ? 'unplayable'
    : problem === 'unplayable' && converted.isChecking
      ? ''
      : problem;
  const [soundOnly, setSoundOnly] = useState(false);
  const [brokenPoster, setBrokenPoster] = useState('');
  const [capturedPoster, setCapturedPoster] = useState('');
  const { themeName: appliedTheme } = useRoleColor('link', { themeName });
  const colors = getVideoFrameColors(appliedTheme);
  const storedPoster = posterUrl && posterUrl !== brokenPoster ? posterUrl : '';
  const poster = storedPoster || capturedPoster;
  const canCinema = !deviceIsMobile && hasStarted && !failure;
  // Until it is known, the frame keeps its picture and play button.
  const isConverting =
    !!progress || (failure === 'unplayable' && converted.isConverting);
  const { cinemaLevel, isCinema, setCinemaLevel } = useCinemaMode({
    enabled: canCinema
  });
  const preview = usePreview(
    frameRef,
    videoRef,
    src,
    Boolean(
      previewVideo &&
      src === originalSrc &&
      !progress &&
      !hasStarted &&
      !problem
    )
  );
  const resume = useRef(initialTime);
  const [requested, setRequested] = useState(startNow);
  const mounted = preview.chosen || requested || (isNear && !preview.eligible);
  const isCinemaRef = useRef(isCinema);
  isCinemaRef.current = isCinema;

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    if (!('IntersectionObserver' in window)) {
      setIsNear(true);
      return;
    }
    const nearObserver = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        setIsNear(true);
        nearObserver.disconnect();
      },
      { rootMargin: '300px 0px' }
    );
    const visibleObserver = new IntersectionObserver((entries) => {
      const video = videoRef.current;
      if (
        entries[entries.length - 1].isIntersecting ||
        !video ||
        video.paused ||
        isCinemaRef.current ||
        isShownOutsidePage(video)
      ) {
        return;
      }
      video.pause();
    });
    nearObserver.observe(frame);
    visibleObserver.observe(frame);
    return () => {
      nearObserver.disconnect();
      visibleObserver.disconnect();
    };
  }, []);

  useEffect(() => {
    // The element is already detached when an unmount cleanup runs; keep it.
    const video = videoRef.current;
    if (!video) return;
    const rememberSound = () => {
      if (preview.manual.current) preferSound(!video.muted && video.volume > 0);
    };
    if (previewVideo) video.addEventListener('volumechange', rememberSound);
    return () => {
      video.removeEventListener('volumechange', rememberSound);
      video.pause();
      releasePlayback(video);
    };
  }, [mounted, previewVideo, preview.manual]);

  // An effect, not a layout effect: the player has set its source by now, and
  // the tap's flushSync still runs this inside the tap (phones need that).
  useEffect(() => {
    if (startNow) startVideo();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The play button that had the focus is gone; hand it to the player, which
  // owns the keyboard shortcuts.
  useEffect(() => {
    if (hasStarted) {
      videoRef.current?.parentElement?.focus({ preventScroll: true });
    }
  }, [hasStarted]);

  // No picture was saved with this video: take one from the video itself.
  useEffect(() => {
    if (
      !isNear ||
      storedPoster ||
      capturedPoster ||
      problem ||
      hasStarted
    ) {
      return;
    }
    const controller = new AbortController();
    captureVideoPoster({ src, signal: controller.signal })
      .then((imageUrl) => {
        if (controller.signal.aborted) return;
        if (!imageUrl) {
          reportVideoPosterFailure(getVideoFormat(src));
          return;
        }
        setCapturedPoster(imageUrl);
        onPosterCaptured?.(imageUrl);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        reportVideoPosterFailure(getVideoFormat(src));
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNear, storedPoster, problem, hasStarted, src]);

  return (
    <div
      ref={frameRef}
      className={cx(frameClass, isCinema && cinemaBoxClass)}
      data-video-frame={
        failure ? 'failed' : hasStarted || preview.ready ? 'started' : 'ready'
      }
      style={
        {
          '--video-frame-max-height': maxHeight,
          '--video-frame-mobile-max-height': mobileMaxHeight,
          '--video-frame-tint': colors.tint,
          '--video-frame-ink': colors.ink
        } as React.CSSProperties
      }
      onClick={(event) => event.stopPropagation()}
    >
      {/* Holds the frame's height. Everything else is laid over it. */}
      <div
        className="video-frame__shape"
        style={{ aspectRatio: ratio || DEFAULT_RATIO }}
      />
      {poster && !isCinema && (
        <img
          src={poster}
          alt=""
          aria-hidden="true"
          className="video-frame__backdrop"
        />
      )}
      {/* Under the picture: a good one covers it, an empty one lets it show. */}
      {!hasStarted && !preview.ready && !failure && (
        <span className="video-frame__empty" aria-hidden="true">
          <Icon icon="film" />
        </span>
      )}
      {mounted && (
        // Out of reach until it plays, so the frame has one play button. After a
        // failure it stays, for "Try again" to play within the tap.
        <div
          className="video-frame__layer"
          inert={!hasStarted || Boolean(failure)}
        >
          <VideoPlayer
            ref={videoRef}
            framed
            customControls
            src={src}
            fileType="video"
            preview={preview.chosen && !hasStarted}
            preload={preview.chosen ? 'none' : 'metadata'}
            initialTime={resume.current}
            width="100%"
            height="100%"
            style={fillStyle}
            playing={playing}
            accentColor={colors.bar}
            downloadUrl={src}
            showCinema={canCinema}
            cinemaLevel={cinemaLevel}
            onSetCinemaLevel={setCinemaLevel}
            onMetadata={handleMetadata}
            onPlay={handlePlay}
            onPause={handlePause}
            onEnded={() => setPlaying(false)}
            onProgress={(time) => {
              if (time > 0) resume.current = time;
              onProgress?.(time);
            }}
            onError={handleError}
          />
        </div>
      )}
      {poster && ((!hasStarted && !preview.ready) || soundOnly) && !failure && (
        <img
          src={poster}
          alt=""
          className="video-frame__poster"
          loading={ratio ? 'eager' : 'lazy'}
          decoding="async"
          onLoad={handlePosterLoad}
          onError={() => {
            if (poster === posterUrl) setBrokenPoster(poster);
          }}
        />
      )}
      {preview.ready && !hasStarted && (
        <SoundButton
          muted={preview.muted}
          label={preview.muted ? undefined : 'Show video controls'}
          onTap={() => {
            preview.takeOver();
            preferSound(true);
            handlePlay();
          }}
        />
      )}
      {!hasStarted && !preview.ready && !failure && (
        <button
          type="button"
          className="video-frame__start"
          aria-label={
            duration ? `Play video, ${describeLength(duration)}` : 'Play video'
          }
          onFocus={(event) => {
            // Keep the keyboard target in place while a preview is loading.
            if (
              preview.eligible &&
              event.currentTarget.matches(':focus-visible')
            )
              preview.fail();
          }}
          onClick={handleStart}
        >
          <PlayButton size="6.4rem" />
          {duration > 0 && (
            <span className="video-frame__length" aria-hidden="true">
              {formatTime(duration)}
            </span>
          )}
        </button>
      )}
      {soundOnly && !failure && (
        <div className="video-frame__note" role="status">
          Only the sound plays on this device.{' '}
          <a href={src} download target="_blank" rel="noopener noreferrer">
            Download
          </a>
        </div>
      )}
      {failure && (
        <div className="video-frame__failure" role="status">
          <NearScreen onChange={converted.onNear} />
          {progress ? (
            <ConversionProgress color={colors.ink} progress={progress} />
          ) : (
            <>
              <Icon icon="film" />
              <strong>
                {isConverting
                  ? GETTING_READY.title
                  : failure === 'connection'
                    ? "The video didn't load"
                    : "This video can't play on this device"}
              </strong>
              <span>
                {isConverting
                  ? GETTING_READY.detail
                  : failure === 'connection'
                    ? 'Check your connection and try again.'
                    : 'Try again, or download it and open it in another app.'}
              </span>
            </>
          )}
          <div className="video-frame__actions">
            {!isConverting && (
              <button type="button" onClick={handleRetry}>
                Try again
              </button>
            )}
            <a
              href={originalSrc}
              download
              target="_blank"
              rel="noopener noreferrer"
            >
              <Icon icon="download" /> Download
            </a>
          </div>
        </div>
      )}
    </div>
  );

  function remember(details: { ratio?: number; duration?: number }) {
    const previous = rememberedVideos.get(src) ||
      rememberedVideos.get(originalSrc) || { ratio: 0, duration: 0 };
    // Under both: until the post is loaded again it holds the original.
    for (const address of new Set([originalSrc, src])) {
      rememberedVideos.delete(address);
      rememberedVideos.set(address, {
        ratio: details.ratio || previous.ratio,
        duration: details.duration || previous.duration
      });
      if (rememberedVideos.size > REMEMBERED_VIDEOS) {
        rememberedVideos.delete(rememberedVideos.keys().next().value!);
      }
    }
  }

  function handlePosterLoad(event: React.SyntheticEvent<HTMLImageElement>) {
    if (ratio) return;
    const next = toFrameRatio(
      event.currentTarget.naturalWidth,
      event.currentTarget.naturalHeight
    );
    if (!next) return;
    setRatio(next);
    remember({ ratio: next });
  }

  function handleMetadata(details: {
    duration: number;
    width: number;
    height: number;
  }) {
    if (Number.isFinite(details.duration)) {
      setDuration(details.duration);
      remember({ duration: details.duration });
    }
    const next = toFrameRatio(details.width, details.height);
    if (!next) {
      // Sound decoded, picture didn't (HEVC on some computers), or the file
      // has no picture at all.
      if (!preview.manual.current && preview.eligible) return preview.fail();
      setSoundOnly(true);
      reportVideoPlayback({ outcome: 'no_picture', src });
      return;
    }
    // The picture already gave the shape; only a real difference moves it.
    if (!ratio || Math.abs(next - ratio) / next > 0.02) {
      setRatio(next);
      remember({ ratio: next });
    }
  }

  function handleStart(event: React.MouseEvent) {
    event.stopPropagation();
    // Refused, and still finding out whether a copy is coming.
    if (problem) return;
    // Played inside the tap itself: phones only allow sound that way.
    startVideo();
  }

  function startVideo() {
    // Mount inside the gesture even if the near-screen observer hasn't fired.
    if (!videoRef.current) flushSync(() => setRequested(true));
    const video = videoRef.current;
    if (!video) return;
    preview.takeOver();
    setRequested(true);
    claimPlayback(video);
    setHasStarted(true);
    // A tap can beat the first frame after the preview's play event.
    video
      .play()
      .then(() => {
        if (
          video === videoRef.current &&
          !video.paused &&
          !hasStartedRef.current
        )
          handlePlay();
      })
      .catch((error: { name?: string }) => {
        // Refused without a tap: put the play button back.
        if (error?.name === 'NotAllowedError' && !hasStartedRef.current) {
          setHasStarted(false);
        }
      });
  }

  function handlePlay() {
    if (!preview.manual.current) return;
    if (videoRef.current) claimPlayback(videoRef.current);
    if (!hasStartedRef.current) {
      hasStartedRef.current = true;
      reportVideoPlayback({ outcome: 'started', src });
    }
    setHasStarted(true);
    setPlaying(true);
    onPlay?.();
  }

  function handlePause() {
    if (!preview.manual.current) return;
    setPlaying(false);
    onPause?.();
  }

  function handleError(event: React.SyntheticEvent<HTMLMediaElement>) {
    if (!preview.manual.current && preview.eligible) return preview.fail();
    const code = event.currentTarget.error?.code;
    if (code === 1) return; // the page itself stopped the load
    const outcome = getPlaybackOutcome(code);
    setPlaying(false);
    releasePlayback(event.currentTarget as HTMLVideoElement);
    // A missing connection or a busy server can also arrive as "not
    // supported", so both messages offer to try again.
    const isConnection = outcome === 'network_error' || !navigator.onLine;
    setFailure(isConnection ? 'connection' : 'unplayable');
    if (!isConnection) {
      // The picture is back while it finds out whether a copy is coming.
      hasStartedRef.current = false;
      setHasStarted(false);
      onRefused();
    }
    reportVideoPlayback({
      outcome: navigator.onLine ? outcome : 'network_error',
      src
    });
  }

  function handleRetry() {
    const video = videoRef.current;
    converted.askAgain();
    setFailure('');
    if (!video) return startVideo();
    const stoppedAt = video.currentTime;
    video.load();
    if (stoppedAt) video.currentTime = stoppedAt;
    startVideo();
  }
}

function describeLength(seconds: number) {
  const total = Math.max(1, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return [
    minutes ? `${minutes} minute${minutes === 1 ? '' : 's'}` : '',
    rest ? `${rest} second${rest === 1 ? '' : 's'}` : ''
  ]
    .filter(Boolean)
    .join(' ');
}

const fillStyle: React.CSSProperties = {
  position: 'absolute',
  top: 0,
  left: 0
};

const frameClass = css`
  position: relative;
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  overflow: hidden;
  isolation: isolate;
  border-radius: ${MEDIA_FRAME_RADIUS};
  border: 1px solid rgba(15, 23, 42, 0.08);
  /* An empty or see-through picture shows this, never a white hole. */
  background: var(--video-frame-tint);

  &[data-video-frame='failed'] {
    min-height: 19rem;
  }
  .video-frame__shape {
    width: 100%;
    min-height: 14rem;
    max-height: var(--video-frame-max-height);
    @media (max-width: ${mobileMaxWidth}) {
      max-height: var(--video-frame-mobile-max-height);
    }
  }
  .video-frame__backdrop {
    position: absolute;
    top: -12%;
    left: -12%;
    z-index: 0;
    width: 124%;
    height: 124%;
    object-fit: cover;
    filter: blur(28px) saturate(1.15);
    opacity: 0.32;
    pointer-events: none;
  }
  .video-frame__empty {
    position: absolute;
    top: calc(50% - 8.2rem);
    left: 50%;
    z-index: 0;
    color: var(--video-frame-ink);
    font-size: 2.6rem;
    line-height: 1;
    opacity: 0.5;
    transform: translateX(-50%);
  }
  .video-frame__layer {
    position: absolute;
    inset: 0;
    z-index: 1;
  }
  &:not([data-video-frame='started']) .video-frame__layer {
    opacity: 0;
  }
  .video-frame__poster {
    position: absolute;
    inset: 0;
    z-index: 2;
    width: 100%;
    height: 100%;
    object-fit: contain;
    pointer-events: none;
  }
  .video-frame__start {
    position: absolute;
    inset: 0;
    z-index: 3;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    &:focus-visible {
      outline: 3px solid var(--video-frame-ink);
      outline-offset: -5px;
      border-radius: ${MEDIA_FRAME_RADIUS};
    }
  }
  .video-frame__length {
    position: absolute;
    right: 1.2rem;
    bottom: 1.2rem;
    padding: 0.3rem 0.8rem;
    border-radius: 0.8rem;
    background: rgba(17, 24, 39, 0.78);
    color: #fff;
    font-size: 1.3rem;
    font-weight: 700;
    line-height: 1.4;
    font-variant-numeric: tabular-nums;
  }
  .video-frame__note {
    position: absolute;
    top: 1.2rem;
    left: 1.2rem;
    right: 1.2rem;
    z-index: 3;
    width: fit-content;
    max-width: calc(100% - 2.4rem);
    padding: 0.6rem 1rem;
    border-radius: 0.8rem;
    background: rgba(17, 24, 39, 0.82);
    color: #fff;
    font-size: 1.3rem;
    line-height: 1.4;
    a {
      color: #fff;
      font-weight: 700;
      text-decoration: underline;
    }
  }
  .video-frame__failure {
    position: absolute;
    inset: 0;
    z-index: 4;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.6rem;
    padding: 1.2rem;
    background: var(--video-frame-tint);
    color: #1f2937;
    text-align: center;
    font-size: 1.3rem;
    line-height: 1.4;
    > svg {
      color: var(--video-frame-ink);
      font-size: 2.2rem;
    }
    strong {
      font-size: 1.6rem;
    }
    .video-frame__actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 0.8rem;
      margin-top: 0.4rem;
    }
    a,
    button {
      display: inline-flex;
      align-items: center;
      gap: 0.6rem;
      min-height: 4rem;
      padding: 0 1.4rem;
      border: 1px solid var(--video-frame-ink);
      border-radius: 1rem;
      background: #fff;
      color: var(--video-frame-ink);
      font: inherit;
      font-weight: 700;
      text-decoration: none;
      cursor: pointer;
    }
    /* Both buttons side by side, even in a narrow reply. */
    @media (max-width: ${mobileMaxWidth}) {
      padding: 1.2rem 0.8rem;
      .video-frame__actions {
        gap: 0.6rem;
      }
      a,
      button {
        gap: 0.4rem;
        padding: 0 0.9rem;
      }
    }
  }
  /* The controls sit above a picture that stays up for a sound-only video. */
  &[data-video-frame='started'] .video-frame__poster {
    z-index: 0;
  }
`;

export default memo(VideoFrame);
