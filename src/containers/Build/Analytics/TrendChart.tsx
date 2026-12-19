import React, { useEffect, useMemo, useRef, useState } from 'react';
import { css } from '@emotion/css';
import type { AppAnalyticsDailyPoint } from './types';
import { formatCount, formatDayShort, formatExactCount } from './formatters';

type ChartMetric = 'visitors' | 'pageviews';

const CHART_HEIGHT = 240;
const PAD_TOP = 16;
const PAD_RIGHT = 16;
const PAD_BOTTOM = 30;
const PAD_LEFT = 46;

function niceMaxTick(maxValue: number): number {
  if (maxValue <= 4) return 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(maxValue)));
  const normalized = maxValue / magnitude;
  if (normalized <= 1.2) return Math.ceil(1.2 * magnitude);
  if (normalized <= 2) return 2 * magnitude;
  if (normalized <= 4) return 4 * magnitude;
  if (normalized <= 5) return 5 * magnitude;
  if (normalized <= 8) return 8 * magnitude;
  return 10 * magnitude;
}

export default function TrendChart({
  series,
  dateRangeLabel
}: {
  series: AppAnalyticsDailyPoint[];
  dateRangeLabel: string;
}) {
  const [metric, setMetric] = useState<ChartMetric>('visitors');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number>(680);

  const hasAnyTraffic = useMemo(
    () => series.some((pt) => pt.visitors > 0 || pt.pageviews > 0),
    [series]
  );

  // Maintain 1:1 SVG coordinate scaling so strokes & labels never stretch.
  // Depend on hasAnyTraffic so empty -> non-empty transitions attach cleanly.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const updateWidth = () => {
      const next = Math.max(260, Math.floor(el.clientWidth || 680));
      setWidth((prev) => (prev === next ? prev : next));
    };
    updateWidth();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, [hasAnyTraffic]);

  const plotW = Math.max(120, width - PAD_LEFT - PAD_RIGHT);
  const plotH = CHART_HEIGHT - PAD_TOP - PAD_BOTTOM;

  const { maxVal, yTicks, points, linePath, areaPath, xTickIndices } = useMemo(() => {
    const values = series.map((pt) =>
      metric === 'visitors' ? pt.visitors : pt.pageviews
    );
    const rawMax = Math.max(0, ...values);
    const top = niceMaxTick(rawMax);
    const ticks = [0, Math.round(top * 0.25), Math.round(top * 0.5), Math.round(top * 0.75), top];
    const count = series.length;
    const pts = series.map((pt, idx) => {
      const x =
        count <= 1
          ? PAD_LEFT + plotW / 2
          : PAD_LEFT + (idx / (count - 1)) * plotW;
      const val = metric === 'visitors' ? pt.visitors : pt.pageviews;
      const y = PAD_TOP + plotH - (val / top) * plotH;
      return { x, y, val, pt };
    });

    const dLine = pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const baselineY = PAD_TOP + plotH;
    const dArea =
      pts.length > 0
        ? `${dLine} L ${pts[pts.length - 1].x.toFixed(1)} ${baselineY} L ${pts[0].x.toFixed(1)} ${baselineY} Z`
        : '';

    const desiredLabels = width < 480 ? 4 : width < 760 ? 6 : 8;
    const step = Math.max(1, Math.ceil((count - 1) / Math.max(1, desiredLabels - 1)));
    const tickSet = new Set<number>();
    if (count > 0) {
      for (let i = 0; i < count; i += step) tickSet.add(i);
      tickSet.add(count - 1);
      // Avoid crowding the last two labels
      const arr = Array.from(tickSet).sort((a, b) => a - b);
      if (arr.length >= 2 && count - 1 - arr[arr.length - 2] < Math.max(1, Math.floor(step * 0.45))) {
        arr.splice(arr.length - 2, 1);
      }
      return {
        maxVal: top,
        yTicks: Array.from(new Set(ticks)),
        points: pts,
        linePath: dLine,
        areaPath: dArea,
        xTickIndices: arr
      };
    }

    return {
      maxVal: top,
      yTicks: Array.from(new Set(ticks)),
      points: pts,
      linePath: dLine,
      areaPath: dArea,
      xTickIndices: [] as number[]
    };
  }, [series, metric, plotW, plotH, width]);

  function selectIndexFromClientX(clientX: number) {
    if (!wrapRef.current || points.length === 0) return;
    const rect = wrapRef.current.getBoundingClientRect();
    const relX = clientX - rect.left;
    const clamped = Math.max(PAD_LEFT, Math.min(PAD_LEFT + plotW, relX));
    const ratio = (clamped - PAD_LEFT) / Math.max(1, plotW);
    const idx = Math.round(ratio * (points.length - 1));
    setHoveredIdx(Math.max(0, Math.min(points.length - 1, idx)));
  }

  const activePoint = hoveredIdx !== null ? points[hoveredIdx] || null : null;
  const accentColor = metric === 'visitors' ? 'var(--tw-accent, #2563eb)' : '#0f766e';
  const fillRgba =
    metric === 'visitors' ? 'rgba(37, 99, 235, 0.10)' : 'rgba(15, 118, 110, 0.10)';

  return (
    <section className={cardClass} aria-labelledby="analytics-trend-title">
      <div className={cardHeaderClass}>
        <div>
          <h2 id="analytics-trend-title" className={cardTitleClass}>
            Visitors &amp; Pageviews
          </h2>
          {dateRangeLabel ? (
            <p className={cardSubClass}>{dateRangeLabel} · UTC daily totals</p>
          ) : null}
        </div>
        <div className={toggleGroupClass} role="group" aria-label="Chart metric">
          <button
            type="button"
            className={toggleBtnClass}
            aria-pressed={metric === 'visitors'}
            onClick={() => setMetric('visitors')}
          >
            Visitors
          </button>
          <button
            type="button"
            className={toggleBtnClass}
            aria-pressed={metric === 'pageviews'}
            onClick={() => setMetric('pageviews')}
          >
            Pageviews
          </button>
        </div>
      </div>

      {!hasAnyTraffic ? (
        <div className={emptyChartClass}>
          <p className={emptyChartTitleClass}>Quiet window so far</p>
          <p className={emptyChartBodyClass}>
            Daily visitors and pageviews will plot here as soon as people open your app.
          </p>
        </div>
      ) : (
        <div
          ref={wrapRef}
          className={chartWrapClass}
          onMouseMove={(e) => selectIndexFromClientX(e.clientX)}
          onMouseLeave={() => setHoveredIdx(null)}
          onTouchStart={(e) => {
            if (e.touches[0]) selectIndexFromClientX(e.touches[0].clientX);
          }}
          onTouchMove={(e) => {
            if (e.touches[0]) selectIndexFromClientX(e.touches[0].clientX);
          }}
          onTouchEnd={() => setHoveredIdx(null)}
        >
          <svg
            width={width}
            height={CHART_HEIGHT}
            viewBox={`0 0 ${width} ${CHART_HEIGHT}`}
            role="img"
            aria-label={`Daily ${metric} chart across ${series.length} days`}
            className={svgClass}
          >
            {yTicks.map((tick) => {
              const y = PAD_TOP + plotH - (tick / Math.max(1, maxVal)) * plotH;
              return (
                <g key={tick}>
                  <line
                    x1={PAD_LEFT}
                    x2={PAD_LEFT + plotW}
                    y1={y}
                    y2={y}
                    stroke="var(--tw-line, #e2e8f0)"
                    strokeWidth={1}
                    strokeDasharray={tick === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={PAD_LEFT - 8}
                    y={y + 4}
                    textAnchor="end"
                    fill="var(--tw-muted, #64748b)"
                    fontSize="11"
                  >
                    {formatCount(tick)}
                  </text>
                </g>
              );
            })}

            {areaPath ? <path d={areaPath} fill={fillRgba} /> : null}
            {linePath ? (
              <path
                d={linePath}
                fill="none"
                stroke={accentColor}
                strokeWidth={2.25}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ) : null}

            {points.length <= 14 &&
              points.map((p) => (
                <circle
                  key={p.pt.dayKey}
                  cx={p.x}
                  cy={p.y}
                  r={3}
                  fill="var(--tw-surface, #ffffff)"
                  stroke={accentColor}
                  strokeWidth={2}
                />
              ))}

            {activePoint ? (
              <g>
                <line
                  x1={activePoint.x}
                  x2={activePoint.x}
                  y1={PAD_TOP}
                  y2={PAD_TOP + plotH}
                  stroke="var(--tw-line-strong, #cbd5e1)"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />
                <circle
                  cx={activePoint.x}
                  cy={activePoint.y}
                  r={5}
                  fill={accentColor}
                  stroke="var(--tw-surface, #ffffff)"
                  strokeWidth={2.5}
                />
              </g>
            ) : null}

            {xTickIndices.map((idx) => {
              const p = points[idx];
              if (!p) return null;
              const anchor =
                idx === 0 ? 'start' : idx === points.length - 1 ? 'end' : 'middle';
              return (
                <text
                  key={p.pt.dayKey}
                  x={p.x}
                  y={CHART_HEIGHT - 8}
                  textAnchor={anchor}
                  fill="var(--tw-muted, #64748b)"
                  fontSize="11"
                >
                  {formatDayShort(p.pt.dayKey)}
                </text>
              );
            })}
          </svg>

          {activePoint ? (
            <div
              className={tooltipClass}
              role="status"
              style={{
                left:
                  activePoint.x > width * 0.65
                    ? `${Math.max(12, activePoint.x - 196)}px`
                    : `${Math.min(width - 200, activePoint.x + 14)}px`
              }}
            >
              <div className={tooltipDateClass}>
                {formatDayShort(activePoint.pt.dayKey)}
              </div>
              <div className={tooltipRowClass}>
                <span>Visitors</span>
                <strong>{formatExactCount(activePoint.pt.visitors)}</strong>
              </div>
              <div className={tooltipRowClass}>
                <span>Pageviews</span>
                <strong>{formatExactCount(activePoint.pt.pageviews)}</strong>
              </div>
              <div className={tooltipDividerClass} />
              <div className={tooltipSubRowClass}>
                <span>Outside site</span>
                <span>{formatExactCount(activePoint.pt.outsideVisitors)}</span>
              </div>
              <div className={tooltipSubRowClass}>
                <span>Inside Twinkle</span>
                <span>{formatExactCount(activePoint.pt.insideTwinkleVisitors)}</span>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}

const cardClass = css`
  background: var(--tw-surface, #ffffff);
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: 12px;
  padding: 2rem;
  @media (max-width: 640px) {
    padding: 1.4rem;
  }
`;

const cardHeaderClass = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.4rem;
`;

const cardTitleClass = css`
  margin: 0;
  font-size: 1.6rem;
  font-weight: 700;
  color: var(--tw-ink, #0f172a);
`;

const cardSubClass = css`
  margin: 0.25rem 0 0;
  font-size: 1.25rem;
  color: var(--tw-muted, #64748b);
`;

const toggleGroupClass = css`
  display: inline-flex;
  padding: 3px;
  border-radius: 999px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-canvas, #f8fafc);
`;

const toggleBtnClass = css`
  border: 0;
  background: transparent;
  padding: 0.5rem 1.15rem;
  border-radius: 999px;
  font: inherit;
  font-size: 1.25rem;
  font-weight: 600;
  color: var(--tw-muted, #64748b);
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease;
  &[aria-pressed='true'] {
    background: var(--tw-surface, #ffffff);
    color: var(--tw-ink, #0f172a);
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
  }
`;

const chartWrapClass = css`
  position: relative;
  width: 100%;
  user-select: none;
  touch-action: pan-y;
`;

const svgClass = css`
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
`;

const tooltipClass = css`
  position: absolute;
  top: 10px;
  width: 184px;
  pointer-events: none;
  background: var(--tw-surface, #ffffff);
  border: 1px solid var(--tw-line-strong, #cbd5e1);
  border-radius: 10px;
  padding: 0.9rem 1.05rem;
  box-shadow: 0 6px 20px rgba(15, 23, 42, 0.1);
  z-index: 4;
`;

const tooltipDateClass = css`
  font-size: 1.2rem;
  font-weight: 700;
  color: var(--tw-ink, #0f172a);
  margin-bottom: 0.45rem;
`;

const tooltipRowClass = css`
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 1.2rem;
  color: var(--tw-muted, #64748b);
  line-height: 1.55;
  strong {
    color: var(--tw-ink, #0f172a);
    font-weight: 700;
  }
`;

const tooltipDividerClass = css`
  height: 1px;
  background: var(--tw-line, #e2e8f0);
  margin: 0.45rem 0;
`;

const tooltipSubRowClass = css`
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 1.12rem;
  color: var(--tw-muted, #64748b);
  line-height: 1.5;
`;

const emptyChartClass = css`
  border: 1px dashed var(--tw-line-strong, #cbd5e1);
  border-radius: 10px;
  padding: 3.4rem 1.6rem;
  text-align: center;
  background: var(--tw-canvas, #f8fafc);
`;

const emptyChartTitleClass = css`
  margin: 0;
  font-size: 1.45rem;
  font-weight: 700;
  color: var(--tw-ink, #0f172a);
`;

const emptyChartBodyClass = css`
  margin: 0.45rem 0 0;
  font-size: 1.3rem;
  color: var(--tw-muted, #64748b);
`;
