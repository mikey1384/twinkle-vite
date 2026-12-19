import React, { useState } from 'react';
import { css, cx } from '@emotion/css';
import Icon from '~/components/Icon';
import MarketPriceChart from '~/components/Market/MarketPriceChart';
import MarketPriceGuide from '~/components/Market/MarketPriceGuide';
import MarketSparkline from '~/components/Market/MarketSparkline';
import type {
  AICardQuality,
  MarketHistoryWindow
} from '~/components/Market/types';
import {
  useAICardBenchmarks,
  useMarketPriceHistory
} from '~/components/Market/useMarketPriceHistory';
import { addCommasToNumber } from '~/helpers/stringHelpers';

const QUALITY_ORDER: AICardQuality[] = [
  'common',
  'superior',
  'rare',
  'elite',
  'legendary'
];

function capitalize(str: string): string {
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : '';
}

function formatCompactCoins(n: number): string {
  const v = Math.round(Number(n) || 0);
  if (v >= 1_000_000) {
    const m = v / 1_000_000;
    return `${m >= 10 ? m.toFixed(0) : m.toFixed(1)}M`;
  }
  if (v >= 10_000) {
    const k = v / 1000;
    return `${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)}k`;
  }
  return addCommasToNumber(v);
}

export default function AICardsMarketBanner({
  quality,
  color,
  onSelectQuality
}: {
  quality?: string | null;
  color?: string | null;
  onSelectQuality?: (quality: AICardQuality) => void;
}) {
  const [window, setWindow] = useState<MarketHistoryWindow>('30d');
  const [chartExpanded, setChartExpanded] = useState(true);
  const [unfilteredExpanded, setUnfilteredExpanded] = useState(false);
  const [selectedBenchmarkQuality, setSelectedBenchmarkQuality] =
    useState<AICardQuality>('elite');

  const hasClassFilter = Boolean(quality || color);

  const classHistory = useMarketPriceHistory(
    hasClassFilter
      ? {
          assetType: 'ai_card',
          quality: quality || null,
          color: color || null,
          window
        }
      : unfilteredExpanded
        ? {
            assetType: 'ai_card',
            quality: selectedBenchmarkQuality,
            window
          }
        : null,
    { enabled: hasClassFilter || unfilteredExpanded }
  );

  const benchmarksQuery = useAICardBenchmarks({ enabled: !hasClassFilter });

  const hasClassChart = (classHistory.data?.series?.length ?? 0) >= 2;

  if (hasClassFilter) {
    const subjectLabel =
      color && quality
        ? `${capitalize(color)} ${capitalize(quality)}`
        : quality
          ? capitalize(quality)
          : color
            ? `${capitalize(color)} Card`
            : 'AI Cards';
    const showFilteredChart = chartExpanded && hasClassChart;

    return (
      <section
        className={bannerWrapCls}
        data-testid="explore-ai-cards-market-guide"
        aria-label={`${subjectLabel} market prices and trends`}
      >
        <MarketPriceGuide
          data={classHistory.data}
          loading={classHistory.loading}
          subjectLabel={
            classHistory.data?.scope === 'quality_fallback' && quality
              ? capitalize(quality)
              : subjectLabel
          }
          onToggleChart={
            hasClassChart ? () => setChartExpanded((v) => !v) : undefined
          }
          chartExpanded={showFilteredChart}
          window={!showFilteredChart ? window : undefined}
          onWindowChange={!showFilteredChart ? setWindow : undefined}
        />
        {showFilteredChart ? (
          <MarketPriceChart
            series={classHistory.data?.series || []}
            window={window}
            onWindowChange={setWindow}
            loading={classHistory.loading && !classHistory.data}
            title={`${
              classHistory.data?.subject?.label || subjectLabel
            } price trend`}
            subtitle={
              classHistory.data?.scope === 'quality_fallback'
                ? 'Showing all colors in this quality'
                : classHistory.data?.expandedWindow
                  ? `Expanded to ${classHistory.data.effectiveWindow}`
                  : undefined
            }
            compact
          />
        ) : null}
      </section>
    );
  }

  const benchmarks = benchmarksQuery.data?.benchmarks;
  const availableQualities = benchmarks
    ? QUALITY_ORDER.filter(
        (q) =>
          benchmarks[q] &&
          typeof benchmarks[q].medianPrice === 'number' &&
          (benchmarks[q].medianPrice || 0) > 0
      )
    : [];

  return (
    <section
      className={unfilteredBarCls}
      data-testid="explore-ai-cards-market-bar"
      aria-label="AI Cards market prices and trends"
    >
      <div className={unfilteredHeaderCls}>
        <button
          type="button"
          className={unfilteredToggleCls}
          aria-expanded={unfilteredExpanded}
          onClick={() => setUnfilteredExpanded((v) => !v)}
        >
          <span className={unfilteredTitleCls}>
            <Icon icon="chart-line" />
            <span>Market Prices &amp; Trends</span>
          </span>
          <span className={unfilteredHintCls}>
            {unfilteredExpanded ? 'Hide trend' : 'Typical completed sales'}
          </span>
          <Icon icon={unfilteredExpanded ? 'chevron-up' : 'chevron-down'} />
        </button>

        {availableQualities.length > 0 ? (
          <div className={benchmarkChipsRowCls}>
            {availableQualities.map((q) => {
              const b = benchmarks![q];
              const isSelected =
                unfilteredExpanded && selectedBenchmarkQuality === q;
              return (
                <button
                  key={q}
                  type="button"
                  className={cx(
                    benchmarkChipCls,
                    isSelected && benchmarkChipActiveCls
                  )}
                  onClick={() => {
                    setSelectedBenchmarkQuality(q);
                    setUnfilteredExpanded(true);
                    onSelectQuality?.(q);
                  }}
                >
                  <span className="bm-q">{capitalize(q)}</span>
                  <strong className="bm-p">
                    ~{formatCompactCoins(b.medianPrice || 0)}
                  </strong>
                  <MarketSparkline
                    points={b.sparkline}
                    width={28}
                    height={12}
                    ariaLabel={`${capitalize(q)} 7-day trend`}
                  />
                </button>
              );
            })}
          </div>
        ) : benchmarksQuery.loading ? (
          <span className={unfilteredHintCls}>Loading benchmarks...</span>
        ) : null}
      </div>

      {unfilteredExpanded ? (
        <div className={expandedPanelCls}>
          <div className={tierTabsCls} role="tablist" aria-label="Card quality">
            {QUALITY_ORDER.map((q) => (
              <button
                key={q}
                type="button"
                role="tab"
                aria-selected={selectedBenchmarkQuality === q}
                className={cx(
                  tierTabCls,
                  selectedBenchmarkQuality === q && tierTabActiveCls
                )}
                onClick={() => setSelectedBenchmarkQuality(q)}
              >
                {capitalize(q)}
              </button>
            ))}
          </div>
          <MarketPriceGuide
            data={classHistory.data}
            loading={classHistory.loading}
            subjectLabel={capitalize(selectedBenchmarkQuality)}
            window={!hasClassChart ? window : undefined}
            onWindowChange={!hasClassChart ? setWindow : undefined}
            compact
          />
          {hasClassChart ? (
            <MarketPriceChart
              series={classHistory.data?.series || []}
              window={window}
              onWindowChange={setWindow}
              loading={classHistory.loading && !classHistory.data}
              title={`${capitalize(selectedBenchmarkQuality)} AI Card trend`}
              compact
            />
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

const bannerWrapCls = css`
  width: 100%;
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const unfilteredBarCls = css`
  width: 100%;
  margin-top: 12px;
  border-radius: 11px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, #ffffff);
  padding: 9px 12px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const unfilteredHeaderCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
`;

const unfilteredToggleCls = css`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border: 0;
  background: transparent;
  padding: 2px 4px;
  cursor: pointer;
  color: #0f172a;
  font-size: 13px;
  font-weight: 700;
`;

const unfilteredTitleCls = css`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  svg {
    color: var(--tw-accent-ink, #2563eb);
    font-size: 12px;
  }
`;

const unfilteredHintCls = css`
  font-size: 12px;
  font-weight: 500;
  color: #64748b;
`;

const benchmarkChipsRowCls = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
`;

const benchmarkChipCls = css`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: #f8fafc;
  color: #334155;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition: border-color 0.14s ease, background-color 0.14s ease;
  .bm-q {
    color: #64748b;
    font-weight: 600;
  }
  .bm-p {
    color: #0f172a;
    font-weight: 800;
  }
  &:hover {
    border-color: var(--tw-accent-border, #bfdbfe);
    background: var(--tw-accent-tint, #eff6ff);
  }
`;

const benchmarkChipActiveCls = css`
  border-color: var(--tw-accent-border, #bfdbfe);
  background: var(--tw-accent-tint, #eff6ff);
  .bm-q {
    color: var(--tw-accent-ink, #1d4ed8);
  }
`;

const expandedPanelCls = css`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid #eef2f6;
`;

const tierTabsCls = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
`;

const tierTabCls = css`
  border: 1px solid var(--tw-line, #e2e8f0);
  background: #f8fafc;
  color: #475569;
  border-radius: 999px;
  padding: 3px 10px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
`;

const tierTabActiveCls = css`
  border-color: var(--tw-accent-border, #bfdbfe);
  background: var(--tw-accent-tint, #eff6ff);
  color: var(--tw-accent-ink, #1d4ed8);
`;
