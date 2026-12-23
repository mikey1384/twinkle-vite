import React, { useMemo } from 'react';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { mobileMaxWidth, Color } from '~/constants/css';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import RankBadge from '~/components/RankBadge';

export default function RankBar({
  className,
  profile,
  style
}: {
  className?: string;
  profile: any;
  style?: any;
}) {
  const rankValue = Number(profile?.rank ?? 0);
  const rankColor = useMemo(() => {
    if (rankValue === 1) return Color.gold();
    if (rankValue === 2) return Color.lighterGray();
    if (rankValue === 3) return Color.orange();
    return undefined;
  }, [rankValue]);
  const rankTextColor = useMemo(() => {
    if (rankValue === 1) return Color.gold();
    if (rankValue === 2) return Color.lighterGray();
    if (rankValue === 3) return Color.orange();
    return rankValue <= 10 ? Color.logoBlue() : Color.darkGray();
  }, [rankValue]);
  const isTopThree = rankValue <= 3;
  const baseTextColor = isTopThree ? '#ffffff' : Color.darkerGray();
  const xpValueColor = Color.logoGreen();
  const trophyColor = rankTextColor;
  const xpUnitColor = useMemo(() => Color.gold(), []);
  const xpMonthColor = useMemo(
    () => (rankColor ? rankColor : Color.pink()),
    [rankColor]
  );
  // one block everywhere: hosts pass a class only to fit their own card
  const rankCardClass = useMemo(
    () =>
      css`
        display: grid;
        grid-template-columns: auto 1fr;
        align-items: center;
        gap: 1.2rem;
        padding: calc(14 * var(--px)) calc(16 * var(--px));
        border: 1px solid ${isTopThree ? '#000' : 'var(--tw-line)'};
        border-radius: var(--tw-radius-md);
        background: ${isTopThree ? '#000' : 'var(--tw-surface)'};
        box-shadow: var(--tw-shadow-card);
        color: ${baseTextColor};
      `,
    [baseTextColor, isTopThree]
  );
  const badgeClass = useMemo(
    () =>
      css`
        display: inline-flex;
        align-items: center;
        gap: 0.6rem;
        padding: ${isTopThree ? '0.45rem 1.1rem' : '0.45rem 0'};
        border-radius: 999px;
        font-size: 1.6rem;
        font-weight: 700;
        color: ${rankTextColor};
        background: ${isTopThree
          ? 'rgba(255, 255, 255, 0.14)'
          : 'rgba(255, 255, 255, 0.45)'};
        box-shadow: ${isTopThree
          ? 'inset 0 1px 0 rgba(255, 255, 255, 0.28)'
          : 'inset 0 1px 0 rgba(255, 255, 255, 0.8)'};
      `,
    [rankTextColor, isTopThree]
  );
  const panelRankBadgeClass = useMemo(
    () =>
      css`
        min-width: 3.1rem;
        height: 2.4rem;
        font-size: 1.15rem;
        @media (max-width: ${mobileMaxWidth}) {
          min-width: 2.9rem;
          height: 2.2rem;
          font-size: 1.1rem;
        }
      `,
    []
  );
  const xpInfoClass = useMemo(
    () =>
      css`
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 0.35rem;
        text-align: right;
        justify-self: end;
        @media (max-width: ${mobileMaxWidth}) {
          align-items: flex-end;
          text-align: right;
          justify-self: end;
        }
        .xp-amount {
          font-size: 1.65rem;
          font-weight: 700;
          color: ${xpValueColor};
          text-shadow: none;
          display: inline-flex;
          align-items: baseline;
        }
        .xp-value {
          color: ${xpValueColor};
        }
        .xp-unit {
          margin-left: 0.35rem;
          color: ${xpUnitColor};
          font-size: 1.45rem;
          font-weight: 600;
        }
        .xp-paren {
          color: ${rankColor ? rankColor : Color.darkerGray(0.8)};
        }
        .xp-month {
          font-size: 1.25rem;
          font-weight: 600;
          color: ${xpMonthColor};
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
        }
      `,
    [rankColor, xpMonthColor, xpUnitColor, xpValueColor]
  );
  const xpAmount = addCommasToNumber(profile.twinkleXP || 0);
  const xpThisMonthValue = useMemo(() => {
    const rawValue = profile?.xpThisMonth;
    if (rawValue === null || rawValue === undefined) return 0;
    const numericValue =
      typeof rawValue === 'string'
        ? Number(rawValue)
        : typeof rawValue === 'number'
        ? rawValue
        : Number(rawValue);
    return Number.isNaN(numericValue) ? 0 : numericValue;
  }, [profile?.xpThisMonth]);
  const monthGainLabel =
    xpThisMonthValue > 0
      ? `+${addCommasToNumber(xpThisMonthValue)} this month`
      : '';
  if (!rankValue) {
    return null;
  }

  return (
    <div style={style} className={`${rankCardClass} ${className || ''}`}>
      <div className={badgeClass}>
        <Icon icon={rankValue <= 3 ? 'trophy' : 'award'} color={trophyColor} />
        <RankBadge rank={rankValue} className={panelRankBadgeClass} />
      </div>
      <div className={xpInfoClass}>
        <span className="xp-amount">
          <span className="xp-value">{xpAmount}</span>
          <span className="xp-unit">XP</span>
        </span>
        {monthGainLabel ? (
          <span className="xp-month">
            <Icon icon="arrow-up" color={trophyColor} />
            {monthGainLabel}
          </span>
        ) : null}
      </div>
    </div>
  );
}
