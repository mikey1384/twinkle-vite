import React, { useEffect, useRef, useState } from 'react';
import { SHOWCASE_COPY, type ShowcaseLang } from './copy';

interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  c: string;
  tr: number[];
  sq: number;
}

interface Spark {
  x: number;
  y: number;
  l: number;
  s: number;
  p: number;
}

const COLORS = ['#418ceb', '#28b62c', '#ff8c00', '#ffcb32', '#61e265'];

function star4(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r * 0.28, y - r * 0.28);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x + r * 0.28, y + r * 0.28);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r * 0.28, y + r * 0.28);
  ctx.lineTo(x - r, y);
  ctx.lineTo(x - r * 0.28, y - r * 0.28);
  ctx.closePath();
  ctx.fill();
}

export default function TasteSandbox({
  lang,
  paused
}: {
  lang: ShowcaseLang;
  paused: boolean;
}) {
  const copy = SHOWCASE_COPY[lang];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [starTrail, setStarTrail] = useState(false);
  const [bouncy, setBouncy] = useState(false);
  const [calm, setCalm] = useState(false);

  const optsRef = useRef({ starTrail: false, bouncy: false, calm: false });
  optsRef.current = { starTrail, bouncy, calm };
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let w = 300;
    let h = 158;
    let ctx: CanvasRenderingContext2D | null = null;
    let raf = 0;
    let last = 0;
    let visible = true;
    let colorIdx = 0;
    let balls: Ball[] = [];
    let sparks: Spark[] = [];

    function fit() {
      if (!cv) return;
      const r = cv.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      const d = Math.min(2, window.devicePixelRatio || 1);
      w = r.width;
      h = r.height;
      cv.width = Math.max(1, Math.round(w * d));
      cv.height = Math.max(1, Math.round(h * d));
      ctx = cv.getContext('2d');
      ctx?.setTransform(d, 0, 0, d, 0, 0);
    }

    function addBall(x: number, y: number) {
      const b: Ball = {
        x,
        y,
        vx: (Math.random() - 0.5) * 140,
        vy: -30 - Math.random() * 60,
        r: 6 + Math.random() * 5,
        c: COLORS[colorIdx++ % COLORS.length],
        tr: [],
        sq: 0
      };
      balls.push(b);
      if (balls.length > 14) balls.shift();
    }

    fit();
    for (let i = 0; i < 6; i++) {
      addBall(w * (0.16 + i * 0.14), 24 + (i % 3) * 28);
    }

    const onPointerDown = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      addBall(e.clientX - r.left, e.clientY - r.top);
    };
    cv.addEventListener('pointerdown', onPointerDown);

    const ro =
      typeof ResizeObserver === 'function'
        ? new ResizeObserver(() => fit())
        : null;
    ro?.observe(cv);

    const io =
      typeof IntersectionObserver === 'function'
        ? new IntersectionObserver(
            (entries) => {
              visible = Boolean(entries[0]?.isIntersecting);
            },
            { threshold: 0.05 }
          )
        : null;
    io?.observe(cv);

    function step(ts: number) {
      raf = requestAnimationFrame(step);
      if (!ctx || !visible || pausedRef.current) {
        last = ts;
        return;
      }
      const { starTrail: isStar, bouncy: isBouncy, calm: isCalm } = optsRef.current;
      const rawDt = last ? Math.min(0.033, (ts - last) / 1000) : 0.016;
      last = ts;
      const dt = reduced ? 0 : rawDt * (isCalm ? 0.42 : 1);

      if (dt > 0) {
        for (const b of balls) {
          b.vy += 860 * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          const bounce = isBouncy ? 0.97 : 0.84;
          if (b.x < b.r) {
            b.x = b.r;
            b.vx = Math.abs(b.vx) * bounce;
          }
          if (b.x > w - b.r) {
            b.x = w - b.r;
            b.vx = -Math.abs(b.vx) * bounce;
          }
          if (b.y < b.r) {
            b.y = b.r;
            b.vy = Math.abs(b.vy) * bounce;
          }
          if (b.y > h - b.r) {
            const impact = Math.abs(b.vy);
            b.y = h - b.r;
            b.vy = -impact * bounce;
            b.vx *= 0.996;
            if (isBouncy) {
              const want = Math.sqrt(2 * 860 * h * (0.52 + Math.random() * 0.32));
              if (-b.vy < want) b.vy = -want;
              b.sq = 1;
            } else if (impact < 90) {
              b.vy = -Math.sqrt(2 * 860 * h * (0.35 + Math.random() * 0.25));
            } else if (impact > 120) {
              b.sq = Math.min(1, impact / 850);
            }
          }
          b.sq = Math.max(0, b.sq - dt * 5);
          b.tr.push(b.x, b.y);
          const maxTr = isStar ? 56 : 34;
          while (b.tr.length > maxTr) b.tr.splice(0, 2);
          if (isStar && Math.hypot(b.vx, b.vy) > 35 && Math.random() < 0.5) {
            sparks.push({
              x: b.x + (Math.random() - 0.5) * b.r * 1.4,
              y: b.y + (Math.random() - 0.5) * b.r * 1.4,
              l: 1,
              s: 1.5 + Math.random() * 2.2,
              p: Math.random() * 6
            });
          }
        }
        for (const s of sparks) {
          s.l -= dt * 1.1;
          s.y -= dt * 6;
        }
        sparks = sparks.filter((s) => s.l > 0).slice(-260);
      }

      // Draw warm sage-dark night studio grid (matching showcase-preview.html)
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x < w; x += 28) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, h);
      }
      for (let y = 0; y < h; y += 28) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(w, y + 0.5);
      }
      ctx.stroke();

      ctx.lineCap = 'round';
      for (const b of balls) {
        const L = b.tr.length;
        for (let i = 2; i < L; i += 2) {
          ctx.strokeStyle = isStar ? '#ffcb32' : b.c;
          ctx.globalAlpha = (i / L) * (isStar ? 0.52 : 0.34);
          ctx.lineWidth = b.r * (isStar ? 0.72 : 0.9) * (i / L);
          ctx.beginPath();
          ctx.moveTo(b.tr[i - 2], b.tr[i - 1]);
          ctx.lineTo(b.tr[i], b.tr[i + 1]);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      for (const s of sparks) {
        ctx.globalAlpha = Math.max(0, s.l);
        ctx.fillStyle = '#fff8e1';
        star4(ctx, s.x, s.y, s.s * (0.7 + 0.3 * Math.sin(ts / 120 + s.p)));
      }
      ctx.globalAlpha = 1;

      for (const b of balls) {
        ctx.save();
        ctx.translate(b.x, b.y);
        const sx = 1 + b.sq * 0.22;
        const sy = 1 - b.sq * 0.2;
        ctx.scale(sx, sy);
        ctx.fillStyle = b.c;
        ctx.beginPath();
        ctx.arc(0, 0, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.arc(-b.r * 0.3, -b.r * 0.3, b.r * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      cv.removeEventListener('pointerdown', onPointerDown);
      ro?.disconnect();
      io?.disconnect();
    };
  }, []);

  return (
    <>
      <div className="ls-taste">
        <canvas ref={canvasRef} aria-label={copy.step2Aria} />
        <span className="ls-tlive">LIVE</span>
      </div>
      <p className="ls-ttry">{copy.step2Try}</p>
      <div className="ls-tchips">
        <button
          type="button"
          className="ls-tc"
          aria-pressed={starTrail}
          onClick={() => setStarTrail((v) => !v)}
        >
          {copy.tasteStar}
        </button>
        <button
          type="button"
          className="ls-tc"
          aria-pressed={bouncy}
          onClick={() => setBouncy((v) => !v)}
        >
          {copy.tasteBouncy}
        </button>
        <button
          type="button"
          className="ls-tc"
          aria-pressed={calm}
          onClick={() => setCalm((v) => !v)}
        >
          {copy.tasteCalm}
        </button>
      </div>
    </>
  );
}
