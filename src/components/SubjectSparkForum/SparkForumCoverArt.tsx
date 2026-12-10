import React, { useId, useMemo } from 'react';
import { css, cx } from '@emotion/css';
import type { SparkForumCoverKey } from '~/helpers/subjectSparkForum';

// Six crafted atmospheric covers from the approved Phase 2 preview. Pure
// inline SVG (no network, no images), deterministic per cover, with motion
// limited to CSS that honors prefers-reduced-motion.

function rng(seed: number) {
  return function next() {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const coverCss = css`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  .spark-cover__twinkle {
    animation: spark-cover-twinkle 3.6s ease-in-out infinite;
  }
  .spark-cover__float {
    animation: spark-cover-float 6s ease-in-out infinite;
  }
  .spark-cover__flicker {
    transform-origin: center;
    transform-box: fill-box;
    animation: spark-cover-flicker 2.4s ease-in-out infinite;
  }
  .spark-cover__spin {
    transform-origin: 600px 150px;
    animation: spark-cover-spin 120s linear infinite;
  }
  @keyframes spark-cover-twinkle {
    0%,
    100% {
      opacity: 0.2;
    }
    50% {
      opacity: 1;
    }
  }
  @keyframes spark-cover-float {
    0%,
    100% {
      transform: translateY(0);
    }
    50% {
      transform: translateY(-6px);
    }
  }
  @keyframes spark-cover-flicker {
    0%,
    100% {
      transform: scale(1);
    }
    50% {
      transform: scale(1.12);
    }
  }
  @keyframes spark-cover-spin {
    to {
      transform: rotate(360deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .spark-cover__twinkle,
    .spark-cover__float,
    .spark-cover__flicker,
    .spark-cover__spin {
      animation: none;
    }
  }
`;

// Soft glows are stacked translucent rings: the website never hand-writes
// gradients, so every sky is solid bands and every halo is rings.
function Glow({
  cx,
  cy,
  r,
  color,
  className
}: {
  cx: number;
  cy: number;
  r: number;
  color: string;
  className?: string;
}) {
  return (
    <g className={className} fill={color}>
      <circle cx={cx} cy={cy} r={r} opacity={0.08} />
      <circle cx={cx} cy={cy} r={r * 0.72} opacity={0.12} />
      <circle cx={cx} cy={cy} r={r * 0.46} opacity={0.18} />
    </g>
  );
}

function Bands({ colors, height = 360 }: { colors: string[]; height?: number }) {
  const step = height / colors.length;
  return (
    <>
      {colors.map((color, index) => (
        <rect
          key={color + index}
          x="0"
          y={(index * step).toFixed(1)}
          width="1200"
          height={(step + 1).toFixed(1)}
          fill={color}
        />
      ))}
    </>
  );
}

function delay(r: () => number) {
  return { animationDelay: `${(r() * 3).toFixed(2)}s` };
}

function LibraryCover({ id }: { id: string }) {
  const { books, stars } = useMemo(() => {
    const r = rng(23);
    const colors = [
      '#7a2e3b',
      '#2f4f7a',
      '#5b3d73',
      '#7a5a2e',
      '#2e6b5b',
      '#a0703a',
      '#3b3f6b',
      '#8c3f2a'
    ];
    const bookEls: React.ReactNode[] = [];
    const shelf = (x0: number, x1: number) => {
      for (let y = 70; y < 360; y += 92) {
        bookEls.push(
          <rect
            key={`s${x0}-${y}`}
            x={x0}
            y={y + 72}
            width={x1 - x0}
            height={10}
            fill="#3a2a1c"
          />
        );
        for (let x = x0 + 6; x < x1 - 20; ) {
          const w = 12 + Math.round(r() * 14);
          const h = 46 + Math.round(r() * 24);
          const c = colors[Math.floor(r() * colors.length)];
          bookEls.push(
            <g key={`b${x0}-${y}-${x}`}>
              <rect x={x} y={y + 72 - h} width={w} height={h} rx={1.5} fill={c} />
              <rect
                x={x}
                y={y + 72 - h + 8}
                width={w}
                height={2.5}
                fill="#d9b45a"
                opacity={0.7}
              />
            </g>
          );
          x += w + 2 + (r() < 0.12 ? 14 : 0);
        }
      }
    };
    shelf(0, 430);
    shelf(770, 1200);
    const starEls = Array.from({ length: 34 }, (_, i) => (
      <circle
        key={i}
        className="spark-cover__twinkle"
        style={delay(r)}
        cx={(470 + r() * 260).toFixed(0)}
        cy={(60 + r() * 260).toFixed(0)}
        r={(0.6 + r() * 1.4).toFixed(1)}
        fill="#fff"
      />
    ));
    return { books: bookEls, stars: starEls };
  }, []);
  return (
    <>
      <defs>
        <mask id={`${id}-cres`}>
          <circle cx="640" cy="130" r="34" fill="#fff" />
          <circle cx="654" cy="120" r="30" fill="#000" />
        </mask>
      </defs>
      <Bands colors={['#0b1022', '#111833', '#16203d', '#1b2647']} />
      <path d="M470 360 V150 A130 130 0 0 1 730 150 V360Z" fill="#1f3466" />
      {stars}
      <circle cx="640" cy="130" r="34" fill="#fff6d6" mask={`url(#${id}-cres)`} />
      <path
        d="M470 360 V150 A130 130 0 0 1 730 150 V360"
        fill="none"
        stroke="#d9b45a"
        strokeWidth="7"
      />
      <path
        d="M600 20 V360 M470 210 H730"
        stroke="#d9b45a"
        strokeWidth="4"
        opacity="0.8"
      />
      <rect x="440" y="330" width="320" height="30" fill="#3a2a1c" />
      <Glow className="spark-cover__flicker" cx={700} cy={300} r={70} color="#ffd27a" />
      <rect x="692" y="298" width="16" height="32" rx="2" fill="#f3e6c8" />
      <path
        d="M700 280 C706 290 706 296 700 298 C694 296 694 290 700 280Z"
        fill="#ffcf5a"
      />
      {books}
    </>
  );
}

function MeadowCover({ id }: { id: string }) {
  const { rays, birds } = useMemo(() => {
    const r = rng(7);
    const rayEls = Array.from({ length: 16 }, (_, k) => {
      const a = (k / 16) * Math.PI * 2;
      return (
        <line
          key={k}
          x1={(930 + Math.cos(a) * 92).toFixed(1)}
          y1={(120 + Math.sin(a) * 92).toFixed(1)}
          x2={(930 + Math.cos(a) * 128).toFixed(1)}
          y2={(120 + Math.sin(a) * 128).toFixed(1)}
          stroke="#e8a75b"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.55"
        />
      );
    });
    const birdEls = Array.from({ length: 5 }, (_, i) => {
      const x = 640 + r() * 220;
      const y = 70 + r() * 70;
      const s = 0.7 + r() * 0.6;
      return (
        <path
          key={i}
          transform={`translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${s.toFixed(2)})`}
          d="M0 0q6-7 12 0q6-7 12 0"
          fill="none"
          stroke="#6b4a24"
          strokeWidth="2"
          strokeLinecap="round"
        />
      );
    });
    return { rays: rayEls, birds: birdEls };
  }, []);
  return (
    <>
      <defs>
        <pattern
          id={`${id}-hatch`}
          width="8"
          height="8"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(35)"
        >
          <line x1="0" y1="0" x2="0" y2="8" stroke="#7a4f22" strokeWidth="1.2" opacity="0.28" />
        </pattern>
      </defs>
      <Bands colors={['#fbeed2', '#f8e0b8', '#f5cf9f', '#eeb57e']} />
      {rays}
      <circle cx="930" cy="120" r="78" fill="#fff4dc" />
      <circle
        cx="930"
        cy="120"
        r="78"
        fill="none"
        stroke="#c98a45"
        strokeWidth="2.5"
        strokeDasharray="4 7"
      />
      {birds}
      <path
        d="M0 230 C150 180 300 205 430 190 S720 150 860 185 1080 170 1200 160 V360 H0Z"
        fill="#e6c18d"
      />
      <path
        d="M0 262 C180 228 330 252 520 236 S820 208 980 240 1120 232 1200 226 V360 H0Z"
        fill="#d4a46a"
      />
      <path d="M0 300 C200 268 360 300 560 284 S900 262 1200 290 V360 H0Z" fill="#b8844b" />
      <path
        d="M0 300 C200 268 360 300 560 284 S900 262 1200 290 V360 H0Z"
        fill={`url(#${id}-hatch)`}
      />
      <path
        d="M600 360 C620 320 560 300 640 276 S760 250 720 236"
        fill="none"
        stroke="#f6e3bf"
        strokeWidth="10"
        strokeLinecap="round"
        opacity="0.8"
      />
      <g transform="translate(250 182)">
        <rect x="0" y="22" width="78" height="52" fill="#f3dcb0" stroke="#6b4a24" strokeWidth="2.5" />
        <path
          d="M-10 26 39 -14 88 26Z"
          fill="#a0522d"
          stroke="#6b4a24"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <rect x="58" y="-12" width="12" height="24" fill="#8b5a2b" stroke="#6b4a24" strokeWidth="2" />
        <rect x="14" y="36" width="18" height="16" fill="#ffd77a" stroke="#6b4a24" strokeWidth="2" />
        <rect x="46" y="44" width="16" height="30" fill="#8b5a2b" stroke="#6b4a24" strokeWidth="2" />
      </g>
      <g className="spark-cover__float" transform="translate(470 92) rotate(-8)">
        <path
          d="M0 40 C40 10 70 60 110 30 S170 20 190 40"
          fill="none"
          stroke="#8a5a1f"
          strokeWidth="7"
          strokeLinecap="round"
        />
        <circle cx="196" cy="38" r="13" fill="#c0612b" stroke="#6b3a12" strokeWidth="2.5" />
        <circle cx="200" cy="34" r="2.6" fill="#2a1a08" />
        <path
          d="M100 30 120 0 132 30"
          fill="#e8a75b"
          stroke="#6b3a12"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      </g>
    </>
  );
}

function pine(x: number, y: number, h: number) {
  const w = h * 0.42;
  return `M${x} ${y - h} L${x + w * 0.55} ${y - h * 0.62} L${x + w * 0.3} ${
    y - h * 0.62
  } L${x + w * 0.8} ${y - h * 0.28} L${x + w * 0.45} ${y - h * 0.28} L${x + w} ${y} L${
    x - w
  } ${y} L${x - w * 0.45} ${y - h * 0.28} L${x - w * 0.8} ${y - h * 0.28} L${
    x - w * 0.3
  } ${y - h * 0.62} L${x - w * 0.55} ${y - h * 0.62}Z`;
}

function TwilightCover() {
  const { rows, fireflies, stars } = useMemo(() => {
    const r = rng(11);
    const rowEls: React.ReactNode[] = [];
    (
      [
        [250, 70, 110, '#5e8a68', 22],
        [295, 90, 140, '#3d6a4a', 16],
        [340, 120, 180, '#21412c', 12]
      ] as const
    ).forEach(([baseY, minH, maxH, color, step], rowIndex) => {
      let d = '';
      for (let x = -20; x < 1240; x += step * (2.6 + r() * 1.6)) {
        d += pine(
          Math.round(x),
          baseY + Math.round(r() * 14),
          Math.round(minH + r() * (maxH - minH))
        );
      }
      rowEls.push(<path key={`row${rowIndex}`} d={d} fill={color} />);
      if (rowIndex === 0) {
        rowEls.push(
          <rect
            key="mist"
            x="0"
            y="200"
            width="1200"
            height="80"
            fill="#e9f2dc"
            opacity="0.22"
          />
        );
      }
    });
    const flies = Array.from({ length: 20 }, (_, i) => (
      <circle
        key={i}
        className="spark-cover__twinkle"
        style={delay(r)}
        cx={(r() * 1200).toFixed(0)}
        cy={(150 + r() * 190).toFixed(0)}
        r={(2 + r() * 2.5).toFixed(1)}
        fill="#fff6a8"
      />
    ));
    const starEls = Array.from({ length: 36 }, (_, i) => (
      <circle
        key={i}
        cx={(r() * 1200).toFixed(0)}
        cy={(r() * 140).toFixed(0)}
        r={(0.6 + r() * 1.2).toFixed(1)}
        fill="#fff"
        opacity={(0.3 + r() * 0.6).toFixed(2)}
      />
    ));
    return { rows: rowEls, fireflies: flies, stars: starEls };
  }, []);
  return (
    <>
      <Bands
        colors={['#1c3a3a', '#2c5049', '#3d6656', '#4f7d63', '#93a67c', '#d9cf96', '#f0d9a0']}
      />
      {stars}
      <Glow cx={860} cy={96} r={110} color="#fff3c4" />
      <circle cx="860" cy="96" r="38" fill="#fff8dc" />
      <circle cx="848" cy="88" r="7" fill="#efe3b4" />
      <path
        d="M0 220 L140 150 260 200 400 130 560 210 700 160 860 215 1000 150 1200 205 V360 H0Z"
        fill="#8fb196"
        opacity="0.55"
      />
      {rows}
      {fireflies}
    </>
  );
}

const PIXEL_DRAGON = [
  '....GG......',
  '...GGGG..W..',
  '..GGKGGGWW..',
  '..GGGGGGW...',
  'OOGGGGGG....',
  '.OGGYYGGG...',
  '..GGYYGGGG..',
  '...GGGGGGGG.',
  '...G.G..G.GG',
  '..GG.GG.....'
];
const PIXEL_PALETTE: Record<string, string> = {
  G: '#3ee38b',
  K: '#12082a',
  W: '#c7f9ff',
  Y: '#ffe45f',
  O: '#ff7a59'
};

function ArcadeCover() {
  const scene = useMemo(() => {
    const r = rng(5);
    const out: React.ReactNode[] = [];
    [
      '#1a0b3a',
      '#260f52',
      '#3a1470',
      '#561a8a',
      '#7a1fa0',
      '#a3249b',
      '#d12f92',
      '#ff5fa2'
    ].forEach((c, i) =>
      out.push(<rect key={`band${i}`} x="0" y={i * 28} width="1200" height="28" fill={c} />)
    );
    for (let s = 0; s < 56; s++) {
      const size = r() < 0.15 ? 6 : 3;
      out.push(
        <rect
          key={`star${s}`}
          x={Math.round(r() * 300) * 4}
          y={Math.round(r() * 30) * 4}
          width={size}
          height={size}
          fill="#fff"
          opacity={(0.4 + r() * 0.6).toFixed(2)}
        />
      );
    }
    for (let y = -84; y <= 84; y += 8) {
      const w = Math.round(Math.sqrt(84 * 84 - y * y) / 4) * 4;
      if (y > 10 && (y / 8) % 2 === 0) continue;
      out.push(
        <rect
          key={`sun${y}`}
          x={840 - w}
          y={150 + y}
          width={w * 2}
          height={8}
          fill={y < -20 ? '#ffe45f' : y < 30 ? '#ffb347' : '#ff7a59'}
        />
      );
    }
    out.push(
      <path
        key="city"
        d="M0 230 h80 v-16 h40 v-24 h40 v-32 h32 v24 h40 v40 h48 v-56 h40 v-24 h36 v48 h40 v32 h60 v-40 h44 v-16 h40 v40 h56 v-24 h44 v-32 h40 v24 h52 v40 h56 v-48 h40 v32 h60 v-16 h48 v32 h72 V240 H0Z"
        fill="#2b1650"
      />,
      <rect key="floor" x="0" y="232" width="1200" height="128" fill="#12082a" />
    );
    for (let gx = -1200; gx <= 2400; gx += 120) {
      out.push(
        <line
          key={`gx${gx}`}
          x1="600"
          y1="232"
          x2={gx}
          y2="360"
          stroke="#4de8ff"
          strokeWidth="2"
          opacity="0.55"
        />
      );
    }
    [236, 244, 256, 272, 294, 322, 358].forEach((gy) =>
      out.push(
        <line
          key={`gy${gy}`}
          x1="0"
          y1={gy}
          x2="1200"
          y2={gy}
          stroke="#4de8ff"
          strokeWidth="2"
          opacity="0.55"
        />
      )
    );
    out.push(<rect key="horizon" x="0" y="230" width="1200" height="4" fill="#ff5fa2" />);
    PIXEL_DRAGON.forEach((row, ry) =>
      row.split('').forEach((ch, cx) => {
        if (PIXEL_PALETTE[ch]) {
          out.push(
            <rect
              key={`px${ry}-${cx}`}
              x={240 + cx * 6}
              y={120 + ry * 6}
              width="6"
              height="6"
              fill={PIXEL_PALETTE[ch]}
            />
          );
        }
      })
    );
    return out;
  }, []);
  return <g shapeRendering="crispEdges">{scene}</g>;
}

function cloud(x: number, y: number, s: number, key: string) {
  return (
    <g key={key} transform={`translate(${x} ${y}) scale(${s})`} fill="#fff">
      <ellipse cx="0" cy="0" rx="60" ry="28" />
      <circle cx="-26" cy="-14" r="26" />
      <circle cx="14" cy="-24" r="32" />
      <circle cx="44" cy="-6" r="22" />
    </g>
  );
}

function AtelierCover({ id }: { id: string }) {
  const sparks = useMemo(() => {
    const r = rng(3);
    return Array.from({ length: 14 }, (_, i) => {
      const x = r() * 1200;
      const y = r() * 300;
      const s = 6 + r() * 10;
      return (
        <path
          key={i}
          className="spark-cover__twinkle"
          style={delay(r)}
          transform={`translate(${x.toFixed(0)} ${y.toFixed(0)})`}
          d={`M0 ${-s} C1 -2 2 -1 ${s} 0 C2 1 1 2 0 ${s} C-1 2 -2 1 ${-s} 0 C-2 -1 -1 -2 0 ${-s}Z`}
          fill="#fff"
        />
      );
    });
  }, []);
  return (
    <>
      <defs>
        <filter id={`${id}-blur`}>
          <feGaussianBlur stdDeviation="30" />
        </filter>
      </defs>
      <rect width="1200" height="360" fill="#f3e9f6" />
      <g filter={`url(#${id}-blur)`} opacity="0.8">
        <circle cx="180" cy="80" r="120" fill="#f9a8d4" />
        <circle cx="620" cy="320" r="150" fill="#c4b5fd" />
        <circle cx="1050" cy="120" r="130" fill="#99f6e4" />
        <circle cx="880" cy="330" r="100" fill="#fde68a" />
      </g>
      <g fill="none" strokeLinecap="round" strokeWidth="22" opacity="0.85">
        <path d="M640 380 A300 300 0 0 1 1240 380" stroke="#fbcfe8" />
        <path d="M662 380 A278 278 0 0 1 1218 380" stroke="#fde68a" />
        <path d="M684 380 A256 256 0 0 1 1196 380" stroke="#bbf7d0" />
        <path d="M706 380 A234 234 0 0 1 1174 380" stroke="#c7d2fe" />
      </g>
      {cloud(660, 330, 1.2, 'c1')}
      {cloud(1180, 330, 1.1, 'c2')}
      {cloud(340, 90, 0.8, 'c3')}
      <g transform="translate(150 200) rotate(-12)">
        <path
          d="M0 40 C0 -10 70 -30 120 -10 C170 10 180 60 140 74 C118 82 120 56 98 60 C78 64 92 96 60 96 C22 96 0 78 0 40Z"
          fill="#fff7ef"
          stroke="#e2b8c8"
          strokeWidth="3"
        />
        <circle cx="40" cy="20" r="11" fill="#f472b6" />
        <circle cx="76" cy="8" r="11" fill="#a78bfa" />
        <circle cx="112" cy="20" r="11" fill="#5eead4" />
        <circle cx="130" cy="50" r="10" fill="#fcd34d" />
        <circle cx="30" cy="58" r="10" fill="#fb923c" />
      </g>
      <g transform="translate(320 250) rotate(38)">
        <rect x="0" y="-5" width="110" height="10" rx="5" fill="#c4a484" />
        <rect x="104" y="-7" width="18" height="14" rx="2" fill="#cbd5e1" />
        <path d="M122 -7 C140 -6 150 0 156 0 C150 0 140 6 122 7Z" fill="#d9467a" />
      </g>
      <g className="spark-cover__float" transform="translate(470 120)">
        <path
          d="M0 40 C20 10 60 10 80 30 S130 50 150 30"
          fill="none"
          stroke="#c4b5fd"
          strokeWidth="16"
          strokeLinecap="round"
        />
        <circle cx="160" cy="26" r="20" fill="#e9d5ff" stroke="#a78bfa" strokeWidth="3" />
        <circle cx="166" cy="22" r="3" fill="#4a2238" />
        <circle cx="174" cy="30" r="4" fill="#fbcfe8" />
      </g>
      {sparks}
    </>
  );
}

function StarlightCover({ id }: { id: string }) {
  const { stars, rays, laurel } = useMemo(() => {
    const r = rng(100);
    const starEls = Array.from({ length: 110 }, (_, i) => {
      const big = r() < 0.08;
      const animated = big || r() < 0.25;
      return (
        <circle
          key={i}
          className={animated ? 'spark-cover__twinkle' : undefined}
          style={animated ? delay(r) : undefined}
          cx={(r() * 1200).toFixed(0)}
          cy={(r() * 360).toFixed(0)}
          r={(big ? 1.8 + r() : 0.5 + r() * 0.9).toFixed(1)}
          fill={r() < 0.2 ? '#fde68a' : r() < 0.3 ? '#bae6fd' : '#fff'}
        />
      );
    });
    const rayEls = Array.from({ length: 24 }, (_, j) => {
      const a = (j / 24) * Math.PI * 2;
      return (
        <line
          key={j}
          x1="600"
          y1="150"
          x2={(600 + Math.cos(a) * 400).toFixed(0)}
          y2={(150 + Math.sin(a) * 400).toFixed(0)}
        />
      );
    });
    const leaves: React.ReactNode[] = [];
    for (let k = 0; k < 8; k++) {
      const deg = 118 + k * 15;
      const a = (deg * Math.PI) / 180;
      const x = 600 + Math.cos(a) * 96;
      const y = 150 + Math.sin(a) * 96;
      const rot = deg + 118;
      leaves.push(
        <ellipse
          key={`l${k}`}
          cx={x.toFixed(1)}
          cy={y.toFixed(1)}
          rx="12"
          ry="5"
          transform={`rotate(${rot} ${x.toFixed(1)} ${y.toFixed(1)})`}
          fill="#fde68a"
        />,
        <ellipse
          key={`r${k}`}
          cx={(1200 - x).toFixed(1)}
          cy={y.toFixed(1)}
          rx="12"
          ry="5"
          transform={`rotate(${-rot} ${(1200 - x).toFixed(1)} ${y.toFixed(1)})`}
          fill="#fde68a"
        />
      );
    }
    return { stars: starEls, rays: rayEls, laurel: leaves };
  }, []);
  return (
    <>
      <defs>
        <filter id={`${id}-neb`}>
          <feGaussianBlur stdDeviation="40" />
        </filter>
      </defs>
      <Bands colors={['#070a18', '#0f1427', '#1e2438', '#2b2350']} />
      <g filter={`url(#${id}-neb)`} opacity="0.55">
        <ellipse cx="260" cy="120" rx="220" ry="90" fill="#3b4f9a" />
        <ellipse cx="960" cy="90" rx="240" ry="80" fill="#7c4dc4" />
        <ellipse cx="600" cy="300" rx="300" ry="70" fill="#1d4ed8" />
      </g>
      {stars}
      <Glow cx={600} cy={150} r={200} color="#fde68a" />
      <g className="spark-cover__spin" opacity="0.25" stroke="#fde68a" strokeWidth="1.2">
        {rays}
      </g>
      {laurel}
      <path
        d="M600 72 L668 96 V150 C668 196 640 222 600 236 C560 222 532 196 532 150 V96Z"
        fill="#1f2747"
        stroke="#eab308"
        strokeWidth="5"
      />
      <path
        d="M600 112 L609 141 L638 150 L609 159 L600 188 L591 159 L562 150 L591 141Z"
        fill="#bae6fd"
        stroke="#eab308"
        strokeWidth="2"
      />
      <g transform="translate(600 58)">
        <path
          d="M-40 10 -46 -26 -22 -8 0 -36 22 -8 46 -26 40 10Z"
          fill="#fde68a"
          stroke="#a16207"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <rect
          x="-42"
          y="10"
          width="84"
          height="9"
          rx="2"
          fill="#fde68a"
          stroke="#a16207"
          strokeWidth="2"
        />
        <circle cx="0" cy="0" r="4.5" fill="#e11d48" />
      </g>
    </>
  );
}

export function SparkForumCoverScene({
  coverKey,
  className
}: {
  coverKey: Exclude<SparkForumCoverKey, 'none'>;
  className?: string;
}) {
  const id = `spark-cover-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg
      className={cx(coverCss, className)}
      viewBox="0 0 1200 360"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      {coverKey === 'library' && <LibraryCover id={id} />}
      {coverKey === 'meadow' && <MeadowCover id={id} />}
      {coverKey === 'twilight' && <TwilightCover />}
      {coverKey === 'arcade' && <ArcadeCover />}
      {coverKey === 'atelier' && <AtelierCover id={id} />}
      {coverKey === 'starlight' && <StarlightCover id={id} />}
    </svg>
  );
}

const bannerCss = css`
  position: relative;
  height: 15rem;
  overflow: hidden;
  isolation: isolate;
  &[data-size='hero'] {
    height: 26rem;
  }
  &[data-size='thumb'] {
    height: 100%;
  }
  &[data-prism='true']::before {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 2;
    pointer-events: none;
    border: 3px solid #fde68a;
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.35);
    animation: spark-prism-cycle 8s linear infinite;
  }
  @keyframes spark-prism-cycle {
    0%,
    100% {
      border-color: #fde68a;
    }
    20% {
      border-color: #f9a8d4;
    }
    40% {
      border-color: #a5b4fc;
    }
    60% {
      border-color: #67e8f9;
    }
    80% {
      border-color: #86efac;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    &[data-prism='true']::before {
      animation: none;
    }
  }
`;

// A cover band with the optional sovereign prism frame (Signature Studio or
// Sovereign Forum switched on).
export default function SparkForumCoverArt({
  coverKey,
  prism = false,
  size = 'band',
  className,
  children
}: {
  coverKey: Exclude<SparkForumCoverKey, 'none'>;
  prism?: boolean;
  size?: 'band' | 'hero' | 'thumb';
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div
      className={cx(bannerCss, className)}
      data-prism={prism ? 'true' : undefined}
      data-size={size}
      data-cover={coverKey}
    >
      <SparkForumCoverScene coverKey={coverKey} />
      {children}
    </div>
  );
}
