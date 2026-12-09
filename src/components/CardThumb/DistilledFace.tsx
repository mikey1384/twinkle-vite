import React, { useState } from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { mobileMaxWidth } from '~/constants/css';
import { getAICardDistillationYield } from '~/helpers/aiCardDistillation';
import { getSatchelIconUri } from '~/components/Satchel/itemArt';

// A distilled card became Satchel essence: it gave no Burn XP and keeps no
// art, so its thumb shows the essence it turned into instead of the
// charcoal "burned" tile.

export const DISTILLED_THUMB_BACKGROUND =
  'linear-gradient(155deg, #2e1065 0%, #5b21b6 55%, #3b0764 100%)';
export const DISTILLED_THUMB_BORDER = '1.5px solid rgba(216, 180, 254, 0.55)';
export const DISTILLED_WORD_COLOR = '#6d28d9';

const faceClass = css`
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--distilled-gap);
  overflow: hidden;
  border-radius: inherit;
  &::before {
    content: '';
    position: absolute;
    left: 50%;
    top: 42%;
    width: 120%;
    aspect-ratio: 1;
    transform: translate(-50%, -50%);
    background: radial-gradient(
      closest-side,
      rgba(216, 180, 254, 0.42),
      rgba(216, 180, 254, 0)
    );
    pointer-events: none;
  }
  > * {
    position: relative;
  }
`;

const iconClass = css`
  width: var(--distilled-icon);
  height: var(--distilled-icon);
  image-rendering: pixelated;
  filter: drop-shadow(0 0 4px rgba(233, 213, 255, 0.6));
`;

const fallbackIconClass = css`
  font-size: calc(var(--distilled-icon) * 0.7);
  color: #e9d5ff;
  filter: drop-shadow(0 0 4px rgba(233, 213, 255, 0.6));
`;

const labelClass = css`
  max-width: 100%;
  padding: 0 0.2rem;
  color: #f3e8ff;
  font-size: var(--distilled-label);
  font-weight: 800;
  letter-spacing: 0.02em;
  line-height: 1.1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-shadow: 0 1px 2px rgba(46, 16, 101, 0.7);
`;

const sizeClass = {
  simple: css`
    --distilled-icon: 2.4rem;
    --distilled-label: 0.95rem;
    --distilled-gap: 0.3rem;
    @media (max-width: ${mobileMaxWidth}) {
      --distilled-icon: 1.7rem;
      --distilled-label: 0.75rem;
      --distilled-gap: 0.15rem;
    }
  `,
  detailed: css`
    --distilled-icon: 3.8rem;
    --distilled-label: 1.25rem;
    --distilled-gap: 0.5rem;
    @media (max-width: ${mobileMaxWidth}) {
      --distilled-icon: 3rem;
      --distilled-label: 1.05rem;
      --distilled-gap: 0.35rem;
    }
  `
};

export default function DistilledFace({
  level,
  quality,
  size
}: {
  level?: number;
  quality?: string;
  size: 'simple' | 'detailed';
}) {
  const [iconFailed, setIconFailed] = useState(false);
  const distillYield = getAICardDistillationYield({
    level: Number(level),
    quality: String(quality || '')
  });
  const iconUri =
    distillYield && !iconFailed ? getSatchelIconUri(distillYield.iconKey) : '';
  return (
    <div
      className={`${faceClass} ${sizeClass[size]}`}
      role="img"
      aria-label={
        distillYield
          ? `Distilled into ${distillYield.itemName}`
          : 'Distilled card'
      }
    >
      {iconUri ? (
        <img
          className={iconClass}
          src={iconUri}
          alt=""
          onError={() => setIconFailed(true)}
        />
      ) : (
        <Icon className={fallbackIconClass} icon="sparkles" />
      )}
      <span className={labelClass}>Distilled</span>
    </div>
  );
}
