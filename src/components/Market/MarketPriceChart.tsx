import React, { useEffect, useMemo, useRef, useState } from 'react';
import { css, cx } from '@emotion/css';
import Icon from '~/components/Icon';
import { formatCoins } from './formatters';
import type { DailyPricePoint, MarketHistoryWindow } from './types';

export interface MarketPriceChartProps {
  series: DailyPricePoint[];
  window: MarketHistoryWindow;
  onWindowChange?: (next: MarketHistoryWindow) => void;
  loading?: boolean;
  title?: string;
  subtitle?: string;
  unitLabel?: string;
  compact?: boolean;
  embedded?: boolean;
  hideHeader?: boolean;
  className?: string;
}

const WINDOW_OPTIONS: MarketHistoryWindow[] = ['7d', '30d', '90d'];

function formatCompactAxis(value: number): string {
  const n = Math.round(Number(value) || 0);
  if (n >= 1_000_000) {
    const m = n / 1_000_000;
    return `${m >= 10 ? m.toFixed(0) : m.toFixed(1)}M`;
  }
  if (n >= 10_000) {
    return `${Math.round(n / 1000)}k`;
  }
  if (n >= 1_000) {
    const k = n / 1000;
    return `${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)}k`;
  }
  return String(n);
}

function formatDayShort(dayStartSec: number): string {
  const d = new Date(dayStartSec * 1000);
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC'
  });
}

export default function MarketPriceChart({
  series,
  window,
  onWindowChange,
  loading = false,
  title = 'Price history',
  subtitle,
  unitLabel = 'Coins',
  compact = false,
  embedded = false,
  hideHeader = false,
  className
}: MarketPriceChartProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [measuredWidth, setMeasuredWidth] = useState<number>(
    compact ? 480 : 600
  );
  const svgWrapRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const sortedSeries = useMemo(
    () =>
      (series || [])
        .filter((pt) => pt && pt.medianPrice > 0 && pt.dayStart > 0)
        .slice()
        .sort((a, b) => a.dayStart - b.dayStart),
    [series]
  );
  const hasSeries = sortedSeries.length >= 2 && !loading;

  useEffect(() => {
    const el = svgWrapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => {
      const next = Math.round(el.getBoundingClientRect().width);
      if (next >= 220) {
        setMeasuredWidth(next);
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [hasSeries]);

  const viewW = Math.max(240, measuredWidth);
  const viewH = compact ? 148 : 176;
  const padLeft = 44;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 24;
  const plotW = viewW - padLeft - padRight;
  const plotH = viewH - padTop - padBottom;

  const geometry = useMemo(() => {
    if (sortedSeries.length < 2) return null;

    const minDay = sortedSeries[0].dayStart;
    const maxDay = sortedSeries[sortedSeries.length - 1].dayStart;
    const daySpan = Math.max(86_400, maxDay - minDay);

    const allPrices = sortedSeries.flatMap((pt) => [
      pt.minPrice || pt.medianPrice,
      pt.medianPrice,
      pt.maxPrice || pt.medianPrice
    ]);
    const rawMin = Math.min(...allPrices);
    const rawMax = Math.max(...allPrices);
    const priceSpan = rawMax - rawMin;
    const minYVal =
      priceSpan > 0 ? Math.max(0, rawMin - priceSpan * 0.12) : rawMin * 0.85;
    const maxYVal =
      priceSpan > 0 ? rawMax + priceSpan * 0.12 : Math.max(rawMax * 1.15, rawMax + 10);
    const ySpan = Math.max(1, maxYVal - minYVal);

    const maxVol = Math.max(
      1,
      ...sortedSeries.map((pt) => Math.max(0, pt.volumeCoins || pt.tradeCount))
    );

    const points = sortedSeries.map((pt, idx) => {
      const xRatio =
        maxDay > minDay
          ? (pt.dayStart - minDay) / daySpan
          : idx / Math.max(1, sortedSeries.length - 1);
      const x = padLeft + xRatio * plotW;
      const yMedian =
        padTop + (1 - (pt.medianPrice - minYVal) / ySpan) * plotH;
      const yMin =
        padTop + (1 - ((pt.minPrice || pt.medianPrice) - minYVal) / ySpan) * plotH;
      const yMax =
        padTop + (1 - ((pt.maxPrice || pt.medianPrice) - minYVal) / ySpan) * plotH;
      const volRatio = Math.max(0, pt.volumeCoins || pt.tradeCount) / maxVol;
      const volH = Math.max(3, volRatio * (plotH * 0.24));

      return {
        pt,
        idx,
        x: Number(x.toFixed(2)),
        yMedian: Number(yMedian.toFixed(2)),
        yMin: Number(yMin.toFixed(2)),
        yMax: Number(yMax.toFixed(2)),
        volH: Number(volH.toFixed(2))
      };
    });

    const polyline = points.map((p) => `${p.x},${p.yMedian}`).join(' ');
    const baselineY = Number((padTop + plotH).toFixed(2));
    const areaPath = `M ${points[0].x} ${baselineY} L ${points
      .map((p) => `${p.x} ${p.yMedian}`)
      .join(' L ')} L ${points[points.length - 1].x} ${baselineY} Z`;

    const midYVal = (minYVal + maxYVal) / 2;
    const barW = Math.max(
      4,
      Math.min(14, Math.floor((plotW / Math.max(sortedSeries.length, 4)) * 0.45))
    );

    return {
      points,
      polyline,
      areaPath,
      baselineY,
      barW,
      yTicks: [
        { val: maxYVal, y: padTop },
        { val: midYVal, y: padTop + plotH / 2 },
        { val: minYVal, y: padTop + plotH }
      ],
      xTicks:
        points.length >= 3
          ? [
              points[0],
              points[Math.floor(points.length / 2)],
              points[points.length - 1]
            ]
          : [points[0], points[points.length - 1]]
    };
  }, [sortedSeries, plotW, plotH]);

  const inspected =
    geometry && activeIndex !== null && geometry.points[activeIndex]
      ? geometry.points[activeIndex]
      : null;

  function updateHoverFromClientX(clientX: number) {
    if (!geometry || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (!(rect.width > 0)) return;
    const svgX = ((clientX - rect.left) / rect.width) * viewW;
    let nearestIdx = 0;
    let bestDist = Infinity;
    for (const p of geometry.points) {
      const dist = Math.abs(p.x - svgX);
      if (dist < bestDist) {
        bestDist = dist;
        nearestIdx = p.idx;
      }
    }
    setActiveIndex(nearestIdx);
  }

  return (
    <div
      className={cx(
        chartCardCls,
        compact && compactChartCardCls,
        embedded && embeddedChartCardCls,
        className
      )}
      data-testid="market-price-chart"
    >
      {!hideHeader ? (
        <div className={chartHeaderCls}>
          <div className={chartTitleWrapCls}>
            <span className={chartTitleCls}>
              <Icon icon="chart-line" />
              <span>{title}</span>
            </span>
            {subtitle ? <span className={chartSubtitleCls}>{subtitle}</span> : null}
          </div>
          {onWindowChange ? (
            <div
              className={windowPillsCls}
              role="group"
              aria-label="Chart time range"
            >
              {WINDOW_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  aria-pressed={window === opt}
                  className={cx(
                    windowPillCls,
                    window === opt && windowPillActiveCls
                  )}
                  onClick={() => {
                    setActiveIndex(null);
                    onWindowChange(opt);
                  }}
                >
                  {opt}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {loading ? (
        <div className={chartEmptyCls} data-testid="market-price-chart-loading">
          <span>Loading completed sales...</span>
        </div>
      ) : !geometry ? (
        <div className={chartEmptyCls} data-testid="market-price-chart-empty">
          <Icon icon="chart-line" />
          <span>
            {sortedSeries.length === 1
              ? `Only 1 day of completed sales (${formatCoins(
                  sortedSeries[0].medianPrice
                )} ${unitLabel}) — more trades needed for a trend.`
              : 'Not enough completed sales in this window yet'}
          </span>
        </div>
      ) : (
        <>
          <div
            className={readoutBarCls}
            aria-live="polite"
            data-testid="market-price-chart-readout"
          >
            {inspected ? (
              <>
                <span className="ro-date">
                  {formatDayShort(inspected.pt.dayStart)}
                </span>
                <span className="ro-median">
                  Median:{' '}
                  <strong>
                    {formatCoins(inspected.pt.medianPrice)} {unitLabel}
                  </strong>
                </span>
                {inspected.pt.maxPrice > inspected.pt.minPrice ? (
                  <span className="ro-range">
                    Range: {formatCoins(inspected.pt.minPrice)}–
                    {formatCoins(inspected.pt.maxPrice)}
                  </span>
                ) : null}
                <span className="ro-count">
                  {inspected.pt.tradeCount}{' '}
                  {inspected.pt.tradeCount === 1 ? 'sale' : 'sales'}
                </span>
              </>
            ) : (
              <span className="ro-hint">
                Hover or tap a day to inspect median price, range, and sales.
              </span>
            )}
          </div>

          <div ref={svgWrapRef} className={svgWrapCls}>
            <svg
              ref={svgRef}
              viewBox={`0 0 ${viewW} ${viewH}`}
              width={viewW}
              height={viewH}
              className={chartSvgCls}
              role="img"
              aria-label={`${title} (${window})`}
              onMouseMove={(e) => updateHoverFromClientX(e.clientX)}
              onMouseLeave={() => setActiveIndex(null)}
              onTouchStart={(e) => {
                if (e.touches[0]) updateHoverFromClientX(e.touches[0].clientX);
              }}
              onTouchMove={(e) => {
                if (e.touches[0]) updateHoverFromClientX(e.touches[0].clientX);
              }}
            >
              {/* Horizontal gridlines + Y labels */}
              {geometry.yTicks.map((tick, idx) => (
                <g key={idx}>
                  <line
                    x1={padLeft}
                    x2={viewW - padRight}
                    y1={tick.y}
                    y2={tick.y}
                    stroke="#e2e8f0"
                    strokeWidth={1}
                    strokeDasharray={idx === 2 ? undefined : '3 3'}
                  />
                  <text
                    x={padLeft - 6}
                    y={tick.y + 3.5}
                    textAnchor="end"
                    fontSize={10.5}
                    fill="#64748b"
                    fontWeight={600}
                  >
                    {formatCompactAxis(tick.val)}
                  </text>
                </g>
              ))}

              {/* Subtle volume bars along bottom */}
              {geometry.points.map((p) => (
                <rect
                  key={`vol-${p.pt.dayStart}`}
                  x={p.x - geometry.barW / 2}
                  y={geometry.baselineY - p.volH}
                  width={geometry.barW}
                  height={p.volH}
                  rx={2}
                  fill="var(--tw-accent, #418ceb)"
                  fillOpacity={activeIndex === p.idx ? 0.28 : 0.12}
                />
              ))}

              {/* Area fill */}
              <path
                d={geometry.areaPath}
                fill="var(--tw-accent, #418ceb)"
                fillOpacity={0.1}
              />

              {/* Subtle min-max range whiskers */}
              {geometry.points.map((p) =>
                p.pt.maxPrice > p.pt.minPrice ? (
                  <line
                    key={`rng-${p.pt.dayStart}`}
                    x1={p.x}
                    x2={p.x}
                    y1={p.yMax}
                    y2={p.yMin}
                    stroke="var(--tw-accent, #418ceb)"
                    strokeOpacity={0.32}
                    strokeWidth={1.5}
                    strokeLinecap="round"
                  />
                ) : null
              )}

              {/* Crisp median price line */}
              <polyline
                fill="none"
                stroke="var(--tw-accent, #418ceb)"
                strokeWidth={2.25}
                strokeLinecap="round"
                strokeLinejoin="round"
                points={geometry.polyline}
              />

              {/* Data points */}
              {geometry.points.map((p) => (
                <circle
                  key={`pt-${p.pt.dayStart}`}
                  cx={p.x}
                  cy={p.yMedian}
                  r={activeIndex === p.idx ? 4.5 : 2.4}
                  fill={
                    activeIndex === p.idx
                      ? '#ffffff'
                      : 'var(--tw-accent, #418ceb)'
                  }
                  stroke="var(--tw-accent, #418ceb)"
                  strokeWidth={activeIndex === p.idx ? 2.5 : 0}
                />
              ))}

              {/* Active hover crosshair */}
              {inspected ? (
                <line
                  x1={inspected.x}
                  x2={inspected.x}
                  y1={padTop}
                  y2={geometry.baselineY}
                  stroke="var(--tw-accent, #418ceb)"
                  strokeOpacity={0.55}
                  strokeWidth={1.2}
                  strokeDasharray="3 3"
                />
              ) : null}

              {/* X-axis date labels */}
              {geometry.xTicks.map((tick, idx) => (
                <text
                  key={`x-${tick.pt.dayStart}-${idx}`}
                  x={tick.x}
                  y={viewH - 6}
                  textAnchor={
                    idx === 0
                      ? 'start'
                      : idx === geometry.xTicks.length - 1
                        ? 'end'
                        : 'middle'
                  }
                  fontSize={10.5}
                  fill="#64748b"
                  fontWeight={600}
                >
                  {formatDayShort(tick.pt.dayStart)}
                </text>
              ))}
            </svg>
          </div>
        </>
      )}
    </div>
  );
}

const chartCardCls = css`
  width: 100%;
  min-width: 0;
  border-radius: 10px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, #ffffff);
  padding: 12px 14px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const compactChartCardCls = css`
  padding: 10px 12px;
  gap: 6px;
`;

const embeddedChartCardCls = css`
  border: none;
  border-radius: 0;
  background: transparent;
  padding: 0;
`;

const chartHeaderCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
`;

const chartTitleWrapCls = css`
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
  min-width: 0;
`;

const chartTitleCls = css`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 800;
  color: #0f172a;
  svg {
    color: var(--tw-accent-ink, #2563eb);
    font-size: 12px;
  }
`;

const chartSubtitleCls = css`
  font-size: 12px;
  font-weight: 600;
  color: #64748b;
`;

const windowPillsCls = css`
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px;
  border-radius: 8px;
  background: #f1f5f9;
  border: 1px solid var(--tw-line, #e2e8f0);
`;

const windowPillCls = css`
  border: 0;
  background: transparent;
  color: #475569;
  font-size: 11.5px;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 6px;
  cursor: pointer;
  line-height: 1.2;
  transition: background-color 0.12s ease, color 0.12s ease;
  &:hover {
    color: #0f172a;
  }
`;

const windowPillActiveCls = css`
  background: var(--tw-surface, #ffffff);
  color: var(--tw-accent-ink, #1d4ed8);
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
`;

const readoutBarCls = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 12px;
  min-height: 22px;
  padding: 4px 8px;
  border-radius: 7px;
  background: #f8fafc;
  border: 1px solid #eef2f6;
  font-size: 12px;
  color: #334155;
  font-variant-numeric: tabular-nums;
  .ro-date {
    font-weight: 800;
    color: #0f172a;
  }
  .ro-median strong {
    color: var(--tw-accent-ink, #1d4ed8);
    font-weight: 800;
  }
  .ro-range,
  .ro-count {
    color: #475569;
    font-weight: 600;
  }
  .ro-hint {
    color: #64748b;
    font-weight: 500;
  }
`;

const svgWrapCls = css`
  width: 100%;
  min-width: 0;
  overflow: hidden;
`;

const chartSvgCls = css`
  display: block;
  width: 100%;
  height: auto;
  touch-action: pan-y;
  user-select: none;
`;

const chartEmptyCls = css`
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 6px;
  padding: 4px 2px;
  color: #64748b;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.4;
  text-align: left;
  svg {
    font-size: 11px;
    opacity: 0.7;
    flex-shrink: 0;
  }
`;
