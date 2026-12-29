import React from 'react';
import { css, keyframes } from '@emotion/css';
import { Sparkle } from './DiscoveryMoment/RobotWorkshop';

// A word nobody has found yet is rare, so its header and button light up like
// a Starman, in the colors of a mystery AI Card (Mikey, 12-26). Solid layers
// that only fade and slide: a looping gradient repaints and heats phones.
const CYCLE = '3.4s';
const purple = keyframes`
  0%, 14% { opacity: 0; } 25%, 52% { opacity: 1; } 53%, 100% { opacity: 0; }
`;
const orange = keyframes`
  0%, 39% { opacity: 0; } 50%, 77% { opacity: 1; } 78%, 100% { opacity: 0; }
`;
const gold = keyframes`
  0%, 64% { opacity: 0; } 75%, 92% { opacity: 1; } 100% { opacity: 0; }
`;
const shine = keyframes`
  0%, 15% { transform: translateX(-60%) skewX(-20deg); }
  70%, 100% { transform: translateX(110%) skewX(-20deg); }
`;
const twinkle = keyframes`
  0%, 100% { opacity: 0; transform: scale(0.3) rotate(0deg); }
  50% { opacity: 1; transform: scale(1) rotate(45deg); }
`;

const layer = css`
  position: absolute;
  inset: 0;
  opacity: 0;
`;
const surface = css`
  position: absolute;
  /* covers the button's own 1px edge */
  inset: -1px;
  overflow: hidden;
  border-radius: inherit;
  background: #12a150;
  pointer-events: none;
  @media (prefers-reduced-motion: reduce) {
    background: #8b2fe0;
    * {
      animation: none !important;
    }
  }
`;
const shineBar = css`
  position: absolute;
  inset: 0;
  transform: translateX(-60%) skewX(-20deg);
  animation: ${shine} 2.4s ease-in-out infinite;
  &::before,
  &::after {
    content: '';
    position: absolute;
    top: 0;
    bottom: 0;
    left: 20%;
    width: 14%;
    background: rgba(255, 255, 255, 0.34);
  }
  &::after {
    left: 38%;
    width: 4%;
  }
`;
const star = css`
  position: absolute;
  opacity: 0;
  animation: ${twinkle} 1.9s ease-in-out infinite;
  @media (prefers-reduced-motion: reduce) {
    opacity: 0.9;
  }
`;

// left, top, size, delay: kept to the edges, clear of the words
const STARS: [string, string, string, string][] = [
  ['3%', '16%', '2.2rem', '0s'],
  ['8%', '62%', '1.5rem', '0.7s'],
  ['15%', '10%', '1.2rem', '1.2s'],
  ['27%', '78%', '1.3rem', '0.4s'],
  ['68%', '6%', '1.3rem', '0.9s'],
  ['82%', '74%', '1.4rem', '0.2s'],
  ['88%', '12%', '1.8rem', '1.4s'],
  ['94%', '56%', '2.2rem', '0.6s']
];

export default function Starman({ stars = false }: { stars?: boolean }) {
  return (
    <span className={surface} aria-hidden="true">
      <span className={`${layer} ${css`background: #8b2fe0; animation: ${purple} ${CYCLE} linear infinite;`}`} />
      <span className={`${layer} ${css`background: #e8482a; animation: ${orange} ${CYCLE} linear infinite;`}`} />
      <span className={`${layer} ${css`background: #d99400; animation: ${gold} ${CYCLE} linear infinite;`}`} />
      <span className={shineBar} />
      {stars &&
        STARS.map(([left, top, size, animationDelay]) => (
          <span key={left} className={star} style={{ left, top, animationDelay }}>
            <Sparkle size={size} color="#fff6c9" />
          </span>
        ))}
    </span>
  );
}

// white words stay readable on every color of the cycle
export const starmanText = css`
  position: relative;
  color: #fff;
  text-shadow:
    0 2px 0 rgba(40, 10, 60, 0.55),
    0 0 8px rgba(40, 10, 60, 0.5);
`;
