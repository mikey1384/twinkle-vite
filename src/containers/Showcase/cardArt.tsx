import React, { useEffect, useState } from 'react';
import type { ShowcaseGameKey } from './copy';

export function ShowcaseCardArtSvg({
  gameKey,
  animated = true
}: {
  gameKey: ShowcaseGameKey;
  animated?: boolean;
}) {
  // Crisp flat covers in the Twinkle palette, shown under (and instead of) a
  // missing or still-loading live thumbnail.
  const mv = (cls: string) => (animated ? `ls-mv ${cls}` : '');
  if (gameKey === 'inf') {
    return (
      <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width="400" height="240" fill="#1e293b" />
        <g fill="#fff" opacity=".7">
          <circle cx="40" cy="36" r="1.6" />
          <circle cx="120" cy="22" r="1.2" />
          <circle cx="320" cy="30" r="1.6" />
          <circle cx="360" cy="190" r="1.2" />
          <circle cx="60" cy="200" r="1.4" />
          <circle cx="250" cy="210" r="1.1" />
        </g>
        <circle cx="200" cy="120" r="70" fill="none" stroke="#334155" strokeWidth="2" strokeDasharray="3 7" />
        <circle cx="200" cy="120" r="34" fill="#ffcb32" />
        <circle cx="200" cy="120" r="46" fill="#ffcb32" opacity=".15" />
        <g className={mv('ls-mv-orbit')}>
          <circle cx="270" cy="120" r="13" fill="#418ceb" />
          <circle cx="130" cy="120" r="9" fill="#61e265" />
          <circle cx="200" cy="50" r="7" fill="#ff8c00" />
        </g>
        <g className={mv('ls-mv-star')}>
          <path d="M330 70l3.6 7.6 8.4 1-6.2 5.8 1.6 8.3-7.4-4.1-7.4 4.1 1.6-8.3-6.2-5.8 8.4-1z" fill="#fff" />
        </g>
      </svg>
    );
  }
  if (gameKey === 'egg') {
    return (
      <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width="400" height="240" fill="#24345a" />
        <circle cx="330" cy="54" r="24" fill="#ffcb32" />
        <circle cx="341" cy="47" r="20" fill="#24345a" />
        <g fill="#fff" opacity=".7">
          <circle cx="60" cy="40" r="1.4" />
          <circle cx="150" cy="24" r="1.1" />
          <circle cx="240" cy="60" r="1.3" />
        </g>
        <path d="M0 192 C90 170 170 182 240 190 S350 176 400 182 V240 H0Z" fill="#1e2b4a" />
        <g className={mv('ls-mv-breathe')}>
          <g transform="translate(270 160)">
            <ellipse cx="0" cy="0" rx="62" ry="38" fill="#28b62c" />
            <ellipse cx="-4" cy="10" rx="42" ry="20" fill="#61e265" />
            <circle cx="-48" cy="-22" r="22" fill="#28b62c" />
            <path d="M-56 -24 q6 5 12 0" stroke="#0f172a" strokeWidth="2.4" fill="none" strokeLinecap="round" />
            <path d="M-34 -42 l4 -12 l6 10z M-50 -42 l-2 -12 l8 8z" fill="#ffcb32" />
          </g>
        </g>
        <g fill="#fff" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="800">
          <text x="196" y="104" fontSize="13">z</text>
          <text x="182" y="86" fontSize="17">z</text>
          <text x="164" y="64" fontSize="22">Z</text>
        </g>
        <g transform="translate(96 176)">
          <ellipse cx="0" cy="0" rx="18" ry="23" fill="#fff" />
          <path d="M-14 -4 l7 6 l7 -6 l7 6 l7 -6" stroke="#ff8c00" strokeWidth="3" fill="none" strokeLinejoin="round" />
        </g>
      </svg>
    );
  }
  if (gameKey === 'phy') {
    return (
      <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width="400" height="240" fill="#eaf3fe" />
        <rect x="40" y="196" width="320" height="12" rx="6" fill="#cbd5e1" />
        <path d="M70 70 Q160 30 240 120 T360 150" fill="none" stroke="#418ceb" strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round" />
        <g className={mv('ls-mv-hop')}>
          <circle cx="200" cy="150" r="26" fill="#ff8c00" />
          <circle cx="192" cy="142" r="8" fill="#fff" opacity=".45" />
        </g>
        <circle cx="110" cy="176" r="18" fill="#418ceb" />
        <circle cx="300" cy="180" r="14" fill="#28b62c" />
        <rect x="270" y="80" width="56" height="16" rx="8" fill="#ffcb32" />
        <rect x="60" y="110" width="44" height="14" rx="7" fill="#61e265" />
      </svg>
    );
  }
  if (gameKey === 'alz') {
    return (
      <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width="400" height="240" fill="#7cc7ff" />
        <circle cx="330" cy="50" r="22" fill="#ffcb32" />
        <rect x="0" y="176" width="400" height="64" fill="#418ceb" />
        <ellipse cx="200" cy="182" rx="150" ry="22" fill="#ffe7a3" />
        <ellipse cx="200" cy="176" rx="130" ry="18" fill="#61e265" />
        <rect x="196" y="86" width="8" height="86" rx="3" fill="#8a5a2b" />
        <g className={mv('ls-mv-balance')}>
          <rect x="120" y="82" width="160" height="7" rx="3.5" fill="#0f172a" />
          <path d="M130 89 l-16 36 h32z" fill="none" stroke="#0f172a" strokeWidth="2" />
          <path d="M270 89 l-16 36 h32z" fill="none" stroke="#0f172a" strokeWidth="2" />
          <rect x="112" y="122" width="36" height="8" rx="4" fill="#ff8c00" />
          <rect x="252" y="122" width="36" height="8" rx="4" fill="#ff8c00" />
          <rect x="118" y="104" width="22" height="18" rx="5" fill="#fff" />
          <text x="129" y="118" textAnchor="middle" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="800" fontSize="13" fill="#418ceb">x</text>
          <rect x="258" y="106" width="12" height="16" rx="3" fill="#ffcb32" />
          <rect x="272" y="106" width="12" height="16" rx="3" fill="#ffcb32" />
        </g>
        <circle cx="200" cy="80" r="7" fill="#ff8c00" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="400" height="240" fill="#1e293b" />
      <g stroke="#334155" strokeWidth="1">
        <path d="M0 60H400M0 120H400M0 180H400M80 0V240M160 0V240M240 0V240M320 0V240" />
      </g>
      <rect x="0" y="210" width="400" height="30" fill="#418ceb" />
      <rect x="60" y="164" width="80" height="10" rx="5" fill="#fff" />
      <rect x="200" y="124" width="70" height="10" rx="5" fill="#fff" />
      <rect x="300" y="84" width="60" height="10" rx="5" fill="#fff" />
      <path d="M150 210 l8 -14 l8 14 M166 210 l8 -14 l8 14" fill="#ff8c00" />
      <path d="M90 160 C120 110, 170 100, 214 116" fill="none" stroke="#fff" strokeWidth="2" strokeDasharray="2 6" strokeLinecap="round" opacity=".7" />
      <g className={mv('ls-mv-hop')}>
        <rect x="216" y="94" width="26" height="26" rx="5" fill="#ef4444" />
        <rect x="222" y="102" width="5" height="6" rx="2" fill="#fff" />
        <rect x="231" y="102" width="5" height="6" rx="2" fill="#fff" />
      </g>
      <text x="356" y="40" textAnchor="end" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="800" fontSize="16" fill="#61e265">41.2s</text>
    </svg>
  );
}

export function ShowcasePosterArt({
  gameKey,
  thumbnailUrl,
  title
}: {
  gameKey: ShowcaseGameKey;
  thumbnailUrl: string | null;
  title: string;
}) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgLoaded(false);
    setImgFailed(false);
  }, [thumbnailUrl]);

  return (
    <>
      <ShowcaseCardArtSvg gameKey={gameKey} />
      {thumbnailUrl && !imgFailed ? (
        <img
          src={thumbnailUrl}
          alt={title}
          loading="lazy"
          decoding="async"
          className={`ls-art-img${imgLoaded ? ' is-loaded' : ''}`}
          onLoad={() => setImgLoaded(true)}
          onError={() => setImgFailed(true)}
        />
      ) : null}
    </>
  );
}
