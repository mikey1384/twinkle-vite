import React, { useEffect, useState } from 'react';
import type { ShowcaseGameKey } from './copy';

export function ShowcaseCardArtSvg({
  gameKey,
  animated = true
}: {
  gameKey: ShowcaseGameKey;
  animated?: boolean;
}) {
  const mv = (cls: string) => (animated ? `ls-mv ${cls}` : '');
  if (gameKey === 'inf') {
    return (
      <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width="400" height="240" fill="#22302B" />
        <g fill="#F4EAD6">
          <circle cx="40" cy="30" r="1.4" />
          <circle cx="120" cy="60" r="1" />
          <circle cx="350" cy="40" r="1.6" />
          <circle cx="300" cy="200" r="1.2" />
          <circle cx="60" cy="200" r="1" />
          <circle cx="210" cy="24" r="1.2" />
          <circle cx="370" cy="130" r="1" />
        </g>
        <circle
          cx="200"
          cy="122"
          r="74"
          fill="none"
          stroke="#3B5048"
          strokeWidth="1.5"
          strokeDasharray="2 6"
        />
        <path
          d="M120 80 L200 122 L282 84 M200 122 L134 178 M200 122 L270 180"
          fill="none"
          stroke="#E7C27E"
          strokeWidth="1.2"
          strokeDasharray="3 5"
          opacity=".6"
        />
        <g transform="translate(120 80)">
          <circle r="24" fill="#355E7A" />
          <path d="M0 -13 C7 -3, 10 3, 10 7 A10 10 0 0 1 -10 7 C-10 3, -7 -3, 0 -13Z" fill="#9CCBE6" />
        </g>
        <g transform="translate(282 84)">
          <circle r="24" fill="#7A3B22" />
          <path d="M0 -14 C8 -4, 11 3, 9 9 C7 14, -7 14, -9 9 C-11 3, -6 -1, -3 -6 C-2 -1, 1 0, 0 -14Z" fill="#F29A4A" />
          <path d="M0 0 C4 4, 4 9, 0 11 C-4 9, -4 4, 0 0Z" fill="#FAD38A" />
        </g>
        <g transform="translate(134 178)">
          <circle r="22" fill="#3E5B33" />
          <path d="M-8 8 C-10 -6, 2 -12, 10 -10 C10 0, 2 8, -8 8Z" fill="#98C379" />
          <path d="M-8 8 L4 -4" stroke="#3E5B33" strokeWidth="1.5" />
        </g>
        <g transform="translate(270 180)">
          <circle r="22" fill="#4B4A5E" />
          <path
            d="M-11 -3 C-4 -8, 6 -8, 8 -2 C9 3, 3 4, 1 1 M-12 5 C-2 2, 8 4, 11 8"
            fill="none"
            stroke="#E3DDF2"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>
        <g className={mv('ls-mv-star')}>
          <circle cx="200" cy="122" r="40" fill="#E7C27E" opacity=".1" />
          <g transform="translate(200 122)">
            <circle r="20" fill="#F4EAD6" />
            <path d="M0 -9 L2.6 -2.6 L9 0 L2.6 2.6 L0 9 L-2.6 2.6 L-9 0 L-2.6 -2.6Z" fill="#E59B43" />
          </g>
        </g>
      </svg>
    );
  }
  if (gameKey === 'egg') {
    return (
      <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width="400" height="240" fill="#2F3B52" />
        <circle cx="330" cy="54" r="26" fill="#F5E6C4" />
        <circle cx="341" cy="48" r="22" fill="#2F3B52" />
        <g fill="#F5E6C4" opacity=".8">
          <circle cx="60" cy="40" r="1.4" />
          <circle cx="150" cy="24" r="1.1" />
          <circle cx="240" cy="60" r="1.3" />
          <circle cx="280" cy="22" r="1" />
        </g>
        <path d="M0 190 Q100 168 200 182 T400 176 V240 H0Z" fill="#24304A" />
        <path d="M190 240 L210 150 Q280 130 400 140 V240Z" fill="#3D4C5E" />
        <g className={mv('ls-mv-breathe')}>
          <g transform="translate(300 150)">
            <ellipse cx="0" cy="-6" rx="58" ry="40" fill="#4F8A7E" />
            <ellipse cx="-6" cy="4" rx="40" ry="24" fill="#6FA898" />
            <circle cx="-40" cy="-30" r="22" fill="#4F8A7E" />
            <path d="M-48 -32 q6 5 12 0" stroke="#1D2320" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            <path d="M-62 -26 l-14 4 l14 4z" fill="#E59B43" />
            <path d="M44 -20 q22 -12 30 6 q-14 -2 -24 8z" fill="#3E7266" />
          </g>
        </g>
        <g fill="#F5E6C4" fontFamily="Georgia,serif" fontStyle="italic">
          <text x="232" y="98" fontSize="14">z</text>
          <text x="220" y="80" fontSize="18">z</text>
          <text x="204" y="58" fontSize="22">Z</text>
        </g>
        <g transform="translate(232 170)">
          <ellipse rx="32" ry="10" fill="#8A6A44" />
          <path d="M-30 -2 q30 14 60 0" stroke="#6B5034" strokeWidth="3" fill="none" />
          <circle cy="-14" r="22" fill="#F5C64E" opacity=".18" />
          <ellipse cy="-12" rx="11" ry="14" fill="#F5C64E" />
          <ellipse cx="-3" cy="-17" rx="3" ry="5" fill="#FFF3C4" />
        </g>
        <g transform="translate(92 196)">
          <ellipse cy="22" rx="20" ry="4" fill="#1A2234" opacity=".6" />
          <path d="M-14 18 Q-16 -6 0 -10 Q16 -6 14 18Z" fill="#D46835" />
          <circle cy="-16" r="13" fill="#D46835" />
          <path d="M-12 -18 h24 v6 h-24z" fill="#1D2320" />
          <circle cx="-5" cy="-15" r="2" fill="#F5E6C4" />
          <circle cx="5" cy="-15" r="2" fill="#F5E6C4" />
          <path d="M-10 -26 l-4 -8 l9 4z M10 -26 l4 -8 l-9 4z" fill="#D46835" />
        </g>
      </svg>
    );
  }
  if (gameKey === 'phy') {
    return (
      <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width="400" height="240" fill="#FBF4E4" />
        <path
          d="M0 30H400M0 60H400M0 90H400M0 120H400M0 150H400M0 180H400M0 210H400M40 0V240M80 0V240M120 0V240M160 0V240M200 0V240M240 0V240M280 0V240M320 0V240M360 0V240"
          stroke="#EADFC8"
          strokeWidth="1"
        />
        <g className={mv('ls-mv-orbit')}>
          <ellipse
            cx="210"
            cy="120"
            rx="130"
            ry="58"
            fill="none"
            stroke="#C9B48E"
            strokeWidth="1.2"
            strokeDasharray="3 6"
            transform="rotate(-12 210 120)"
          />
          <ellipse
            cx="210"
            cy="120"
            rx="74"
            ry="34"
            fill="none"
            stroke="#C9B48E"
            strokeWidth="1.2"
            strokeDasharray="3 6"
            transform="rotate(-12 210 120)"
          />
          <path d="M92 150 A130 58 -12 0 1 120 92" fill="none" stroke="#467796" strokeWidth="7" strokeLinecap="round" opacity=".25" />
          <circle cx="122" cy="90" r="13" fill="#467796" />
          <circle cx="118" cy="86" r="4" fill="#9CC3DB" />
          <path d="M282 112 A74 34 -12 0 1 262 140" fill="none" stroke="#D46835" strokeWidth="6" strokeLinecap="round" opacity=".25" />
          <circle cx="282" cy="108" r="10" fill="#D46835" />
        </g>
        <circle cx="300" cy="170" r="16" fill="#2B5B4A" />
        <ellipse
          cx="300"
          cy="170"
          rx="26"
          ry="6"
          fill="none"
          stroke="#E59B43"
          strokeWidth="2.5"
          transform="rotate(-18 300 170)"
        />
        <path
          d="M206 112 L206 134 L212 128 L217 139 L221 137 L216 126 L224 126Z"
          fill="#1D2320"
          stroke="#FBF4E4"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <circle cx="210" cy="120" r="22" fill="#E59B43" opacity=".16" />
        <path
          d="M40 40 Q60 200 80 210 Q90 150 104 212 Q112 186 120 213"
          fill="none"
          stroke="#D46835"
          strokeWidth="1.5"
          strokeDasharray="2 5"
        />
        <circle cx="120" cy="208" r="7" fill="#E59B43" />
        <g fill="#E59B43">
          <path d="M350 40l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
        </g>
      </svg>
    );
  }
  if (gameKey === 'alz') {
    return (
      <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <rect width="400" height="240" fill="#F7E3C4" />
        <circle cx="322" cy="58" r="46" fill="#F2B661" opacity=".2" />
        <circle cx="322" cy="58" r="28" fill="#F2B661" />
        <g fill="#FFF8EC">
          <ellipse cx="86" cy="52" rx="36" ry="10" />
          <ellipse cx="104" cy="44" rx="20" ry="11" />
          <ellipse cx="236" cy="34" rx="24" ry="7" />
        </g>
        <path d="M0 148 Q80 112 170 138 T400 122 V240 H0Z" fill="#C6D3AC" />
        <path d="M0 178 Q110 150 220 172 T400 160 V240 H0Z" fill="#8DAE91" />
        <path d="M0 212 Q140 190 260 208 T400 198 V240 H0Z" fill="#4F7D66" />
        <g transform="translate(46 132)">
          <rect x="0" y="10" width="26" height="20" fill="#FFF3E0" />
          <path d="M-4 12 L13 -2 L30 12Z" fill="#C85A2E" />
          <rect x="10" y="18" width="7" height="12" fill="#6B4B33" />
        </g>
        <path d="M58 168 C90 176, 120 196, 170 200" fill="none" stroke="#E9D8B4" strokeWidth="5" strokeLinecap="round" />
        <g transform="translate(200 0)">
          <path d="M-22 186 L22 186 L14 172 L-14 172Z" fill="#6B4B33" />
          <rect x="-3.5" y="86" width="7" height="88" rx="3" fill="#7A5638" />
          <g className={mv('ls-mv-balance')}>
            <g transform="rotate(-4 0 92)">
              <rect x="-82" y="89" width="164" height="6" rx="3" fill="#7A5638" />
              <path d="M-74 94 L-96 136 M-74 94 L-52 136" stroke="#7A5638" strokeWidth="1.6" />
              <path d="M74 94 L52 136 M74 94 L96 136" stroke="#7A5638" strokeWidth="1.6" />
              <path d="M-104 136 Q-74 156 -44 136Z" fill="#B97A47" />
              <path d="M44 136 Q74 156 104 136Z" fill="#B97A47" />
              <rect x="-92" y="112" width="24" height="24" rx="4" fill="#2B5B4A" />
              <text x="-80" y="130" textAnchor="middle" fontFamily="Georgia,serif" fontStyle="italic" fontWeight="700" fontSize="17" fill="#FBF4E6">x</text>
              <circle cx="-60" cy="130" r="7" fill="#9AA6A0" />
              <circle cx="-52" cy="131" r="6" fill="#B5BFBA" />
              <circle cx="58" cy="130" r="7" fill="#9AA6A0" />
              <circle cx="72" cy="130" r="7" fill="#B5BFBA" />
              <circle cx="86" cy="130" r="7" fill="#9AA6A0" />
              <circle cx="65" cy="119" r="7" fill="#B5BFBA" />
              <circle cx="79" cy="119" r="7" fill="#9AA6A0" />
            </g>
          </g>
          <circle cx="0" cy="84" r="7" fill="#E59B43" />
        </g>
        <g fill="#FFFDF9" opacity=".9">
          <path d="M300 150l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
          <path d="M120 90l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z" />
        </g>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="400" height="240" fill="#F6CFA6" />
      <rect y="0" width="400" height="80" fill="#F2BE95" />
      <circle cx="96" cy="128" r="38" fill="#F7E2B5" />
      <path d="M0 160 L60 112 L110 150 L170 96 L240 150 L300 108 L400 160 V240 H0Z" fill="#C79A8A" opacity=".55" />
      <path d="M0 178 L80 140 L150 172 L230 132 L310 170 L400 146 V240 H0Z" fill="#9C7A7A" opacity=".55" />
      <g fill="#FFF6E8" opacity=".85">
        <ellipse cx="270" cy="48" rx="30" ry="8" />
        <ellipse cx="290" cy="41" rx="16" ry="9" />
      </g>
      <rect x="0" y="206" width="400" height="34" fill="#4A6B52" />
      <rect x="0" y="202" width="400" height="7" fill="#7BA36F" />
      <g>
        <rect x="150" y="160" width="80" height="14" rx="3" fill="#6E5440" />
        <rect x="150" y="156" width="80" height="6" rx="3" fill="#8DB27A" />
      </g>
      <g>
        <rect x="270" y="118" width="70" height="14" rx="3" fill="#6E5440" />
        <rect x="270" y="114" width="70" height="6" rx="3" fill="#8DB27A" />
      </g>
      <path d="M246 202 l8 -14 l8 14 M262 202 l8 -14 l8 14" fill="#2F3532" />
      <path d="M118 196 C140 140, 170 120, 196 128" fill="none" stroke="#FFFDF9" strokeWidth="2" strokeDasharray="2 6" strokeLinecap="round" />
      <g className={mv('ls-mv-hop')}>
        <g transform="translate(196 104) rotate(-10)">
          <rect x="-14" y="-14" width="28" height="28" rx="5" fill="#D9452B" />
          <rect x="-14" y="-14" width="28" height="7" rx="3" fill="#E8674C" />
          <circle cx="-4" cy="-2" r="3" fill="#1D2320" />
          <circle cx="7" cy="-2" r="3" fill="#1D2320" />
          <circle cx="-3" cy="-3" r="1" fill="#fff" />
          <circle cx="8" cy="-3" r="1" fill="#fff" />
        </g>
      </g>
      <g fill="#F6B73C">
        <path d="M305 92l4 9 10 1-7.5 6.5 2.3 9.8-8.8-5.2-8.8 5.2 2.3-9.8L291 102l10-1z" />
        <path d="M190 136l2.6 6 6.4.6-4.8 4.2 1.4 6.2-5.6-3.3-5.6 3.3 1.4-6.2-4.8-4.2 6.4-.6z" opacity=".9" />
      </g>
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
