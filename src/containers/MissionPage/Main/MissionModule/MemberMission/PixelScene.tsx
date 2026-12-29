import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import PixelIcon from '~/containers/Home/GrammarGameModal/Quest/PixelIcon';
import { AUDIO_CHOICE_EVENT, isQuestMuted, playQuestSound, setQuestMuted } from '~/containers/Home/GrammarGameModal/Quest/sfx';
import { playSceneSound } from './pixelSound';
import { BUDDIES, PALETTE } from './sprites';

const W = 320;
const H = 140;
const CX = 164;
const FLOOR = 113;
export const BOOM = 1.35; // seconds from a right answer to the burst
const INK = '#0b0a1f';
const PAGE = '#fff3cf';
const CONFETTI = ['#ffe12a', '#43ebd8', '#f43736', '#fff', '#61e265'];
const COINS = ['#ffe12a', '#ffcf3a', '#c9861f', '#fff6c8', '#ffe12a'];

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const rnd = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5;
  return s - Math.floor(s);
};

// The prize for beating a page: its sleeping character wakes up and celebrates.
export default function PixelScene({
  page,
  art,
  word = '',
  label,
  waiting = false
}: {
  page: string;
  art: string;
  word?: string;
  label: string;
  // still asleep: it plays once this turns false
  waiting?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wordRef = useRef(word);
  wordRef.current = word;
  const waitingRef = useRef(waiting);
  waitingRef.current = waiting;
  const [muted, setMuted] = useState(isQuestMuted);
  const hushRef = useRef(() => {});
  // two scenes can be on one page: a switch on either is a switch on both
  useEffect(() => {
    const sync = () => {
      const quiet = isQuestMuted();
      setMuted(quiet);
      if (quiet) hushRef.current();
    };
    window.addEventListener(AUDIO_CHOICE_EVENT, sync);
    return () => window.removeEventListener(AUDIO_CHOICE_EVENT, sync);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const c = canvas?.getContext('2d');
    if (!canvas || !c) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frame = 0;
    let last = 0;
    let seen = true;
    let gone = false;
    const observer = new IntersectionObserver((entries) => {
      seen = entries[entries.length - 1].isIntersecting;
    });
    observer.observe(canvas);
    const image = new Image();
    // built files come from another address, and its pixels are read below
    image.crossOrigin = 'anonymous';
    image.src = art;
    Promise.all([
      image.decode().catch(() => null),
      loadFont('30px MissionTitle').catch(() => null)
    ]).then(() => {
      if (gone) return;
      const night = backdrop(image, true);
      const day = backdrop(image, false);
      const title = titlePixels(
        page === 'copy' ? "IT'S AWAKE!" : BUDDIES[page]?.title || ''
      );
      // it starts once the pictures are here, so nothing is missed
      let start = 0;
      const wake = () => {
        start = performance.now();
        if (seen) hushRef.current = playSceneSound(page, { boom: BOOM, letters: Math.min(20, (wordRef.current || '●●●●●●●●●').length), calm });
      };
      if (!waitingRef.current) wake();
      const loop = (now: number) => {
        frame = requestAnimationFrame(loop);
        if (!start && !waitingRef.current) wake();
        if (!seen || now - last < 33) return;
        last = now;
        draw(c, now, { night, day, title, calm, asleep: !start, page, start, word: wordRef.current });
      };
      frame = requestAnimationFrame(loop);
    });
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      hushRef.current();
      observer.disconnect();
    };
  }, [art, page]);

  return (
    <div style={{ position: 'relative' }}>
      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        role="img"
        aria-label={label}
        style={{ display: 'block', width: '100%', imageRendering: 'pixelated' }}
      />
      <button
        type="button"
        className={soundButton}
        aria-label={muted ? 'Turn sound on' : 'Turn sound off'}
        aria-pressed={!muted}
        onClick={() => {
          if (!muted) hushRef.current();
          setQuestMuted(!muted);
          setMuted(!muted);
          if (muted) playQuestSound('select');
        }}
      >
        <PixelIcon name={muted ? 'soundOff' : 'soundOn'} />
      </button>
    </div>
  );
}

const soundButton = css`
  position: absolute;
  right: 0.8rem;
  bottom: 0.8rem;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 4.4rem;
  height: 4.4rem;
  padding: 0;
  border: 2px solid #fff3cf;
  border-radius: 8px;
  background: #0b0a1f;
  cursor: pointer;
`;

async function loadFont(font: string) {
  await document.fonts.load(font);
}

// the painted background, pixelated twice: asleep and awake
function backdrop(image: HTMLImageElement, dark: boolean) {
  const o = document.createElement('canvas');
  o.width = W;
  o.height = H;
  const g = o.getContext('2d')!;
  g.fillStyle = dark ? '#16244a' : '#58b9d6';
  g.fillRect(0, 0, W, H);
  if (image.naturalWidth) g.drawImage(image, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H);
  const p = d.data;
  for (let k = 0; k < p.length; k += 4) {
    for (let j = 0; j < 3; j++) {
      const v = dark
        ? p[k + j] * [0.32, 0.42, 0.62][j]
        : p[k + j] * [1.1, 1.08, 0.97][j] + 6;
      p[k + j] = Math.round(v / 20) * 20;
    }
  }
  g.putImageData(d, 0, 0);
  return o;
}

function titlePixels(text: string) {
  const o = document.createElement('canvas');
  o.width = 260;
  o.height = 38;
  const g = o.getContext('2d')!;
  g.font = '27px MissionTitle, Impact, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 130, 19);
  const { data } = g.getImageData(0, 0, 260, 38);
  const points: number[][] = [];
  for (let y = 0; y < 38; y++) {
    for (let x = 0; x < 260; x++) {
      if (data[(y * 260 + x) * 4 + 3] > 110) points.push([x - 130, y - 19]);
    }
  }
  return points;
}

function draw(
  c: CanvasRenderingContext2D,
  now: number,
  o: {
    night: HTMLCanvasElement;
    day: HTMLCanvasElement;
    title: number[][];
    calm: boolean;
    asleep: boolean;
    page: string;
    start: number;
    word: string;
  }
) {
  const { calm } = o;
  const R = (x: number, y: number, w: number, h: number, f: string) => {
    c.fillStyle = f;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  const t = now / 1000;
  const s = o.asleep ? 0 : calm ? 9 : Math.max(0, now - o.start) / 1000;
  const awake = s >= BOOM;
  let sx = 0;
  let sy = 0;
  if (s > 0.6 && !awake) sx = Math.round((rnd(now) - 0.5) * 3);
  if (awake && s < BOOM + 0.35) {
    sx = Math.round((rnd(now) - 0.5) * 9);
    sy = Math.round((rnd(now + 3) - 0.5) * 7);
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalAlpha = 1;
  c.drawImage(o.night, 0, 0);
  if (awake) {
    c.globalAlpha = clamp((s - BOOM) * 2.2);
    c.drawImage(o.day, 0, 0);
    c.globalAlpha = 1;
  }
  c.setTransform(1, 0, 0, 1, sx, sy);
  if (awake) {
    const k = clamp((s - BOOM) * 4);
    c.globalAlpha = calm ? 0.12 : 0.14 + 0.42 * clamp(1 - (s - BOOM) / 1.8);
    ['#ffe12a', '#ffe98a', '#fff3c4', '#fffdf0'].forEach((f, n) => {
      const w = (74 - n * 17) * k;
      R(CX - w / 2, 0, w, FLOOR, f);
    });
    c.globalAlpha = 1;
    if (!calm && s < BOOM + 0.9) {
      for (let a = 0; a < 48; a++) {
        const r = (s - BOOM) * 230;
        const q = (a / 48) * Math.PI * 2;
        R(CX + Math.cos(q) * r, FLOOR - 30 + Math.sin(q) * r * 0.55, 4, 4, a % 2 ? '#43ebd8' : '#fff');
      }
    }
  }
  for (let n = 0; n < (awake ? 20 : 9); n++) {
    const a = (calm ? 0 : t) * (0.3 + rnd(n) * 0.4) + n * 9;
    if (Math.sin(a * 3) <= -0.3) continue;
    R(rnd(n + 4) * W + Math.sin(a) * 12, 20 + rnd(n + 9) * 85 + Math.cos(a * 1.3) * 8, 2, 2, awake ? '#fff3a0' : '#6fd9b0');
  }
  const u = s - BOOM;
  const hop = calm || !awake
    ? 0
    : u < 0.7
      ? Math.sin((u / 0.7) * Math.PI) * 24
      : u < 1.1
        ? Math.sin(((u - 0.7) / 0.4) * Math.PI) * 8
        : Math.max(0, Math.sin(t * 2.6)) * 4;
  const breath = calm || awake ? 0 : Math.round(Math.sin(t * 1.8) * 1.2);
  if (o.page === 'copy') {
    if (awake) openBook(R, CX, FLOOR - hop, t, calm, calm ? 1 : clamp(u * 5));
    else closedBook(R, CX, FLOOR, breath);
  } else {
    buddy(R, BUDDIES[o.page]?.[awake ? 'b' : 'a'] || [], CX, FLOOR - hop, breath, hop);
  }
  if (!awake && !calm && o.page !== 'chest') {
    // the answer flies in: the letters themselves, or sparks
    c.font = '700 13px Ubuntu, sans-serif';
    c.textAlign = 'center';
    [...(o.word || '●●●●●●●●●')].slice(0, 20).forEach((ch, n) => {
      const q = clamp((s - n * 0.03) / 0.6);
      if (q <= 0 || q >= 1) return;
      const x0 = 60 + n * 12;
      const x = Math.round(x0 + (CX - x0) * q * q + Math.sin(q * 7 + n) * 10 * (1 - q));
      const y = Math.round(H + 6 + (FLOOR - 32 - H) * q * q - Math.sin(q * Math.PI) * 34);
      c.fillStyle = INK;
      c.fillText(ch, x + 1, y + 1);
      c.fillStyle = '#ffe12a';
      c.fillText(ch, x, y);
    });
  }
  if (!awake) return;
  if (!calm && u < 2.6) {
    for (let n = 0; n < 70; n++) {
      const a = -Math.PI * rnd(n + 1);
      const v = 60 + rnd(n + 30) * 130;
      const y = FLOOR - 34 + Math.sin(a) * v * u + 75 * u * u;
      const z = 2 + (n % 3);
      if (y < H && u < 1 + rnd(n) * 1.6) {
        R(CX + Math.cos(a) * v * u, y, z, z, (o.page === 'chest' ? COINS : CONFETTI)[n % 5]);
      }
    }
  }
  if (u > 0.5 || calm) {
    const drop = calm ? 0 : Math.round(Math.pow(1 - clamp((u - 0.5) / 0.22), 2) * -40);
    const layers: [number, number, string][] = [
      [2, 3, '#f43736'], [-1, 0, INK], [1, 0, INK], [0, -1, INK], [0, 1, INK], [0, 0, '#ffe12a']
    ];
    for (const [dx, dy, f] of layers) {
      c.fillStyle = f;
      for (const [x, y] of o.title) c.fillRect(CX + x + dx, 17 + y + dy + drop, 1, 1);
    }
  }
  if (s < BOOM + 0.2 && !calm) {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 0.75 * (1 - (s - BOOM) / 0.2);
    R(0, 0, W, H, '#fff');
    c.globalAlpha = 1;
  }
}

type Rect = (x: number, y: number, w: number, h: number, f: string) => void;

function buddy(R: Rect, rows: string[], x: number, y: number, breath: number, hop: number) {
  const px = 4;
  R(x - 26, FLOOR, 52 - hop * 0.6, 3, 'rgba(0,0,0,0.45)');
  rows.forEach((row, j) => {
    // breathing lifts the top half
    const lift = j < 8 ? breath : 0;
    [...row].forEach((key, i) => {
      if (PALETTE[key]) R(x - 32 + i * px, y - 64 + j * px - lift, px, px, PALETTE[key]);
    });
  });
}

function closedBook(R: Rect, x: number, floor: number, breath: number) {
  const h = 64 + breath;
  const y = floor - h;
  R(x - 31, floor - 1, 66, 3, 'rgba(0,0,0,0.5)');
  R(x - 32, y - 1, 64, h + 2, INK);
  R(x + 24, y + 3, 10, h - 5, INK);
  R(x + 24, y + 4, 8, h - 7, '#e3c48c');
  for (let k = 6; k < h - 6; k += 4) R(x + 24, y + k, 8, 1, '#b98f55');
  R(x - 31, y, 56, h, '#c23b3b');
  R(x - 31, y, 8, h, '#8e2440');
  R(x - 22, y, 47, 2, '#ee6a52');
  R(x - 31, floor - 3, 56, 3, '#8e2440');
  R(x - 23, y + 2, 1, h - 5, INK);
  for (const d of [0, h - 10]) {
    R(x + 14, y + d, 11, 10, '#ffcf3a');
    R(x + 16, y + d + 2, 7, 6, '#c9861f');
  }
  for (const e of [-14, 6]) {
    R(x + e, y + 29, 10, 2, INK);
    R(x + e + 1, y + 31, 2, 1, INK);
    R(x + e + 7, y + 31, 2, 1, INK);
  }
  R(x - 17, y + 35, 5, 3, '#ee6a52');
  R(x + 15, y + 35, 5, 3, '#ee6a52');
  R(x - 3, y + 39, 6, 2, INK);
  R(x - 2, y + 10, 4, 12, '#ffcf3a');
  R(x - 6, y + 14, 12, 4, '#ffcf3a');
}

function openBook(R: Rect, x: number, floor: number, t: number, calm: boolean, open: number) {
  const w = 16 + 36 * open;
  const flap = calm ? 0 : Math.sin(t * 5) * 3;
  const y = floor - 62;
  R(x - w * 0.75, FLOOR + 1, w * 1.5, 3, 'rgba(0,0,0,0.4)');
  for (const s of [-1, 1]) {
    for (let k = 0; k < w; k += 2) {
      const u = k / w;
      const lift = Math.round(-9 * Math.sin(u * Math.PI * 0.9) + u * (4 - flap));
      const px = s > 0 ? x + k : x - k - 2;
      R(px, y + 6 + lift, 2, 56, INK);
      R(px, y + 8 + lift, 2, 52, s < 0 ? '#8e2440' : '#c23b3b');
      R(px, y + 3 + lift, 2, 50, INK);
      R(px, y + 4 + lift, 2, 48, u < 0.1 ? '#e3c48c' : PAGE);
      if (u > 0.16 && u < 0.84 && k % 8 !== 6) {
        R(px, y + 38 + lift, 2, 1, '#c69f68');
        R(px, y + 43 + lift, 2, 1, '#c69f68');
      }
    }
  }
  const blink = !calm && t % 3.2 < 0.13;
  for (const s of [-1, 1]) {
    const ex = x + s * 20 - 6;
    if (blink) R(ex, y + 17, 12, 2, INK);
    else {
      R(ex, y + 9, 12, 16, INK);
      R(ex + 2, y + 11, 4, 5, '#fff');
      R(ex + 7, y + 19, 3, 3, '#5fd8ff');
    }
    R(x + s * 35 - 4, y + 24, 8, 4, '#ff9c8a');
  }
  R(x - 8, y + 22, 16, 2, INK);
  R(x - 7, y + 24, 14, 7, INK);
  R(x - 5, y + 27, 10, 4, '#ff5d6c');
  R(x - 6, y + 24, 12, 2, '#fff');
}
