import React, { useEffect, useRef, useState } from 'react';
import Icon from '~/components/Icon';
import { readyUrl, type Take, type Shot } from './api';

function clock(t: number) {
  return [Math.floor(t / 60), Math.floor(t % 60)]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}
export function Tool({
  label,
  icon,
  ...props
}: {
  label: string;
  icon: string;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className="tool"
      {...props}
    >
      <Icon icon={icon} />
    </button>
  );
}
export default function Cut({
  shots,
  takes,
  index,
  select,
  paused,
  add,
  onExpired
}: {
  shots: Shot[];
  takes: Take[];
  index: number;
  select: (index: number) => void;
  paused: boolean;
  add?: () => void;
  onExpired: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, play] = useState(false);
  const [muted, setMuted] = useState(false);
  const [position, seek] = useState(0);
  const shot = shots[index];
  const total = shots.reduce((n, s) => n + s.seconds, 0);
  const offset = shots.slice(0, index).reduce((n, s) => n + s.seconds, 0);
  const url = shot && readyUrl(takes, shot);
  const advancing = useRef(false);
  const desired = useRef(0);
  const elapsed = Math.min(position, shot?.seconds || 0);
  useEffect(() => {
    if (paused) play(false);
  }, [paused]);
  useEffect(() => {
    if (video.current) {
      video.current.muted = muted;
    }
  }, [muted, shot?.id, url]);
  useEffect(() => {
    const el = video.current;
    if (!el) return;
    if (!playing || paused) {
      el.pause();
      return;
    }
    let active = true;
    void el.play().catch((err: unknown) => {
      if (!active) return;
      const errName = (err as { name?: string } | null)?.name;
      if (!el.muted && errName === 'NotAllowedError') {
        el.muted = true;
        setMuted(true);
        void el.play().catch(() => {
          if (active) play(false);
        });
        return;
      }
      play(false);
    });
    return () => {
      active = false;
    };
  }, [playing, url, paused, shot?.id]);
  useEffect(() => {
    advancing.current = false;
    seek(desired.current);
    desired.current = 0;
  }, [shot?.id]);
  useEffect(() => {
    if (playing && !paused && shot && !url) {
      const timer = window.setTimeout(() => tick(position + 0.1), 100);
      return () => window.clearTimeout(timer);
    }
  });
  if (!shot)
    return (
      <div className="screen">
        <div className="empty">
          <h2>Start with one shot.</h2>
          <p>Describe the scene and how you want it to feel.</p>
          {add && (
            <button className="tool primary" onClick={add}>
              Add first shot
            </button>
          )}
        </div>
      </div>
    );
  return (
    <>
      <div className={url ? 'screen video-screen' : 'screen'}>
        {url ? (
          <div className="video-viewport">
            <video
              key={shot.id}
              ref={video}
              muted={muted}
              playsInline
              preload="auto"
              src={url}
              onLoadedMetadata={(e) => {
                if (position) e.currentTarget.currentTime = position;
              }}
              onTimeUpdate={(e) => {
                if (playing) tick(e.currentTarget.currentTime);
              }}
              onEnded={advance}
              onError={() => {
                play(false);
                onExpired();
              }}
            />
            <span className="overlay">AI-generated · Shot {index + 1}</span>
          </div>
        ) : (
          <div className="empty">
            <strong>{shot.title}</strong>
            <p>{shot.prompt || 'Add a direction in Edit shot.'}</p>
            <small>
              {shot.assetId ? 'Loading take…' : 'Storyboard · No take selected'}
            </small>
          </div>
        )}
      </div>
      <div className="transport">
        <Tool
          icon="arrow-left"
          label="Previous shot"
          disabled={!index}
          onClick={() => jump(index - 1, 0)}
        />
        <Tool
          className="tool play"
          icon={playing ? 'pause' : 'play'}
          label={playing ? 'Pause' : 'Play cut'}
          onClick={() => {
            if (!playing && offset + elapsed >= total) jump(0, 0);
            play(!playing);
          }}
        />
        <Tool
          icon={muted ? 'volume-mute' : 'volume-up'}
          label={muted ? 'Unmute audio' : 'Mute audio'}
          aria-pressed={muted}
          onClick={() => setMuted((m) => !m)}
        />
        <Tool
          icon="arrow-right"
          label="Next shot"
          disabled={index === shots.length - 1}
          onClick={() => jump(index + 1, 0)}
        />
        <input
          type="range"
          aria-label="Playhead"
          min={0}
          max={total}
          step={0.05}
          value={offset + elapsed}
          onChange={(e) => {
            let t = Number(e.target.value),
              i = 0;
            while (i < shots.length - 1 && t >= shots[i].seconds)
              t -= shots[i++].seconds;
            jump(i, t);
          }}
        />
        <span>
          {clock(offset + elapsed)} / {clock(total)}
        </span>
      </div>
      {url && shot.prompt && (
        <div className="direction">
          <b>Direction</b>
          <p>{shot.prompt}</p>
        </div>
      )}
    </>
  );
  function jump(i: number, time: number) {
    play(false);
    select(i);
    seek(time);
    if (i !== index) desired.current = time;
    else if (video.current) video.current.currentTime = time;
  }
  function tick(time: number) {
    if (time >= shot.seconds) advance();
    else seek(time);
  }
  function advance() {
    if (advancing.current) return;
    advancing.current = true;
    if (index + 1 === shots.length) {
      video.current?.pause();
      play(false);
      seek(shot.seconds);
      advancing.current = false;
    } else select(index + 1);
  }
}
