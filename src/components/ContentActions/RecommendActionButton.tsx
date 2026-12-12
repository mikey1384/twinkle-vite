import React, { useEffect, useRef, useState } from 'react';
import { css, cx, keyframes } from '@emotion/css';
import Icon from '~/components/Icon';
import { mobileMaxWidth } from '~/constants/css';
import TactileActionButton from './TactileActionButton';

const HEART_BURST_PARTICLES = [
  { dx: '24px', dy: '-14px', color: '#f59e0b', dot: false },
  { dx: '14px', dy: '-24px', color: '#fbbf24', dot: true },
  { dx: '-6px', dy: '-24px', color: '#d97706', dot: false },
  { dx: '-22px', dy: '-14px', color: '#f59e0b', dot: true },
  { dx: '-24px', dy: '6px', color: '#fbbf24', dot: false },
  { dx: '-12px', dy: '20px', color: '#d97706', dot: true },
  { dx: '12px', dy: '20px', color: '#f59e0b', dot: false },
  { dx: '24px', dy: '8px', color: '#fbbf24', dot: true }
];

const popKeyframes = keyframes`
  0% { transform: scale(1); }
  35% { transform: scale(1.32) rotate(-10deg); }
  100% { transform: scale(1); }
`;

const flyKeyframes = keyframes`
  0% { transform: translate(-50%, -50%) scale(0.35) rotate(0deg); opacity: 1; }
  70% { opacity: 1; }
  100% { transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1) rotate(90deg); opacity: 0; }
`;

const recommendIdleClass = css`
  && {
    overflow: visible;
    .tw-rec-heart {
      color: #d97706;
      transition: color 0.15s var(--tw-ease, ease);
    }
    @media (hover: hover) and (pointer: fine) {
      &:not(:disabled):hover {
        --tw-action-lip: #fde68a;
        background: #fffbeb;
        border-color: #f59e0b;
        color: #78350f;
        box-shadow: 0 calc(2 * var(--px)) 0 #fde68a;
      }
    }
  }
`;

const recommendActiveClass = css`
  && {
    overflow: visible;
    .tw-rec-heart {
      color: #d97706;
    }
  }
`;

const popClass = css`
  && .tw-rec-heart {
    animation: ${popKeyframes} 0.42s var(--tw-ease, ease);
  }
`;

const burstWrapClass = css`
  position: absolute;
  left: 50%;
  top: 50%;
  width: 0;
  height: 0;
  pointer-events: none;
  z-index: 4;
`;

const burstParticleClass = css`
  position: absolute;
  left: 0;
  top: 0;
  width: 9px;
  height: 9px;
  clip-path: polygon(
    50% 0,
    62% 38%,
    100% 50%,
    62% 62%,
    50% 100%,
    38% 62%,
    0 50%,
    38% 38%
  );
  animation: ${flyKeyframes} 0.68s var(--tw-ease, ease) forwards;
  &.dot {
    clip-path: none;
    border-radius: 50%;
    width: 5px;
    height: 5px;
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none !important;
    display: none;
  }
`;

const hideLabelMobileClass = css`
  @media (max-width: ${mobileMaxWidth}) {
    display: none;
  }
`;

export default function RecommendActionButton({
  isRecommendedByUser,
  count,
  showLabel = false,
  keepLabelOnMobile = false,
  showCount = false,
  loading = false,
  disabled = false,
  burstNonce = 0,
  onClick,
  className,
  style,
  dataFeedCardInteractive
}: {
  isRecommendedByUser: boolean;
  count?: number;
  showLabel?: boolean;
  keepLabelOnMobile?: boolean;
  showCount?: boolean;
  loading?: boolean;
  disabled?: boolean;
  burstNonce?: number;
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
  className?: string;
  style?: React.CSSProperties;
  dataFeedCardInteractive?: boolean;
}) {
  const [burstKey, setBurstKey] = useState(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!burstNonce) return;
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    setBurstKey(burstNonce);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setBurstKey(0), 720);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [burstNonce]);

  const numericCount = Number(count || 0);
  const hasVisibleCount = Boolean(showCount && numericCount > 0);
  const iconOnly = !showLabel && !hasVisibleCount;
  const iconOnlyOnMobile = showLabel && !keepLabelOnMobile && !hasVisibleCount;
  const labelText = isRecommendedByUser ? 'Recommended' : 'Recommend';
  const ariaLabel = hasVisibleCount
    ? `${labelText}, ${numericCount}`
    : labelText;

  return (
    <TactileActionButton
      variant={isRecommendedByUser ? 'amber' : 'neutral'}
      iconOnly={iconOnly}
      iconOnlyOnMobile={iconOnlyOnMobile}
      loading={false}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      aria-pressed={isRecommendedByUser}
      aria-label={ariaLabel}
      title={isRecommendedByUser ? 'Recommended — click to undo' : 'Recommend'}
      className={cx(
        'tw-recommend-btn',
        isRecommendedByUser ? recommendActiveClass : recommendIdleClass,
        burstKey > 0 && popClass,
        className
      )}
      style={style}
      data-feed-card-interactive={dataFeedCardInteractive ? 'true' : undefined}
      onClick={onClick}
    >
      {loading ? (
        <Icon icon="spinner" pulse className="tw-rec-heart" />
      ) : (
        <svg
          className="tw-rec-heart"
          viewBox="0 0 24 24"
          width="15"
          height="15"
          fill={isRecommendedByUser ? 'currentColor' : 'none'}
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 20.5s-8.5-4.9-8.5-11A4.8 4.8 0 0 1 12 6.6a4.8 4.8 0 0 1 8.5 2.9c0 6.1-8.5 11-8.5 11z" />
        </svg>
      )}
      {showLabel ? (
        <span className={keepLabelOnMobile ? undefined : hideLabelMobileClass}>{labelText}</span>
      ) : null}
      {hasVisibleCount ? (
        <span className="tw-action-count">{numericCount}</span>
      ) : null}
      {burstKey > 0 ? (
        <span key={burstKey} className={burstWrapClass} aria-hidden="true">
          {HEART_BURST_PARTICLES.map((particle, idx) => (
            <span
              key={idx}
              className={cx(burstParticleClass, particle.dot && 'dot')}
              style={
                {
                  background: particle.color,
                  '--dx': particle.dx,
                  '--dy': particle.dy
                } as React.CSSProperties
              }
            />
          ))}
        </span>
      ) : null}
    </TactileActionButton>
  );
}
