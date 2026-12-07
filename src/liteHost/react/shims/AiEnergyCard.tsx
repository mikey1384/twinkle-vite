// The lite host's stand-in for components/AiEnergyCard (vite.lite-host
// .config.ts swaps it in for that build only). Renders the same inline energy
// meter and percentage pill using canonical getAiEnergyDisplay() without
// pulling in the full website's AiEnergyDashboardModal (which brings in
// Leaderboard -> UserPopup -> RichText -> PdfAttachment/pdfjs-dist +
// ImageModal/heic2any) or LumineRescueEntry (which needs React Router and
// NotiContext).
import React from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { Color, mobileMaxWidth } from '~/constants/css';
import {
  getAiEnergyDisplay,
  type AiEnergyDisplayPolicy
} from '~/helpers/aiEnergyDisplay';

const TONE = {
  green: {
    border: '#15803d',
    flat: '#22c55e'
  },
  gold: {
    border: '#b45309',
    flat: '#f59e0b'
  },
  red: {
    border: '#9f1239',
    flat: '#e11d48'
  }
} as const;

const EMPTY_BG = 'rgba(148,163,184,0.18)';
const EMPTY_BORDER = 'rgba(148,163,184,0.4)';
const EMPTY_FLAT = 'rgba(148,163,184,0.22)';

const cardCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  padding: 0.7rem 0.9rem 0.8rem;
  border: 1px solid rgba(65, 140, 235, 0.3);
  border-radius: 8px;
  background: #fff;
  font-size: 1.2rem;
  color: ${Color.darkerGray()};
`;

const inlineCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding: 0;
  background: transparent;
  border: none;
  font-size: 1.15rem;
  color: ${Color.darkerGray()};

  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.1rem;
  }
`;

const inlineRowCls = css`
  display: flex;
  align-items: center;
  gap: 0.65rem;
  position: relative;
  width: 100%;
  min-height: 2rem;
`;

const badgeCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  flex-shrink: 0;
  border: 1px solid rgba(245, 158, 11, 0.42);
  border-radius: 6px;
  background: rgba(255, 251, 235, 0.95);
  box-shadow: 0 2px 0 rgba(180, 83, 9, 0.18);
  padding: 0.25rem 0.5rem;
  font-weight: 800;
  color: ${Color.darkerGray()};
  white-space: nowrap;
`;

const boltCls = css`
  color: #f59e0b;
`;

const inlineMeterWrapCls = css`
  position: relative;
  display: flex;
  align-items: center;
  flex: 1 1 auto;
  min-width: 8rem;
`;

const inlinePercentCls = css`
  position: absolute;
  top: 50%;
  left: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 3.2rem;
  padding: 0.15rem 0.45rem;
  transform: translate(-50%, -50%);
  border-radius: 6px;
  background: rgba(17, 24, 39, 0.35);
  color: #fff;
  font-size: 1.1rem;
  font-weight: 800;
  line-height: 1;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.45);
  pointer-events: none;
  white-space: nowrap;
`;

const headerCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  flex-wrap: wrap;
`;

const percentCls = css`
  font-weight: 800;
  font-size: 1.25em;
  &[data-tone='green'] {
    color: #15803d;
  }
  &[data-tone='gold'] {
    color: #b45309;
  }
  &[data-tone='red'] {
    color: #9f1239;
  }
`;

const cellsCls = css`
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  gap: 0.4rem;
  height: 1.8rem;
`;

const cellCls = css`
  position: relative;
  overflow: hidden;
  border-radius: 6px;
  border: 2px solid;
  background-clip: padding-box;
`;

const cellFillCls = css`
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  border-radius: 4px;
`;

const cellsFlatCls = css`
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: 1fr;
  gap: 0.3rem;
  width: 100%;
  height: 1.6rem;
`;

const cellFlatCls = css`
  position: relative;
  overflow: hidden;
  border-radius: 3px;
`;

const cellFlatFillCls = css`
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  border-radius: inherit;
`;

export default function AiEnergyCard({
  energyPercent,
  energyPolicy,
  energySegments = 5,
  variant = 'standalone',
  className,
  style,
  cardRef
}: {
  energyPercent: number;
  energyPolicy?: AiEnergyDisplayPolicy | null;
  showRefillTime?: boolean;
  refillTimeDisplay?: 'inline' | 'popover';
  energySegments?: number;
  energySegmentsRemaining?: number;
  mode?: 'full_quality' | 'low_energy';
  overflowed?: boolean;
  resetNeeded?: boolean;
  resetCost?: number;
  resetPurchaseNumber?: number;
  twinkleCoins?: number;
  rechargeLoading?: boolean;
  rechargeError?: string;
  onRecharge?: () => void;
  communityFundsEligible?: boolean;
  communityFundsRequirements?: Array<{
    key: string;
    label: string;
    done: boolean;
    current?: number;
    required?: number;
  }>;
  onRechargeWithCommunityFunds?: () => void;
  variant?: 'standalone' | 'inline';
  className?: string;
  style?: React.CSSProperties;
  cardRef?: React.Ref<HTMLDivElement>;
  themeColor?: string;
  chargeCtaAttentionKey?: string;
  portaledUiActive?: boolean;
  wrapWhenNarrow?: boolean;
}) {
  const segments = Math.max(1, energySegments);
  const energyDisplay = getAiEnergyDisplay(energyPolicy, energyPercent);
  const ratio = (energyDisplay.percent ?? 0) / 100;
  const visualSegmentFill = ratio * segments;
  const tone = ratio >= 0.6 ? 'green' : ratio >= 0.3 ? 'gold' : 'red';
  const fill = TONE[tone];
  const isInline = variant === 'inline';

  const energyCells = Array.from({ length: segments }).map((_, index) => {
    const fillRatio = Math.max(0, Math.min(1, visualSegmentFill - index));
    const filled = fillRatio > 0;
    const fillWidth = `${fillRatio * 100}%`;
    if (isInline) {
      return (
        <div
          key={index}
          className={cellFlatCls}
          style={{ background: EMPTY_FLAT }}
        >
          {filled && (
            <span
              className={cellFlatFillCls}
              style={{ width: fillWidth, background: fill.flat }}
            />
          )}
        </div>
      );
    }
    return (
      <div
        key={index}
        className={cellCls}
        style={{
          background: EMPTY_BG,
          borderColor: filled ? fill.border : EMPTY_BORDER
        }}
      >
        {filled && (
          <span
            className={cellFillCls}
            style={{ width: fillWidth, background: fill.flat }}
          />
        )}
      </div>
    );
  });

  const meter = (
    <div
      className={isInline ? cellsFlatCls : cellsCls}
      role="meter"
      aria-valuenow={energyDisplay.percent ?? undefined}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label="Energy"
      aria-valuetext={energyDisplay.label}
    >
      {energyCells}
    </div>
  );

  return (
    <div
      ref={cardRef}
      className={`${isInline ? inlineCls : cardCls} ${className ?? ''}`}
      style={style}
    >
      {isInline ? (
        <div className={inlineRowCls}>
          <span className={badgeCls} aria-hidden="true">
            <Icon icon="bolt" className={boltCls} />
          </span>
          <div className={inlineMeterWrapCls}>
            {meter}
            <span className={inlinePercentCls}>{energyDisplay.label}</span>
          </div>
        </div>
      ) : (
        <>
          <div className={headerCls}>
            <span className={badgeCls}>
              <Icon icon="bolt" className={boltCls} />
              <span>Energy</span>
            </span>
            <span className={percentCls} data-tone={tone}>
              {energyDisplay.label}
            </span>
          </div>
          {meter}
        </>
      )}
    </div>
  );
}
