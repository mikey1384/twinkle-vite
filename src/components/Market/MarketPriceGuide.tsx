import React from 'react';
import { css, cx } from '@emotion/css';
import Icon from '~/components/Icon';
import { formatCoins, formatCompactCoins } from './formatters';
import type { MarketPriceHistoryPayload } from './types';

export interface MarketPriceGuideProps {
  data: MarketPriceHistoryPayload | null;
  loading?: boolean;
  subjectLabel?: string;
  unitLabel?: string;
  burnXP?: number | string | null;
  askPrice?: number | null;
  onUseMedian?: (price: number) => void;
  useButtonLabel?: string;
  onToggleChart?: () => void;
  chartExpanded?: boolean;
  compact?: boolean;
  className?: string;
}

export function isOverAskPrice(
  askPrice?: number | null,
  medianPrice?: number | null
): boolean {
  return (
    typeof askPrice === 'number' &&
    typeof medianPrice === 'number' &&
    medianPrice > 0 &&
    askPrice >= medianPrice * 2
  );
}

export default function MarketPriceGuide({
  data,
  loading = false,
  subjectLabel,
  unitLabel = 'Coins',
  burnXP,
  askPrice,
  onUseMedian,
  useButtonLabel,
  onToggleChart,
  chartExpanded = false,
  compact = false,
  className
}: MarketPriceGuideProps) {
  if (loading && !data) {
    return (
      <div
        className={cx(guideBoxCls, compact && compactGuideCls, className)}
        data-testid="market-price-guide-loading"
      >
        <span className={guideSubCls}>Checking recent completed sales...</span>
      </div>
    );
  }

  if (!data) return null;

  const label = subjectLabel || data.subject?.label || 'Market';
  const median = data.medianPrice;
  const hasMedian = typeof median === 'number' && median > 0;
  const overAsk = isOverAskPrice(askPrice, median);
  const showBurnFloor =
    data.lowSample && burnXP !== undefined && burnXP !== null && burnXP !== '';

  const rangeText =
    data.p25Price != null &&
    data.p75Price != null &&
    data.p75Price > data.p25Price
      ? `${formatCompactCoins(data.p25Price)}–${formatCompactCoins(
          data.p75Price
        )}`
      : null;

  const salesLabel = `${formatCoins(data.saleCount)} recent ${
    data.saleCount === 1 ? 'sale' : 'sales'
  }`;

  const fallbackNote =
    data.scope === 'quality_fallback'
      ? `All colors · ${label}`
      : data.expandedWindow
        ? `${data.effectiveWindow} window`
        : data.effectiveWindow;

  return (
    <div
      className={cx(guideBoxCls, compact && compactGuideCls, className)}
      data-testid="market-price-guide"
    >
      <div className={guideMainRowCls}>
        <div className={guideCopyColCls}>
          <div className={guideHeadlineCls}>
            <Icon
              icon="coins"
              style={{ color: '#d97706', fontSize: '12px', flexShrink: 0 }}
            />
            {hasMedian ? (
              <span>
                {data.lowSample ? (
                  <>
                    Limited {label} sales:{' '}
                    <strong>
                      ~{formatCoins(median)} {unitLabel}
                    </strong>
                  </>
                ) : (
                  <>
                    Typical {label} sale:{' '}
                    <strong>
                      ~{formatCoins(median)} {unitLabel}
                    </strong>
                  </>
                )}
              </span>
            ) : (
              <span>
                No completed {label} sales in the last {data.effectiveWindow}{' '}
                yet
              </span>
            )}
          </div>

          <div className={guideSubCls}>
            {hasMedian ? (
              <>
                {rangeText ? <span>{rangeText}</span> : null}
                {rangeText ? <span aria-hidden="true">·</span> : null}
                <span>{salesLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{fallbackNote}</span>
              </>
            ) : (
              <span>Prices are set directly by members when trading starts.</span>
            )}
            {showBurnFloor ? (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Burn value:{' '}
                  <strong>
                    {typeof burnXP === 'number'
                      ? `${formatCoins(burnXP)} XP`
                      : `${burnXP} XP`}
                  </strong>
                </span>
              </>
            ) : null}
          </div>
        </div>

        <div className={guideActionsCls}>
          {hasMedian && onUseMedian ? (
            <button
              type="button"
              className={useChipBtnCls}
              data-testid="market-price-guide-use-median"
              onClick={() => onUseMedian(median)}
            >
              {useButtonLabel || `Use ~${formatCoins(median)}`}
            </button>
          ) : null}
          {onToggleChart ? (
            <button
              type="button"
              className={chartToggleBtnCls}
              aria-expanded={chartExpanded}
              data-testid="market-price-guide-toggle-chart"
              onClick={onToggleChart}
            >
              <Icon icon="chart-line" />
              <span>{chartExpanded ? 'Hide chart' : 'Price trend'}</span>
            </button>
          ) : null}
        </div>
      </div>

      {overAsk ? (
        <div
          className={overAskHintCls}
          role="note"
          data-testid="market-price-guide-over-ask"
        >
          <Icon icon="info-circle" />
          <span>
            Listed above typical sales — you can also make an offer
          </span>
        </div>
      ) : null}
    </div>
  );
}

const guideBoxCls = css`
  width: 100%;
  min-width: 0;
  border-radius: 10px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: #f8fafc;
  padding: 10px 13px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 7px;
`;

const compactGuideCls = css`
  padding: 8px 11px;
  gap: 5px;
`;

const guideMainRowCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
`;

const guideCopyColCls = css`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1 1 200px;
`;

const guideHeadlineCls = css`
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: #1e293b;
  line-height: 1.35;
  font-variant-numeric: tabular-nums;
  strong {
    color: #0f172a;
    font-weight: 800;
  }
`;

const guideSubCls = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 6px;
  font-size: 12px;
  font-weight: 500;
  color: #64748b;
  line-height: 1.35;
  font-variant-numeric: tabular-nums;
  strong {
    color: #334155;
    font-weight: 700;
  }
`;

const guideActionsCls = css`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  flex-wrap: wrap;
`;

const useChipBtnCls = css`
  border: 1px solid var(--tw-accent-border, #bfdbfe);
  background: var(--tw-accent-tint, #eff6ff);
  color: var(--tw-accent-ink, #1d4ed8);
  border-radius: 999px;
  padding: 4px 11px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  transition: background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease;
  &:hover {
    background: var(--tw-accent, #418ceb);
    border-color: var(--tw-accent, #418ceb);
    color: var(--tw-accent-fg, #ffffff);
  }
`;

const chartToggleBtnCls = css`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, #ffffff);
  color: #334155;
  border-radius: 8px;
  padding: 4px 10px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color 0.14s ease, color 0.14s ease;
  &:hover {
    border-color: var(--tw-accent-border, #bfdbfe);
    color: var(--tw-accent-ink, #1d4ed8);
  }
`;

const overAskHintCls = css`
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 9px;
  border-radius: 7px;
  background: #fffbeb;
  border: 1px solid #fde68a;
  color: #92400e;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.35;
  svg {
    color: #d97706;
    flex-shrink: 0;
  }
`;
