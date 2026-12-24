import React from 'react';
import { css, keyframes } from '@emotion/css';
import { PALETTE } from './sprites';

const roll = keyframes`
  0%, 15% { transform: translateY(0); }
  60%, 100% { transform: translateY(2px); }
`;
const slide = keyframes`
  0%, 15% { transform: translateY(5px); }
  65%, 100% { transform: translateY(0); }
`;
// the page moves the other way from the finger, and down past the wheel
const page = keyframes`
  0%, 15% { transform: translateY(0); }
  62%, 100% { transform: translateY(-6px); }
`;
const moving = (name: string) => css`
  animation: ${name} 1.4s ease-in-out infinite;
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const MOUSE = [
  '  kkkk  ',
  ' kwkkwk ',
  'kwwkkwwk',
  'kwwkkwwk',
  'kwwkkwwk',
  'kwwwwwwk',
  'kwwwwwwk',
  'kwwwwwwk',
  ' kwwwwk ',
  '  kkkk  '
];
const FINGER = [
  '  kk    ',
  ' kook   ',
  ' kook   ',
  ' kookkk ',
  ' kooookk',
  'kkoooook',
  'kooooook',
  ' koooook',
  '  kooook',
  '  kkkkkk'
];

// A little screen whose page moves while the wheel rolls or the finger slides
export default function ScrollDemo({ finger }: { finger: boolean }) {
  return (
    <svg viewBox="0 0 25 14" shapeRendering="crispEdges" aria-hidden="true" style={{ width: '14.4rem', height: '8.1rem', overflow: 'visible' }}>
      <rect x={0} y={0} width={13} height={14} fill={PALETTE.k} />
      <svg x={1} y={1} width={11} height={12} viewBox="0 0 11 12">
        <rect width={11} height={12} fill="#fff" />
        <g className={moving(page)}>
          {[0, 1, 2].map((n) => (
            <g key={n}>
              <rect x={1} y={1 + n * 6} width={3} height={3} fill={[PALETTE.r, PALETTE.b, PALETTE.l][n]} />
              <rect x={5} y={1 + n * 6} width={5} height={1} fill={PALETTE.t} />
              <rect x={5} y={3 + n * 6} width={4} height={1} fill={PALETTE.s} />
            </g>
          ))}
        </g>
      </svg>
      <g transform={finger ? 'translate(7 3)' : 'translate(16 2)'}>
        <g className={finger ? moving(slide) : undefined}>{pixels(finger ? FINGER : MOUSE)}</g>
        {!finger && <rect className={moving(roll)} x={3} y={2} width={2} height={1} fill={PALETTE.y} />}
      </g>
    </svg>
  );
}

function pixels(rows: string[]) {
  return rows.flatMap((row, y) =>
    [...row].map((key, x) =>
      PALETTE[key] ? <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={PALETTE[key]} /> : null
    )
  );
}
