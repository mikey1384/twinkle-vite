import React, { useState } from 'react';

// Flat-vector fallback covers for apps without a thumbnail. They are pure
// decoration (aria-hidden), cycle by shelf position, and use solid Twinkle
// colours only: zero gradients. Motion lives in parentDashboard.css and is
// switched off under prefers-reduced-motion.

const COVER_VARIANTS = ['platformer', 'orbit', 'studio'] as const;

function prefersReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function PlatformerCover() {
  return (
    <svg
      viewBox="0 0 400 262"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="400" height="262" fill="#bfe1ff" />
      <circle cx="326" cy="56" r="38" fill="#ffcb32" opacity=".18" />
      <circle cx="326" cy="56" r="26" fill="#ffcb32" />
      <g className="pd-cv-cloud">
        <rect x="40" y="38" width="74" height="22" rx="11" fill="#fff" />
        <rect x="58" y="26" width="38" height="24" rx="12" fill="#fff" />
        <rect x="420" y="38" width="74" height="22" rx="11" fill="#fff" />
      </g>
      <g className="pd-cv-cloud is-slow">
        <rect x="196" y="64" width="58" height="16" rx="8" fill="#fff" opacity=".85" />
        <rect x="456" y="64" width="58" height="16" rx="8" fill="#fff" opacity=".85" />
      </g>
      <path
        d="M0 196 C60 168 110 170 160 190 S260 170 320 180 S380 170 400 176 V262 H0Z"
        fill="#a8dcae"
      />
      <path
        d="M0 218 C70 202 130 208 200 220 S330 204 400 214 V262 H0Z"
        fill="#7ccc83"
      />
      <rect x="36" y="176" width="78" height="14" rx="5" fill="#28b62c" />
      <rect x="36" y="186" width="78" height="10" rx="3" fill="#8a5a2b" />
      <rect x="150" y="140" width="70" height="14" rx="5" fill="#28b62c" />
      <rect x="150" y="150" width="70" height="10" rx="3" fill="#8a5a2b" />
      <rect x="262" y="166" width="104" height="14" rx="5" fill="#28b62c" />
      <rect x="262" y="176" width="104" height="10" rx="3" fill="#8a5a2b" />
      <path
        d="M84 166 Q128 84 176 132"
        fill="none"
        stroke="#fff"
        strokeWidth="3"
        strokeDasharray="2 8"
        strokeLinecap="round"
      />
      <g fill="#ffcb32" stroke="#e0a800" strokeWidth="2">
        <circle className="pd-cv-coin" cx="118" cy="108" r="6" />
        <circle className="pd-cv-coin is-d1" cx="140" cy="102" r="6" />
        <circle className="pd-cv-coin is-d2" cx="234" cy="116" r="6" />
      </g>
      <g className="pd-cv-hero">
        <rect x="166" y="108" width="30" height="30" rx="9" fill="#418ceb" />
        <rect x="166" y="108" width="30" height="9" rx="4" fill="#2a6fc9" />
        <rect x="177" y="119" width="5" height="7" rx="2.5" fill="#fff" />
        <rect x="186" y="119" width="5" height="7" rx="2.5" fill="#fff" />
        <rect x="178.5" y="121" width="2.5" height="4" rx="1.2" fill="#0f172a" />
        <rect x="187.5" y="121" width="2.5" height="4" rx="1.2" fill="#0f172a" />
        <path
          d="M160 116 l-10 -6 M160 124 l-12 0"
          stroke="#fff"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>
      <path d="M302 166 V132 a24 24 0 0 1 48 0 V166 Z" fill="#ff8c00" />
      <path d="M306 118 l-8 -16 l16 8z M346 118 l8 -16 l-16 8z" fill="#c2410c" />
      <rect x="312" y="132" width="9" height="10" rx="3" fill="#fff" />
      <rect x="331" y="132" width="9" height="10" rx="3" fill="#fff" />
      <rect x="315" y="135" width="4" height="6" rx="2" fill="#0f172a" />
      <rect x="334" y="135" width="4" height="6" rx="2" fill="#0f172a" />
      <path
        d="M314 152 l4 5 l4 -5 l4 5 l4 -5 l4 5 l4 -5"
        fill="none"
        stroke="#fff"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const ORBIT_STARS: Array<[number, number, number, string]> = [
  [34, 30, 3, '0s'],
  [88, 206, 3, '.6s'],
  [352, 40, 3, '1.2s'],
  [318, 222, 3, '.3s'],
  [60, 120, 2, '1.8s'],
  [370, 148, 2, '.9s'],
  [140, 24, 2, '2.1s'],
  [262, 18, 2, '1.5s']
];

function OrbitCover({ motion }: { motion: boolean }) {
  return (
    <svg
      viewBox="0 0 400 262"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="400" height="262" fill="#1e293b" />
      <g fill="#fff">
        {ORBIT_STARS.map(([x, y, s, delay]) => (
          <rect
            key={`${x}-${y}`}
            className="pd-cv-star"
            style={{ animationDelay: delay }}
            x={x}
            y={y}
            width={s}
            height={s}
          />
        ))}
      </g>
      <g fill="#ffcb32">
        <rect x="300" y="78" width="4" height="12" />
        <rect x="296" y="82" width="12" height="4" />
      </g>
      <g fill="#61e265">
        <rect x="78" y="58" width="4" height="12" />
        <rect x="74" y="62" width="12" height="4" />
      </g>
      <ellipse
        cx="200"
        cy="136"
        rx="132"
        ry="40"
        fill="none"
        stroke="#ffcb32"
        strokeWidth="2"
        strokeDasharray="3 7"
        opacity=".7"
        transform="rotate(-10 200 136)"
      />
      <g className="pd-cv-planet">
        <g fill="#418ceb">
          <rect x="176" y="94" width="48" height="8" />
          <rect x="168" y="102" width="64" height="8" />
          <rect x="160" y="110" width="80" height="48" />
          <rect x="168" y="158" width="64" height="8" />
          <rect x="176" y="166" width="48" height="8" />
        </g>
        <g fill="#61e265">
          <rect x="184" y="102" width="16" height="8" />
          <rect x="176" y="110" width="32" height="8" />
          <rect x="168" y="118" width="24" height="8" />
          <rect x="208" y="134" width="24" height="8" />
          <rect x="200" y="142" width="32" height="8" />
          <rect x="216" y="150" width="8" height="8" />
          <rect x="176" y="158" width="16" height="8" />
        </g>
        <g fill="#2a6fc9">
          <rect x="224" y="118" width="16" height="16" />
          <rect x="216" y="158" width="16" height="8" />
          <rect x="208" y="166" width="16" height="8" />
        </g>
        <rect x="184" y="110" width="8" height="8" fill="#bde3ff" />
      </g>
      {/* Satellite orbits the dashed ellipse; parked when motion is reduced */}
      <g transform={motion ? undefined : 'translate(330 113)'}>
        <rect x="-7" y="-7" width="14" height="14" fill="#ff8c00" />
        <rect x="-17" y="-3" width="8" height="6" fill="#ffcb32" />
        <rect x="9" y="-3" width="8" height="6" fill="#ffcb32" />
        <rect x="-2" y="-12" width="4" height="5" fill="#fff" />
        {motion ? (
          <animateMotion
            dur="9s"
            repeatCount="indefinite"
            path="M330 113 A132 40 -10 1 1 70 159 A132 40 -10 1 1 330 113"
          />
        ) : null}
      </g>
      <g transform="translate(80 176)">
        <rect width="16" height="16" fill="#fff" />
        <rect x="3" y="4" width="10" height="6" fill="#418ceb" />
        <rect x="4" y="16" width="3" height="5" fill="#fff" />
        <rect x="9" y="16" width="3" height="5" fill="#fff" />
      </g>
    </svg>
  );
}

function StudioCover() {
  const tiles: Array<[number, number, string]> = [
    [70, 70, '#418ceb'],
    [118, 70, '#ffcb32'],
    [70, 118, '#28b62c'],
    [118, 118, '#ff8c00']
  ];
  return (
    <svg
      viewBox="0 0 400 262"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="400" height="262" fill="#fff4dc" />
      <rect y="196" width="400" height="66" fill="#f2d9a6" />
      <rect x="40" y="186" width="320" height="14" rx="6" fill="#c98a4b" />
      {/* pinned tiles board */}
      <rect x="56" y="56" width="120" height="120" rx="16" fill="#ffffff" />
      {tiles.map(([x, y, fill], i) => (
        <rect
          key={`${x}-${y}`}
          className="pd-cv-tile"
          style={{ animationDelay: `${i * 0.35}s` }}
          x={x}
          y={y}
          width="40"
          height="40"
          rx="10"
          fill={fill}
        />
      ))}
      {/* monitor with a tiny game on it */}
      <rect x="206" y="72" width="140" height="96" rx="14" fill="#1e293b" />
      <rect x="216" y="82" width="120" height="70" rx="8" fill="#bfe1ff" />
      <rect x="216" y="134" width="120" height="18" rx="0" fill="#7ccc83" />
      <rect className="pd-cv-blip" x="246" y="116" width="16" height="16" rx="5" fill="#418ceb" />
      <circle cx="310" cy="100" r="8" fill="#ffcb32" />
      <rect x="266" y="168" width="20" height="18" fill="#334155" />
      <rect x="248" y="182" width="56" height="6" rx="3" fill="#334155" />
      {/* plant */}
      <rect x="360" y="150" width="22" height="36" rx="6" fill="#ff8c00" />
      <path d="M371 150 C360 130 352 128 350 116 C362 120 368 130 371 150Z" fill="#28b62c" />
      <path d="M371 150 C378 128 388 124 392 112 C380 118 374 130 371 150Z" fill="#61e265" />
      {/* mug */}
      <rect x="18" y="160" width="22" height="26" rx="5" fill="#418ceb" />
      <path d="M40 166 h5 a5 5 0 0 1 0 10 h-5" fill="none" stroke="#418ceb" strokeWidth="3" />
    </svg>
  );
}

export default function AppCover({
  title,
  thumbnailUrl,
  index
}: {
  title: string;
  thumbnailUrl: string | null;
  index: number;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  if (thumbnailUrl && failedUrl !== thumbnailUrl) {
    return (
      <img
        src={thumbnailUrl}
        alt={title}
        className="pd-cover-img"
        loading="lazy"
        onError={() => setFailedUrl(thumbnailUrl)}
      />
    );
  }
  const variant = COVER_VARIANTS[index % COVER_VARIANTS.length];
  if (variant === 'orbit') return <OrbitCover motion={!prefersReducedMotion()} />;
  if (variant === 'studio') return <StudioCover />;
  return <PlatformerCover />;
}
