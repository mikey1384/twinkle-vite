import type { Quality } from './useStream';
import { canHover, hoverQuery, noHoverQuery } from '~/styles/hover';
import React, { memo, useEffect, useRef, useState } from 'react';
import { css, cx } from '@emotion/css';
import Icon from '~/components/Icon';
import { Color } from '~/constants/css';
import { CinemaLevel, getCinemaToggles } from '~/components/CinemaMode';

export interface PlayerController {
  play: () => void;
  pause: () => void;
  seekTo: (seconds: number) => void;
  setVolume: (volume: number) => void; // 0 - 1
  setMuted: (muted: boolean) => void;
  toggleMute: () => void;
  setPlaybackRate: (rate: number) => void;
}

const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];

const controlButtonClass = css`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 3rem;
  height: 3rem;
  padding: 0;
  border: none;
  background: none;
  color: #fff;
  font-size: 1.6rem;
  line-height: 1;
  cursor: pointer;
  border-radius: 0.5rem;
  transition:
    background 0.15s ease,
    transform 0.15s ease;
  &:hover {
    background: rgba(255, 255, 255, 0.15);
    transform: scale(1.05);
  }
`;

// && outranks the bar's own padding.
const timeAboveBar = `
  && {
    padding-top: 2rem;
  }
  .video-controls__row {
    justify-content: space-between;
  }
  .video-controls__time {
    position: absolute;
    top: 0.3rem;
    left: 0.8rem;
  }
  .video-controls__space {
    display: none;
  }
`;

const touchSizedClass = css`
  a:focus-visible,
  button:focus-visible,
  [role='slider']:focus-visible {
    outline: 2px solid #fff;
    outline-offset: -2px;
    border-radius: 0.5rem;
  }
  /* In px: a rem is only 8px on a phone, and a finger is not smaller there. */
  @media ${noHoverQuery} {
    && {
      padding: 2px 5px;
    }
    button,
    a {
      flex: 0 1 44px;
      width: 44px;
      min-width: 0;
      height: 44px;
    }
    > [role='slider'] {
      height: 2.8rem;
    }
    .video-controls__row {
      flex-wrap: nowrap;
      gap: 0;
      margin-top: 0;
    }
    .video-controls__volume-slider {
      display: none;
    }
  }
  /* A narrow frame (a reply on a small phone, a small window) keeps every
     button: they move closer, then the time moves above the bar. */
  @container (max-width: 500px) {
    @media ${hoverQuery} {
      .video-controls__row {
        gap: 0.2rem;
      }
      .video-controls__volume-slider {
        display: none;
      }
    }
  }
  @container (max-width: 410px) {
    @media ${hoverQuery} {
      ${timeAboveBar}
    }
  }
  @container (max-width: 380px) {
    @media ${noHoverQuery} {
      ${timeAboveBar}
    }
  }
`;

// One row across the player: a column of six would not fit in a short frame.
const speedRowClass = css`
  position: absolute;
  right: 0.6rem;
  bottom: calc(100% + 4px);
  z-index: 1;
  display: flex;
  width: 36rem;
  max-width: calc(100% - 1.2rem);
  border-radius: 0.6rem;
  background: rgba(0, 0, 0, 0.92);
  && button {
    flex: 1 1 0;
    width: auto;
    min-width: 0;
    height: 44px;
    padding: 0;
    text-align: center;
  }

`;

const speedColumnClass = css`
  position: absolute;
  bottom: 3.4rem;
  right: 0;
  background: rgba(0, 0, 0, 0.9);
  border-radius: 0.6rem;
  padding: 0.4rem 0;
  min-width: 6rem;
  box-shadow: 0 0.4rem 1.2rem rgba(0, 0, 0, 0.5);
`;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function formatTime(totalSeconds: number) {
  if (!isFinite(totalSeconds) || totalSeconds < 0) totalSeconds = 0;
  const seconds = Math.floor(totalSeconds % 60);
  const minutes = Math.floor((totalSeconds / 60) % 60);
  const hours = Math.floor(totalSeconds / 3600);
  const mm = hours > 0 ? String(minutes).padStart(2, '0') : String(minutes);
  const ss = String(seconds).padStart(2, '0');
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

function VideoControls({
  quality,
  controller,
  playing,
  currentTime,
  duration,
  buffered,
  volume,
  muted,
  playbackRate,
  visible,
  isFullscreen,
  showCinema,
  cinemaLevel = 0,
  onSetCinemaLevel,
  showFullscreen,
  onToggleFullscreen,
  onActivity,
  accentColor = Color.logoBlue(),
  downloadUrl,
  touchSized = false
}: {
  quality?: Quality;
  controller: PlayerController;
  playing: boolean;
  currentTime: number;
  duration: number;
  buffered: number;
  volume: number;
  muted: boolean;
  playbackRate: number;
  visible: boolean;
  isFullscreen: boolean;
  showCinema?: boolean;
  cinemaLevel?: CinemaLevel;
  onSetCinemaLevel?: (level: CinemaLevel) => void;
  showFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  // any press or drag here, so the controls don't hide under a finger
  onActivity?: () => void;
  accentColor?: string;
  // a way to keep the file itself, where nothing else links to it
  downloadUrl?: string;
  // finger-sized buttons on a touch screen, and no volume slider there (phones
  // ignore it: the side buttons set the volume)
  touchSized?: boolean;
}) {
  const controlsRef = useRef<HTMLDivElement>(null);
  const speedRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [scrubbing, setScrubbing] = useState(false);
  const [scrubFraction, setScrubFraction] = useState(0);
  const [hoverFraction, setHoverFraction] = useState<number | null>(null);
  const [menu, setMenu] = useState<'speed' | 'quality'>();
  const speedOpen = menu === 'speed';
  const qualityOpen = menu === 'quality' && !!quality;
  const menuOpen = speedOpen || qualityOpen;

  const playedFraction =
    scrubbing && duration
      ? scrubFraction
      : duration
        ? clamp(currentTime / duration, 0, 1)
        : 0;
  const bufferedFraction = duration ? clamp(buffered / duration, 0, 1) : 0;
  const effectiveVolume = muted ? 0 : volume;
  const shown = visible || menuOpen || scrubbing;

  // A press anywhere else closes the speeds. On the video itself that is all it
  // does: it must not pause as well.
  useEffect(() => {
    if (!menuOpen) return;
    function handlePress(event: Event) {
      const target = event.target as Node;
      if (speedRef.current?.contains(target)) return;
      const onVideo =
        !controlsRef.current?.contains(target) &&
        controlsRef.current?.parentElement?.contains(target);
      if (event.type === 'click' && onVideo) event.stopPropagation();
      // Its click is still to come; closing now would let it through.
      if (event.type === 'pointerdown' && onVideo) return;
      setMenu(undefined);
    }
    document.addEventListener('pointerdown', handlePress, true);
    document.addEventListener('click', handlePress, true);
    return () => {
      document.removeEventListener('pointerdown', handlePress, true);
      document.removeEventListener('click', handlePress, true);
    };
  }, [menuOpen]);

  return (
    <div
      className={`video-controls ${css`
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        z-index: 4;
        padding: 0.4rem 1rem 0.6rem;
        background: rgba(0, 0, 0, 0.55);
        color: #fff;
        opacity: ${shown ? 1 : 0};
        transform: translateY(${shown ? '0' : '0.4rem'});
        transition:
          opacity 0.18s ease,
          transform 0.18s ease;
        pointer-events: ${shown ? 'auto' : 'none'};
        user-select: none;
        &:has(:focus-visible) {
          opacity: 1;
          transform: none;
          pointer-events: auto;
        }
        @media (prefers-reduced-motion: reduce) {
          transition: none;
        }
      `} ${touchSized ? touchSizedClass : ''}`}
      ref={controlsRef}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onPointerDown={onActivity}
      onPointerMove={onActivity}
      onPointerUp={onActivity}
    >
      <div
        ref={trackRef}
        className={css`
          position: relative;
          height: 1.6rem;
          display: flex;
          align-items: center;
          cursor: pointer;
          touch-action: none;
        `}
        onPointerDown={handleScrubPointerDown}
        onPointerMove={handleScrubPointerMove}
        onPointerUp={handleScrubPointerUp}
        onPointerCancel={() => setScrubbing(false)}
        onPointerLeave={() => setHoverFraction(null)}
        role="slider"
        tabIndex={0}
        aria-label="Video position"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration) || 0}
        aria-valuenow={Math.round(playedFraction * duration) || 0}
        aria-valuetext={`${formatTime(
          playedFraction * duration
        )} of ${formatTime(duration)}`}
      >
        <div
          className={css`
            position: relative;
            width: 100%;
            height: 0.45rem;
            border-radius: 0.45rem;
            background: rgba(255, 255, 255, 0.25);
            overflow: visible;
          `}
        >
          <div
            style={{
              width: `${bufferedFraction * 100}%`,
              // A pale theme colour (platinum, black) has to stand out from it.
              ...(touchSized ? { background: 'rgba(255, 255, 255, 0.18)' } : {})
            }}
            className={css`
              position: absolute;
              top: 0;
              left: 0;
              height: 100%;
              border-radius: 0.45rem;
              background: rgba(255, 255, 255, 0.45);
            `}
          />
          {hoverFraction !== null && !scrubbing && (
            <div
              style={{ width: `${hoverFraction * 100}%` }}
              className={css`
                position: absolute;
                top: 0;
                left: 0;
                height: 100%;
                border-radius: 0.45rem;
                background: rgba(255, 255, 255, 0.35);
              `}
            />
          )}
          <div
            style={{
              width: `${playedFraction * 100}%`,
              background: accentColor
            }}
            className={css`
              position: absolute;
              top: 0;
              left: 0;
              height: 100%;
              border-radius: 0.45rem;
            `}
          />
          <div
            style={{
              left: `${playedFraction * 100}%`,
              background: accentColor,
              opacity: scrubbing ? 1 : undefined
            }}
            className={`video-controls__thumb ${css`
              position: absolute;
              top: 50%;
              width: 1.3rem;
              height: 1.3rem;
              border-radius: 50%;
              transform: translate(-50%, -50%);
              box-shadow: 0 0 0.4rem rgba(0, 0, 0, 0.5);
            `}`}
          />
        </div>
      </div>

      <div
        className={`video-controls__row ${css`
          display: flex;
          align-items: center;
          gap: 1.2rem;
          margin-top: 0.2rem;
          @media ${noHoverQuery} {
            flex-wrap: wrap;
            gap: 0.5rem;
          }
        `}`}
      >
        <button
          type="button"
          aria-label={playing ? 'Pause' : 'Play'}
          className={controlButtonClass}
          onClick={() => (playing ? controller.pause() : controller.play())}
        >
          <Icon icon={playing ? 'pause' : 'play'} />
        </button>

        <div
          className={css`
            display: flex;
            align-items: center;
            gap: 0.4rem;
            @media ${hoverQuery} {
              .video-controls__volume-slider {
                width: 0;
                opacity: 0;
              }
              &:hover .video-controls__volume-slider,
              &:focus-within .video-controls__volume-slider {
                width: 6rem;
                opacity: 1;
              }
            }
          `}
        >
          <button
            type="button"
            aria-label={effectiveVolume === 0 ? 'Unmute' : 'Mute'}
            className={controlButtonClass}
            onClick={() => controller.toggleMute()}
          >
            <Icon icon={effectiveVolume === 0 ? 'volume-mute' : 'volume'} />
          </button>
          <div
            className={`video-controls__volume-slider ${css`
              width: 6rem;
              overflow: hidden;
              transition:
                width 0.2s ease,
                opacity 0.2s ease;
            `}`}
          >
            <div
              className={css`
                position: relative;
                height: 1.4rem;
                display: flex;
                align-items: center;
                cursor: pointer;
                touch-action: none;
              `}
              onPointerDown={handleVolumePointerDown}
              onPointerMove={handleVolumePointerMove}
              onPointerUp={(e) =>
                e.currentTarget.releasePointerCapture(e.pointerId)
              }
            >
              <div
                className={css`
                  position: relative;
                  width: 6rem;
                  height: 0.4rem;
                  border-radius: 0.4rem;
                  background: rgba(255, 255, 255, 0.3);
                `}
              >
                <div
                  style={{
                    width: `${effectiveVolume * 100}%`,
                    background: accentColor
                  }}
                  className={css`
                    position: absolute;
                    top: 0;
                    left: 0;
                    height: 100%;
                    border-radius: 0.4rem;
                  `}
                />
              </div>
            </div>
          </div>
        </div>

        <div
          className={`video-controls__time ${css`
            font-size: 1.1rem;
            font-variant-numeric: tabular-nums;
            white-space: nowrap;
          `}`}
        >
          {formatTime(scrubbing ? scrubFraction * duration : currentTime)}
          <span
            className={css`
              opacity: 0.7;
            `}
          >
            {' / '}
            {formatTime(duration)}
          </span>
        </div>

        <div
          className={`video-controls__space ${css`
            flex: 1;
          `}`}
        />

        <div
          ref={speedRef}
          className={
            touchSized
              ? css`
                  display: flex;
                  min-width: 0;
                  gap: 0.4rem;
                `
              : css`
                  display: flex;
                  position: relative;
                `
          }
          onKeyDown={(event) => {
            if (event.key === 'Escape' && menuOpen) {
              event.stopPropagation();
              setMenu(undefined);
              speedRef.current
                ?.querySelector<HTMLButtonElement>('[aria-expanded=true]')
                ?.focus();
            }
          }}
        >
          {quality && (
            <>
              <button
                type="button"
                aria-label="Video quality"
                aria-expanded={qualityOpen}
                className={cx(
                  controlButtonClass,
                  css`
                    width: auto;
                    padding: 0 0.5rem;
                    font-size: 1.1rem;
                    font-weight: 600;
                  `
                )}
                onClick={() => setMenu(qualityOpen ? undefined : 'quality')}
              >
                {quality.selected ? quality.selected + 'p' : 'Auto'}
              </button>
              {qualityOpen && (
                <div className={touchSized ? speedRowClass : speedColumnClass}>
                  {[0, ...quality.choices].map((height) => (
                    <button
                      key={height}
                      type="button"
                      aria-pressed={height === quality.selected}
                      className={css`
                        display: block;
                        width: 100%;
                        border: 0;
                        background: none;
                        color: white;
                        font-size: 1.15rem;
                        padding: 0.45rem 0.8rem;
                        cursor: pointer;
                        &:hover {
                          background: #ffffff26;
                        }
                        &[aria-pressed='true'] {
                          font-weight: 700;
                          text-decoration: underline;
                          text-underline-offset: 3px;
                        }
                      `}
                      onClick={() => {
                        quality.select(height);
                        setMenu(undefined);
                        speedRef.current?.querySelector('button')?.focus();
                      }}
                    >
                      {height ? height + 'p' : 'Auto'}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
          <button
            type="button"
            aria-label="Playback speed"
            aria-expanded={speedOpen}
            className={cx(
              controlButtonClass,
              css`
                width: auto;
                padding: 0 0.6rem;
                font-size: 1.1rem;
                font-weight: 600;
              `
            )}
            onClick={() => setMenu(speedOpen ? undefined : 'speed')}
          >
            {playbackRate}&times;
          </button>
          {speedOpen && (
            <div className={touchSized ? speedRowClass : speedColumnClass}>
              {PLAYBACK_RATES.map((rate) => (
                <button
                  key={rate}
                  type="button"
                  className={css`
                    display: block;
                    width: 100%;
                    text-align: left;
                    padding: 0.5rem 1rem;
                    background: none;
                    border: none;
                    color: ${rate === playbackRate ? accentColor : '#fff'};
                    font-size: 1.1rem;
                    font-weight: ${rate === playbackRate ? 700 : 400};
                    cursor: pointer;
                    &:hover {
                      background: rgba(255, 255, 255, 0.12);
                    }
                  `}
                  onClick={() => {
                    controller.setPlaybackRate(rate);
                    setMenu(undefined);
                  }}
                >
                  {rate === 1 && !touchSized ? 'Normal' : `${rate}×`}
                </button>
              ))}
            </div>
          )}
        </div>

        {showCinema &&
          getCinemaToggles(cinemaLevel).map((toggle) => (
            <button
              key={toggle.key}
              type="button"
              aria-label={toggle.label}
              title={toggle.title}
              className={cx(
                controlButtonClass,
                css`
                  color: ${cinemaLevel ? accentColor : '#fff'};
                `
              )}
              onClick={() => onSetCinemaLevel?.(toggle.nextLevel)}
            >
              <Icon icon={toggle.icon} />
            </button>
          ))}

        {downloadUrl && (
          <a
            href={downloadUrl}
            download
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Download the video"
            title="Download"
            className={controlButtonClass}
          >
            <Icon icon="download" />
          </a>
        )}

        {showFullscreen && (
          <button
            type="button"
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            className={controlButtonClass}
            onClick={() => onToggleFullscreen?.()}
          >
            <Icon icon={isFullscreen ? 'compress' : 'expand'} />
          </button>
        )}
      </div>
    </div>
  );

  function fractionFromEvent(
    event: React.PointerEvent,
    el: HTMLElement | null
  ) {
    const target = el || (event.currentTarget as HTMLElement);
    const rect = target.getBoundingClientRect();
    return clamp((event.clientX - rect.left) / rect.width, 0, 1);
  }

  function handleScrubPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!duration) return;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // setPointerCapture can throw for synthetic/invalid pointer ids
    }
    const fraction = fractionFromEvent(event, trackRef.current);
    setScrubbing(true);
    setScrubFraction(fraction);
    controller.seekTo(fraction * duration);
  }

  function handleScrubPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!duration) return;
    const fraction = fractionFromEvent(event, trackRef.current);
    if (scrubbing) {
      setScrubFraction(fraction);
      controller.seekTo(fraction * duration);
    } else if (event.pointerType === 'mouse' && canHover()) {
      setHoverFraction(fraction);
    }
  }

  function handleScrubPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    if (scrubbing) {
      const fraction = fractionFromEvent(event, trackRef.current);
      controller.seekTo(fraction * duration);
      setScrubbing(false);
    }
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // pointer capture may already be released
    }
  }

  function handleVolumePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // setPointerCapture can throw for synthetic/invalid pointer ids
    }
    applyVolume(event);
  }

  function handleVolumePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (event.buttons === 1) {
      applyVolume(event);
    }
  }

  function applyVolume(event: React.PointerEvent<HTMLDivElement>) {
    const fraction = fractionFromEvent(event, event.currentTarget);
    controller.setMuted(false);
    controller.setVolume(fraction);
  }
}

export default memo(VideoControls);
