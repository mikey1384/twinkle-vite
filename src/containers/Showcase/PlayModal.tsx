import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  SHOWCASE_COPY,
  type ShowcaseGameItem,
  type ShowcaseLang
} from './copy';
import { ShowcasePosterArt } from './cardArt';

function toSafeHttpsUrl(raw: string): string | null {
  try {
    const parsed = new URL(String(raw || '').trim());
    if (parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export default function PlayModal({
  game,
  lang,
  onClose,
  onPlayStarted,
  onPlay30s,
  onNudgeClick
}: {
  game: ShowcaseGameItem | null;
  lang: ShowcaseLang;
  onClose: (playedMs: number, skipStrip?: boolean) => void;
  onPlayStarted: (game: ShowcaseGameItem) => void;
  onPlay30s: (game: ShowcaseGameItem) => void;
  onNudgeClick: (game: ShowcaseGameItem) => void;
}) {
  const copy = SHOWCASE_COPY[lang];
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [nudgeVisible, setNudgeVisible] = useState(false);
  const openedAtRef = useRef<number>(0);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const startedFiredRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const onPlay30sRef = useRef(onPlay30s);
  onCloseRef.current = onClose;
  onPlay30sRef.current = onPlay30s;

  const safeUrl = useMemo(
    () => (game ? toSafeHttpsUrl(game.url) : null),
    [game]
  );

  useEffect(() => {
    if (!game || !safeUrl) return;
    const prevFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setIframeLoaded(false);
    setNudgeVisible(false);
    startedFiredRef.current = false;
    openedAtRef.current = performance.now();

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current(performance.now() - openedAtRef.current, false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    closeBtnRef.current?.focus({ preventScroll: true });

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      if (prevFocus && prevFocus.isConnected && prevFocus !== document.body) {
        prevFocus.focus({ preventScroll: true });
      }
    };
  }, [game, safeUrl]);

  useEffect(() => {
    if (!game || !safeUrl || !iframeLoaded) return;
    const nudgeTimer = window.setTimeout(() => {
      setNudgeVisible(true);
      onPlay30sRef.current(game);
    }, 30_000);
    return () => window.clearTimeout(nudgeTimer);
  }, [game, safeUrl, iframeLoaded]);

  if (!game || !safeUrl) return null;

  return (
    <div
      className="ls-modal is-on"
      role="dialog"
      aria-modal="true"
      aria-label={game.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose(performance.now() - openedAtRef.current, false);
        }
      }}
    >
      <div className="ls-mwin">
        <div className="ls-mb-bar">
          <span className="ls-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span className="ls-url">
            <b>{game.host}</b>
          </span>
          <a
            className="ls-open-tab"
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            {copy.openNewTab} ↗
          </a>
          <button
            ref={closeBtnRef}
            className="ls-mclose"
            type="button"
            aria-label={copy.modalClose}
            onClick={() =>
              onClose(performance.now() - openedAtRef.current, false)
            }
          >
            ✕
          </button>
        </div>

        <div className="ls-gwrap">
          {!iframeLoaded ? (
            <div className="ls-gposter" aria-live="polite">
              <div className="ls-gposter-art">
                <ShowcasePosterArt
                  gameKey={game.key}
                  thumbnailUrl={game.thumbnailUrl}
                  title={game.title}
                />
              </div>
              <div className="ls-gposter-pill">
                <span className="ls-gposter-dot" aria-hidden="true" />
                <span>{copy.modalLoading}</span>
              </div>
            </div>
          ) : null}

          <iframe
            className={`ls-giframe${iframeLoaded ? ' is-ready' : ''}`}
            title={game.title}
            src={safeUrl}
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-pointer-lock allow-downloads"
            allow="accelerometer; autoplay; fullscreen; gamepad; microphone; clipboard-write; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            onLoad={() => {
              setIframeLoaded(true);
              if (!startedFiredRef.current) {
                startedFiredRef.current = true;
                onPlayStarted(game);
              }
            }}
          />
        </div>

        <div className={`ls-nudge${nudgeVisible ? ' is-on' : ''}`}>
          <span>{copy.nudge}</span>
          <button
            type="button"
            className="ls-btn ls-btn-primary ls-btn-sm"
            onClick={() => {
              onNudgeClick(game);
              onClose(performance.now() - openedAtRef.current, true);
            }}
          >
            {copy.ctaStart}
          </button>
        </div>
      </div>
    </div>
  );
}
