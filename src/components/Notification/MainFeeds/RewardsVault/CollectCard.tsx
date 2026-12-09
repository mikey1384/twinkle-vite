import React from 'react';
import { css, keyframes } from '@emotion/css';
import Icon from '~/components/Icon';
import { addCommasToNumber } from '~/helpers/stringHelpers';

// The Rewards vault: XP from recommendations, Spark milestones and original
// Subjects (plus legacy Twinkles and Coins) accumulates here until the member
// opens it. Every number shown is the latest server snapshot.

const glowPulse = keyframes`
  0%, 100% {
    box-shadow:
      0 0 0 1px rgba(245, 158, 11, 0.18),
      0 10px 28px -12px rgba(217, 119, 6, 0.45),
      0 0 22px -6px rgba(251, 191, 36, 0.35);
  }
  50% {
    box-shadow:
      0 0 0 1px rgba(245, 158, 11, 0.28),
      0 12px 32px -12px rgba(217, 119, 6, 0.55),
      0 0 32px -4px rgba(251, 191, 36, 0.55);
  }
`;

const sheenSweep = keyframes`
  0% { transform: translateX(-160%) skewX(-22deg); }
  55%, 100% { transform: translateX(420%) skewX(-22deg); }
`;

const twinkle = keyframes`
  0%, 100% { opacity: 0.25; transform: scale(0.7) rotate(0deg); }
  50% { opacity: 1; transform: scale(1) rotate(20deg); }
`;

const cardClass = css`
  position: relative;
  overflow: hidden;
  isolation: isolate;
  margin-bottom: 1rem;
  padding: 1.5rem 1.6rem 1.6rem;
  border-radius: var(--tw-radius-lg, 16px);
  border: 1.5px solid #f2b84b;
  background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 50%, #fde68a 100%);
  color: #78350f;
  animation: ${glowPulse} 3.6s ease-in-out infinite;
  box-shadow:
    0 0 0 1px rgba(245, 158, 11, 0.18),
    0 10px 28px -12px rgba(217, 119, 6, 0.45),
    0 0 22px -6px rgba(251, 191, 36, 0.35);
  &::before {
    content: '';
    position: absolute;
    inset: -40% -20% auto auto;
    width: 70%;
    height: 140%;
    background: radial-gradient(
      closest-side,
      rgba(255, 255, 255, 0.85),
      rgba(255, 255, 255, 0)
    );
    pointer-events: none;
    z-index: -1;
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const sparkleClass = css`
  position: absolute;
  width: 1rem;
  height: 1rem;
  color: #f59e0b;
  pointer-events: none;
  animation: ${twinkle} 2.8s ease-in-out infinite;
  @media (prefers-reduced-motion: reduce) {
    animation: none;
    opacity: 0.6;
  }
`;

const eyebrowClass = css`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 1.15rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #b45309;
`;

const amountClass = css`
  margin-top: 0.35rem;
  font-size: 3rem;
  font-weight: 900;
  line-height: 1.1;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
  color: #92400e;
  text-shadow: 0 1px 0 rgba(255, 255, 255, 0.75);
  overflow-wrap: anywhere;
`;

const pillRowClass = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.7rem;
`;

const pillClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.25rem 0.75rem;
  border-radius: 9999px;
  background: rgba(255, 255, 255, 0.72);
  border: 1px solid rgba(217, 119, 6, 0.35);
  color: #92400e;
  font-size: 1.2rem;
  font-weight: 700;
  line-height: 1.3;
  font-variant-numeric: tabular-nums;
`;

const buttonClass = css`
  position: relative;
  overflow: hidden;
  isolation: isolate;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  width: 100%;
  margin-top: 1.3rem;
  padding: 1.1rem 1.4rem;
  border: 1px solid #c2710c;
  border-radius: 12px;
  background: linear-gradient(180deg, #fbbf24 0%, #f59e0b 48%, #d97706 100%);
  color: #fff;
  font-family: inherit;
  font-size: 1.6rem;
  font-weight: 800;
  letter-spacing: 0.01em;
  line-height: 1.25;
  white-space: normal;
  text-align: center;
  text-shadow: 0 1px 1px rgba(146, 64, 14, 0.55);
  cursor: pointer;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.55),
    0 3px 0 #b45309,
    0 8px 18px -6px rgba(180, 83, 9, 0.6);
  transition:
    transform 0.12s ease,
    box-shadow 0.12s ease,
    filter 0.15s ease;
  -webkit-tap-highlight-color: transparent;
  &::after {
    content: '';
    position: absolute;
    top: -20%;
    bottom: -20%;
    left: 0;
    width: 28%;
    background: linear-gradient(
      90deg,
      rgba(255, 255, 255, 0) 0%,
      rgba(255, 255, 255, 0.65) 50%,
      rgba(255, 255, 255, 0) 100%
    );
    transform: translateX(-160%) skewX(-22deg);
    animation: ${sheenSweep} 3.2s ease-in-out 0.6s infinite;
    pointer-events: none;
    z-index: 1;
  }
  > * {
    position: relative;
    z-index: 2;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      filter: brightness(1.05) saturate(1.05);
    }
  }
  &:active:not(:disabled) {
    transform: translateY(2px);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.45),
      0 1px 0 #b45309,
      0 4px 10px -6px rgba(180, 83, 9, 0.6);
  }
  &:focus-visible {
    outline: none;
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.55),
      0 3px 0 #b45309,
      0 0 0 4px rgba(251, 191, 36, 0.55);
  }
  &:disabled {
    cursor: default;
    filter: saturate(0.75);
    &::after {
      animation: none;
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    transition: none;
    &::after {
      animation: none;
      opacity: 0;
    }
  }
`;

const errorClass = css`
  margin-top: 0.8rem;
  font-size: 1.25rem;
  font-weight: 600;
  color: #b91c1c;
  text-align: center;
`;

export default function CollectCard({
  collecting,
  error,
  onCollect,
  totalRewardedTwinkles,
  totalRewardedTwinkleCoins,
  unclaimedVaultCount,
  unclaimedVaultXP,
  twinkleXPValue
}: {
  collecting: boolean;
  error: string;
  onCollect: () => void;
  totalRewardedTwinkles: number;
  totalRewardedTwinkleCoins: number;
  unclaimedVaultCount: number;
  unclaimedVaultXP: number;
  twinkleXPValue: number;
}) {
  const totalCollectibleXP =
    unclaimedVaultXP + totalRewardedTwinkles * twinkleXPValue;
  const coinLabel = `+${addCommasToNumber(totalRewardedTwinkleCoins)} Coin${
    totalRewardedTwinkleCoins === 1 ? '' : 's'
  }`;
  const headline =
    totalCollectibleXP > 0
      ? `+${addCommasToNumber(totalCollectibleXP)} XP`
      : coinLabel;

  return (
    <section className={cardClass} aria-label="Collect your rewards">
      <Icon
        icon="sparkles"
        className={sparkleClass}
        style={{ top: '1.1rem', right: '1.4rem' }}
        aria-hidden="true"
      />
      <Icon
        icon="star"
        className={sparkleClass}
        style={{
          top: '3.6rem',
          right: '3.6rem',
          width: '0.7rem',
          height: '0.7rem',
          animationDelay: '0.9s'
        }}
        aria-hidden="true"
      />
      <Icon
        icon="sparkles"
        className={sparkleClass}
        style={{
          top: '5.4rem',
          right: '1.6rem',
          width: '0.8rem',
          height: '0.8rem',
          animationDelay: '1.7s'
        }}
        aria-hidden="true"
      />
      <div className={eyebrowClass}>
        <Icon icon="gift" aria-hidden="true" />
        Your rewards are ready
      </div>
      <div className={amountClass}>{headline}</div>
      <div className={pillRowClass}>
        {unclaimedVaultCount > 0 && (
          <span className={pillClass}>
            {addCommasToNumber(unclaimedVaultCount)} reward
            {unclaimedVaultCount === 1 ? '' : 's'} waiting
          </span>
        )}
        {totalRewardedTwinkles > 0 && (
          <span className={pillClass}>
            <Icon icon="star" style={{ color: '#f59e0b' }} aria-hidden="true" />
            {addCommasToNumber(totalRewardedTwinkles)} Twinkle
            {totalRewardedTwinkles === 1 ? '' : 's'}
          </span>
        )}
        {totalRewardedTwinkleCoins > 0 && totalCollectibleXP > 0 && (
          <span className={pillClass}>
            <Icon icon="coins" style={{ color: '#d97706' }} aria-hidden="true" />
            {coinLabel}
          </span>
        )}
      </div>
      <button
        type="button"
        className={buttonClass}
        disabled={collecting}
        aria-busy={collecting}
        onClick={onCollect}
      >
        <Icon
          icon={collecting ? 'spinner' : 'sparkles'}
          pulse={collecting}
          aria-hidden="true"
        />
        <span>{collecting ? 'Opening your rewards…' : 'Collect Rewards'}</span>
      </button>
      {error ? (
        <div className={errorClass} role="alert">
          {error}
        </div>
      ) : null}
    </section>
  );
}
