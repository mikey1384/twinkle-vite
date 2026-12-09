import React, { useEffect, useMemo, useState, useRef } from 'react';
import { useChatContext, useKeyContext } from '~/contexts';
import { css, keyframes } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import Icon from '~/components/Icon';
import {
  GENERAL_CHAT_ID,
  GENERAL_CHAT_PATH_ID
} from '~/constants/defaultValues';

const gradientMap: {
  [key: string]: {
    achieved: string;
    notAchieved?: string;
  };
} = {
  W: {
    achieved: `linear-gradient(135deg, #ff8c00 0%, #ffc040 100%)`,
    notAchieved: `linear-gradient(135deg, rgba(255, 140, 0, 0.3) 0%, rgba(255, 192, 64, 0.3) 100%)`
  },
  G: {
    achieved: `linear-gradient(135deg, #db0076 0%, #ff4088 100%)`,
    notAchieved: `linear-gradient(135deg, rgba(219, 0, 118, 0.3) 0%, rgba(255, 64, 136, 0.3) 100%)`
  },
  A: {
    achieved: `linear-gradient(135deg, #0047ab 0%, #408cff 100%)`,
    notAchieved: `linear-gradient(135deg, rgba(0, 71, 171, 0.3) 0%, rgba(64, 140, 255, 0.3) 100%)`
  }
};

// All three goals done (Mikey 12-09): the tiles become glassy jewels. `deep`
// colours the lit bottom bevel and lip, `glow` the soft ambient shadow.
const jewelTones: {
  [key: string]: { deep: string; glow: string };
} = {
  W: { deep: '179, 92, 0', glow: '255, 140, 0' },
  G: { deep: '150, 0, 82', glow: '255, 40, 120' },
  A: { deep: '0, 44, 112', glow: '40, 120, 255' }
};

// One pass of the Platinum light band (PlatinumSurface sheenClass: 105deg
// soft white band, screen blend), invisible before and after.
const jewelSweep = keyframes`
  0% { transform: translate3d(-62%, 0, 0); opacity: 0; }
  12% { opacity: 1; }
  82% { opacity: 1; }
  100% { transform: translate3d(62%, 0, 0); opacity: 0; }
`;

const glassClass = css`
  position: absolute;
  inset: 0;
  z-index: 1;
  border-radius: inherit;
  overflow: hidden;
  pointer-events: none;
  /* curved glossy reflection across the top of the glass */
  &::before {
    content: '';
    position: absolute;
    left: -25%;
    right: -25%;
    top: -62%;
    height: 108%;
    border-radius: 50%;
    background: linear-gradient(
      180deg,
      rgba(255, 255, 255, 0.5) 0%,
      rgba(255, 255, 255, 0.2) 62%,
      rgba(255, 255, 255, 0.04) 100%
    );
  }
  /* faint light caught along the bottom of the glass */
  &::after {
    content: '';
    position: absolute;
    left: 18%;
    right: 18%;
    bottom: 3px;
    height: 32%;
    border-radius: 50%;
    background: radial-gradient(
      closest-side,
      rgba(255, 255, 255, 0.22),
      rgba(255, 255, 255, 0)
    );
  }
`;

const shineClass = (index: number) => css`
  position: absolute;
  top: -20%;
  bottom: -20%;
  left: -30%;
  width: 160%;
  background: linear-gradient(
    105deg,
    rgba(255, 255, 255, 0) 30%,
    rgba(255, 255, 255, 0.32) 42%,
    rgba(255, 255, 255, 0.78) 50%,
    rgba(255, 255, 255, 0.32) 58%,
    rgba(255, 255, 255, 0) 70%
  );
  mix-blend-mode: screen;
  opacity: 0;
  transform: translate3d(-62%, 0, 0);
  /* W -> G -> A, staggered so it reads as one beam crossing the row */
  animation: ${jewelSweep} 0.9s cubic-bezier(0.45, 0.05, 0.25, 1)
    ${0.2 + index * 0.16}s 1 both;
  @media (prefers-reduced-motion: reduce) {
    animation: none;
    display: none;
  }
`;

export default function Badge({
  children,
  allAchieved,
  compact,
  index = 0,
  isAchieved,
  isAmped,
  settled = true
}: {
  children: string;
  // Every daily goal (W, G, A) is done.
  allAchieved?: boolean;
  // Tighter size while Live now shares the card (Today's Progress).
  compact?: boolean;
  // Position in the row; staggers the one-shot shine left to right.
  index?: number;
  isAchieved: boolean;
  isAmped: boolean;
  // The loading wave is over; the jewel shine waits for this.
  settled?: boolean;
}) {
  const navigate = useNavigate();
  const setMobileMenuShown = useKeyContext((v) => v.helpers.setMobileMenuShown);
  const onUpdateSelectedChannelId = useChatContext(
    (v) => v.actions.onUpdateSelectedChannelId
  );
  const onSetWordleModalShown = useChatContext(
    (v) => v.actions.onSetWordleModalShown
  );
  const isMountedRef = useRef(true);
  const chatLoadedRef = useRef(false);
  const chatLoaded = useChatContext((v) => v.state.loaded);
  const timerIdRef = useRef<any>(null);
  const [loadingWordle, setLoadingWordle] = useState(false);
  const achievedGradient = useMemo(
    () => gradientMap[children]?.achieved,
    [children]
  );
  const inactiveGradient = useMemo(
    () => gradientMap[children]?.notAchieved || 'var(--color-not-achieved)',
    [children]
  );

  const background = useMemo(() => {
    if (isAmped) {
      return achievedGradient || inactiveGradient;
    }
    return isAchieved && !loadingWordle
      ? achievedGradient || inactiveGradient
      : inactiveGradient;
  }, [achievedGradient, inactiveGradient, isAchieved, isAmped, loadingWordle]);

  useEffect(() => {
    chatLoadedRef.current = chatLoaded;
  }, [chatLoaded]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (timerIdRef.current) {
        clearTimeout(timerIdRef.current);
      }
    };
  }, []);

  const isJewel = !!allAchieved && settled && !isAmped && !loadingWordle;
  const tone = jewelTones[children] || jewelTones.A;
  const restShadow = isJewel
    ? `inset 0 1px 0 rgba(255, 255, 255, 0.85),
          inset 0 0 0 1px rgba(255, 255, 255, 0.42),
          inset 0 -3px 0 rgba(${tone.deep}, 0.55),
          inset 0 -7px 10px -4px rgba(${tone.deep}, 0.45),
          0 2px 0 rgba(${tone.deep}, 0.75),
          0 5px 12px -3px rgba(${tone.glow}, 0.5)`
    : `inset 0 0 0 1px rgba(255, 255, 255, 0.28),
          0 2px 0 rgba(15, 23, 42, 0.14)`;
  const hoverShadow = isJewel
    ? `inset 0 1px 0 rgba(255, 255, 255, 0.9),
            inset 0 0 0 1px rgba(255, 255, 255, 0.5),
            inset 0 -3px 0 rgba(${tone.deep}, 0.55),
            inset 0 -7px 10px -4px rgba(${tone.deep}, 0.45),
            0 3px 0 rgba(${tone.deep}, 0.75),
            0 7px 14px -3px rgba(${tone.glow}, 0.55)`
    : `inset 0 0 0 1px rgba(255, 255, 255, 0.32),
            0 3px 0 rgba(15, 23, 42, 0.14)`;
  const activeShadow = isJewel
    ? `inset 0 1px 0 rgba(255, 255, 255, 0.8),
          inset 0 0 0 1px rgba(255, 255, 255, 0.42),
          inset 0 -2px 0 rgba(${tone.deep}, 0.55),
          0 1px 0 rgba(${tone.deep}, 0.75),
          0 2px 6px -2px rgba(${tone.glow}, 0.45)`
    : `inset 0 0 0 1px rgba(255, 255, 255, 0.28),
            0 1px 0 rgba(15, 23, 42, 0.14)`;
  const size = compact ? 38 : 42;
  const label =
    children === 'W' ? 'Wordle' : children === 'G' ? 'Grammarbles' : 'Arena';

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`${label}${isAchieved ? ' (done today)' : ''}`}
      title={label}
      onClick={handleBadgeClick}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          handleBadgeClick();
        }
      }}
      className={css`
        display: inline-flex;
        justify-content: center;
        align-items: center;
        position: relative;
        width: ${size}px;
        height: ${size}px;
        margin: ${compact ? '0.15rem' : '0.4rem'};
        /* Crisp tactile tile (Mikey 12-09): same goal colors, rounded
           square, a soft lip instead of flat oversized circles. */
        border-radius: 12px;
        color: white;
        font-family: var(--tw-font-ui);
        font-size: ${compact ? '1.45rem' : '1.55rem'};
        font-weight: 800;
        text-shadow: ${isJewel
          ? `0 1px 2px rgba(${tone.deep}, 0.6)`
          : '0 1px 1px rgba(15, 23, 42, 0.22)'};
        box-shadow: ${restShadow};
        cursor: ${loadingWordle ? 'default' : 'pointer'};
        transition:
          background-color 0.3s ease,
          transform 0.18s ease,
          box-shadow 0.18s ease;
        transform: ${isAmped ? 'scale(1.1)' : 'scale(1)'};
        background: ${background};
        outline: none;

        @media (forced-colors: active) {
          border: 2px solid ${isAchieved ? 'Highlight' : 'CanvasText'};
        }
        @media (hover: hover) and (pointer: fine) {
          &:hover {
            transform: translateY(-1px) scale(1.06);
            box-shadow: ${hoverShadow};
            ${!isAchieved && !isAmped && !loadingWordle && inactiveGradient
              ? `background: ${inactiveGradient};`
              : ''}
          }
        }
        &:active {
          transform: translateY(1px);
          box-shadow: ${activeShadow};
        }
        &:focus-visible {
          box-shadow:
            inset 0 0 0 1px rgba(255, 255, 255, 0.28),
            0 0 0 3px rgba(37, 99, 235, 0.35);
        }
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
        ${compact
          ? `&::after {
          /* Keep a 42px tap target around the smaller tile. */
          content: '';
          position: absolute;
          inset: -2px;
          border-radius: 14px;
        }`
          : ''}
      `}
    >
      {isJewel ? (
        <span aria-hidden="true" className={glassClass}>
          <span className={shineClass(index)} />
        </span>
      ) : null}
      <span
        className={css`
          position: relative;
          z-index: 2;
          line-height: 1;
        `}
      >
        {loadingWordle ? <Icon icon="spinner" pulse /> : children}
      </span>
    </div>
  );

  function handleBadgeClick() {
    switch (children) {
      case 'W':
        handleWordleButtonClick();
        break;
      case 'G': {
        if (timerIdRef.current) {
          clearTimeout(timerIdRef.current);
          timerIdRef.current = null;
        }
        setLoadingWordle(false);
        // Grammarbles is its own page now
        navigate('/grammarbles');
        setMobileMenuShown(false);
        break;
      }
      case 'A': {
        if (timerIdRef.current) {
          clearTimeout(timerIdRef.current);
          timerIdRef.current = null;
        }
        setLoadingWordle(false);
        // Arena (Train or a battle) is its own page now
        navigate('/arena');
        setMobileMenuShown(false);
        break;
      }
      default:
        break;
    }
  }

  function handleWordleButtonClick(): any {
    if (!isMountedRef.current || loadingWordle) return;
    setLoadingWordle(true);
    if (!chatLoadedRef.current) {
      timerIdRef.current = setTimeout(() => handleWordleButtonClick(), 500);
      return;
    }
    onUpdateSelectedChannelId(GENERAL_CHAT_ID);
    timerIdRef.current = setTimeout(() => {
      navigate(`/chat/${GENERAL_CHAT_PATH_ID}`);
      setTimeout(() => {
        onSetWordleModalShown(true);
      }, 300);
    }, 10);
  }
}
