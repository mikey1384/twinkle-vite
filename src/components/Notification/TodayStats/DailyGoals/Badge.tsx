import React, { useEffect, useMemo, useState, useRef } from 'react';
import { useChatContext, useKeyContext } from '~/contexts';
import { css } from '@emotion/css';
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


export default function Badge({
  children,
  compact,
  isAchieved,
  isAmped
}: {
  children: string;
  // Tighter size while Live now shares the card (Today's Progress).
  compact?: boolean;
  isAchieved: boolean;
  isAmped: boolean;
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
        text-shadow: 0 1px 1px rgba(15, 23, 42, 0.22);
        box-shadow:
          inset 0 0 0 1px rgba(255, 255, 255, 0.28),
          0 2px 0 rgba(15, 23, 42, 0.14);
        cursor: ${loadingWordle ? 'default' : 'pointer'};
        transition:
          background-color 0.3s ease,
          transform 0.18s ease,
          box-shadow 0.18s ease;
        transform: ${isAmped ? 'scale(1.1)' : 'scale(1)'};
        background: ${background};
        outline: none;

        @media (hover: hover) and (pointer: fine) {
          &:hover {
            transform: translateY(-1px) scale(1.06);
            box-shadow:
              inset 0 0 0 1px rgba(255, 255, 255, 0.32),
              0 3px 0 rgba(15, 23, 42, 0.14);
            ${!isAchieved && !isAmped && !loadingWordle && inactiveGradient
              ? `background: ${inactiveGradient};`
              : ''}
          }
        }
        &:active {
          transform: translateY(1px);
          box-shadow:
            inset 0 0 0 1px rgba(255, 255, 255, 0.28),
            0 1px 0 rgba(15, 23, 42, 0.14);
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
      {loadingWordle ? <Icon icon="spinner" pulse /> : children}
      {isAchieved && !isAmped && !loadingWordle ? (
        <span
          aria-hidden="true"
          className={css`
            position: absolute;
            top: -5px;
            right: -5px;
            width: 1.6rem;
            height: 1.6rem;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            border-radius: 50%;
            background: #22c55e;
            color: #fff;
            font-size: 0.9rem;
            text-shadow: none;
            box-shadow: 0 0 0 2px #fff;
          `}
        >
          <Icon icon="check" />
        </span>
      ) : null}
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
