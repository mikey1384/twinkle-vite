import React, { useMemo, useState, useEffect, useRef } from 'react';
import FullTextReveal from '~/components/Texts/FullTextRevealFromOuterLayer';
import Icon from '~/components/Icon';
import AchievementModal from './AchievementModal';
import { css } from '@emotion/css';
import { isMobile } from '~/helpers';
import { mobileFullTextRevealShowDuration } from '~/constants/defaultValues';

const deviceIsMobile = isMobile(navigator);

export default function ItemThumb({
  isUnlocked,
  thumbSize = '4rem',
  badgeSrc,
  achievement,
  achievement: { title, progressObj, phases }
}: {
  isUnlocked?: boolean;
  thumbSize?: string;
  achievement: {
    title: string;
    milestones?: { name: string; completed: boolean }[];
    progressObj?: { currentValue: number; targetValue: number };
    phases?: {
      type?: 'bar' | 'check';
      currentValue?: number;
      targetValue?: number;
      floor?: number;
      completed: boolean;
    }[];
  };
  badgeSrc?: string;
}) {
  const timerRef: React.RefObject<any> = useRef(null);
  const ThumbLabelContainerRef: React.RefObject<any> = useRef(null);
  const [modalShown, setModalShown] = useState(false);
  const [titleContext, setTitleContext] = useState(null);
  useEffect(() => {
    if (titleContext && deviceIsMobile) {
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setTitleContext(null);
      }, mobileFullTextRevealShowDuration);
    }
  }, [titleContext]);
  const progress = useMemo(() => {
    // Phased achievements: equal weight per phase (3 phases -> 33.3% each).
    if (phases && phases.length > 0) {
      const weight = 100 / phases.length;
      const total = phases.reduce((sum, p) => {
        const floor = p.floor || 0;
        const denom = (p.targetValue || 0) - floor;
        const fraction = p.completed
          ? 1
          : p.type === 'bar' && denom > 0
          ? Math.min(1, Math.max(0, ((p.currentValue || 0) - floor) / denom))
          : 0;
        return sum + fraction * weight;
      }, 0);
      return Math.min(100, Math.round(total));
    }
    if (progressObj) {
      const { currentValue, targetValue } = progressObj;
      return Math.min(100, Math.ceil(100 * (currentValue / targetValue)));
    }
    return 0;
  }, [phases, progressObj]);

  const thumbRadius = useMemo(() => parseInt(thumbSize) / 2, [thumbSize]);
  const circumference = useMemo(() => 2 * Math.PI * thumbRadius, [thumbRadius]);
  const completedRatio = useMemo(() => progress / 100, [progress]);
  const strokeDashoffset = useMemo(
    () => Math.max(-circumference, -1 * completedRatio * circumference),
    [completedRatio, circumference]
  );
  return (
    <div
      onMouseOver={() => {
        if (modalShown) return;
        const parentElementDimensions =
          ThumbLabelContainerRef.current?.getBoundingClientRect?.() || {
            x: 0,
            y: 0,
            width: 0,
            height: 0
          };
        setTitleContext(parentElementDimensions);
      }}
      onMouseLeave={() => setTitleContext(null)}
      className={css`
        /* The compact Today's Progress row narrows the gap through this var. */
        margin: var(--achievement-thumb-gap, 0.5rem);
        width: ${thumbSize};
        height: ${thumbSize};
        display: flex;
        justify-content: center;
        align-items: center;
        position: relative;
        /* Crisp rounded tile (Mikey 12-09): the progress shade and badge art
           clip to the same corners. */
        border-radius: 10px;
        overflow: hidden;
        box-shadow: 0 0 0 1px rgba(15, 23, 42, 0.08),
          0 2px 0 rgba(15, 23, 42, 0.08);
        transition: transform 0.12s ease;
        @media (hover: hover) and (pointer: fine) {
          &:hover {
            transform: translateY(-1px);
          }
        }
      `}
    >
      <div
        style={{
          cursor: 'pointer',
          width: '100%',
          height: '100%',
          position: 'relative'
        }}
        onClick={() => setModalShown(true)}
      >
        <svg
          width={thumbSize}
          height={thumbSize}
          viewBox={`0 0 ${2 * thumbRadius} ${2 * thumbRadius}`}
          style={{
            position: 'absolute',
            transform: 'rotate(-90deg)',
            transformOrigin: 'center'
          }}
        >
          <circle
            cx={thumbRadius}
            cy={thumbRadius}
            r={thumbRadius}
            fill="transparent"
            stroke="rgba(0, 0, 0, 0.7)"
            strokeWidth={thumbRadius * 2}
            // Use an explicit dash+gap pair to avoid browser-specific
            // interpretation of a single-value dash array.
            // Keep the negative offset so progress still reveals clockwise.
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={strokeDashoffset || 0}
          />
        </svg>
        {isUnlocked ? (
          <span
            aria-label="Unlocked"
            className={css`
              position: absolute;
              right: 2px;
              bottom: 2px;
              z-index: 2;
              width: 1.4rem;
              height: 1.4rem;
              display: inline-flex;
              align-items: center;
              justify-content: center;
              border-radius: 5px;
              background: rgba(15, 23, 42, 0.72);
              color: #4ade80;
              font-size: 0.85rem;
              line-height: 1;
            `}
          >
            <Icon icon="check" />
          </span>
        ) : (
          <div
            className={css`
              position: absolute;
              right: 3px;
              bottom: 3px;
              z-index: 2;
              padding: 0.1rem 0.35rem;
              border-radius: 6px;
              background: rgba(15, 23, 42, 0.72);
              color: #fff;
              font-family: var(--tw-font-ui);
              font-size: 1rem;
              font-weight: 700;
              line-height: 1.3;
              font-variant-numeric: tabular-nums;
            `}
          >
            {progress || 0}%
          </div>
        )}
        <img
          ref={ThumbLabelContainerRef}
          src={badgeSrc}
          alt="Badge"
          loading="lazy"
          className={css`
            width: 100%;
            height: 100%;
          `}
        />
      </div>
      {titleContext && (
        <FullTextReveal textContext={titleContext} text={title} />
      )}
      {modalShown && (
        <AchievementModal
          achievement={achievement}
          onShown={() => setTitleContext(null)}
          onHide={() => setModalShown(false)}
        />
      )}
    </div>
  );
}
