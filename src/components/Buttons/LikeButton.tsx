import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { css, cx, keyframes } from '@emotion/css';
import Icon from '~/components/Icon';
import ErrorBoundary from '~/components/ErrorBoundary';
import { TactileActionButton } from '~/components/ContentActions';
import { useAppContext, useContentContext, useKeyContext } from '~/contexts';
import { trackEvent } from '~/helpers/analytics';

const likeLabel = 'Like';
const likedLabel = 'Liked';

const LIKE_BURST_PARTICLES = [
  { dx: '24px', dy: '-14px', color: '#ffcb32', dot: false },
  { dx: '16px', dy: '-24px', color: '#418ceb', dot: false },
  { dx: '-4px', dy: '-24px', color: '#61e265', dot: true },
  { dx: '-20px', dy: '-16px', color: '#f59e0b', dot: false },
  { dx: '-24px', dy: '4px', color: '#418ceb', dot: false },
  { dx: '-14px', dy: '18px', color: '#ffcb32', dot: true },
  { dx: '10px', dy: '20px', color: '#61e265', dot: false },
  { dx: '24px', dy: '10px', color: '#f59e0b', dot: false }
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

const likeBtnClass = css`
  && {
    overflow: visible;
  }
`;

const likePopClass = css`
  && .tw-like-icon {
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
  width: 8px;
  height: 8px;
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

function LikeButton({
  className,
  contentId,
  contentType,
  count,
  dataFeedCardInteractive,
  disabled = false,
  filled,
  likes = [],
  labelClassName,
  hideLabel,
  onRequireSignIn,
  responsiveLabel = true,
  rootType,
  showCount = false,
  showZeroCount = false,
  signInRequired = false,
  stopPropagation = false,
  style,
  theme: _theme,
  onClick = () => null
}: {
  className?: string;
  contentId: number;
  contentType: string;
  count?: number;
  dataFeedCardInteractive?: boolean;
  disabled?: boolean;
  filled?: boolean;
  likes: Array<{ id: number }>;
  labelClassName?: string;
  hideLabel?: boolean;
  onRequireSignIn?: () => void;
  responsiveLabel?: boolean;
  rootType?: string;
  showCount?: boolean;
  showZeroCount?: boolean;
  signInRequired?: boolean;
  stopPropagation?: boolean;
  style?: React.CSSProperties;
  theme?: string;
  onClick?: (v?: any) => void;
}) {
  const likeContent = useAppContext((v) => v.requestHelpers.likeContent);
  const onLikeContent = useContentContext((v) => v.actions.onLikeContent);
  const onOpenSigninModal = useAppContext(
    (v) => v.user.actions.onOpenSigninModal
  );
  const userId = useKeyContext((v) => v.myState.userId);
  const checkUserChange = useKeyContext((v) => v.helpers.checkUserChange);
  const [loading, setLoading] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    setLoading(false);
  }, [userId]);

  const liked = useMemo(() => {
    if (!Array.isArray(likes)) return false;
    for (let i = 0; i < likes.length; i++) {
      if (Number(likes[i]?.id) === Number(userId)) return true;
    }
    return false;
  }, [likes, userId]);

  const isActive = Boolean(filled || liked);
  const numericCount =
    typeof count === 'number'
      ? count
      : Array.isArray(likes)
        ? likes.length
        : 0;
  const countVisible = Boolean(
    showCount && (numericCount > 0 || showZeroCount)
  );
  const labelVisible = !hideLabel;
  const iconOnly = !labelVisible && !countVisible;
  const iconOnlyOnMobile =
    Boolean(responsiveLabel && labelVisible && !countVisible);

  const triggerBurst = () => {
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    setBurstKey((prev) => prev + 1);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setBurstKey(0), 720);
  };

  return (
    <ErrorBoundary componentPath="LikeButton">
      <TactileActionButton
        variant={isActive ? 'accent' : 'neutral'}
        iconOnly={iconOnly}
        iconOnlyOnMobile={iconOnlyOnMobile}
        disabled={loading || (!signInRequired && disabled)}
        aria-busy={loading || undefined}
        aria-pressed={liked}
        aria-label={liked ? likedLabel : likeLabel}
        title={liked ? likedLabel : likeLabel}
        data-feed-card-interactive={dataFeedCardInteractive ? 'true' : undefined}
        className={cx(
          'tw-like-btn',
          likeBtnClass,
          burstKey > 0 && likePopClass,
          className
        )}
        style={style}
        onClick={async (event) => {
          if (stopPropagation) {
            event.preventDefault();
            event.stopPropagation();
          }
          if (signInRequired || !userId) {
            if (onRequireSignIn) {
              onRequireSignIn();
            } else {
              onOpenSigninModal();
            }
            return;
          }
          if (loading || disabled) return;
          const requestUserId = userId;
          const wasLiked = liked;
          try {
            setLoading(true);
            const newLikes = await likeContent({
              id: contentId,
              contentType,
              rootType
            });
            if (!mountedRef.current || checkUserChange(requestUserId)) return;
            trackEvent('content_like', {
              content_type: contentType,
              is_unlike: wasLiked
            });
            onLikeContent({ likes: newLikes, contentType, contentId });
            if (
              !wasLiked &&
              Array.isArray(newLikes) &&
              newLikes.some(
                (item: any) => Number(item?.id) === Number(requestUserId)
              )
            ) {
              triggerBurst();
            }
            onClick({ likes: newLikes, isUnlike: wasLiked });
          } catch (error) {
            if (!checkUserChange(requestUserId)) {
              console.error(error);
            }
          } finally {
            if (mountedRef.current && !checkUserChange(requestUserId)) {
              setLoading(false);
            }
          }
        }}
      >
        <Icon
          icon={loading ? 'spinner' : 'thumbs-up'}
          pulse={loading}
          className="tw-like-icon"
        />
        {labelVisible && (
          <span
            className={cx(
              responsiveLabel && 'tw-action-label--responsive',
              labelClassName
            )}
          >
            {countVisible ? likeLabel : liked ? likedLabel : likeLabel}
          </span>
        )}
        {countVisible && (
          <span className="tw-action-count">{numericCount}</span>
        )}
        {burstKey > 0 ? (
          <span key={burstKey} className={burstWrapClass} aria-hidden="true">
            {LIKE_BURST_PARTICLES.map((particle, idx) => (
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
    </ErrorBoundary>
  );
}

export default memo(LikeButton);
