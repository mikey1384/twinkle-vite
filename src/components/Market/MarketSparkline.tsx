import React from 'react';
import { css } from '@emotion/css';

export interface MarketSparklineProps {
  points?: number[] | null;
  width?: number;
  height?: number;
  tone?: 'accent' | 'up' | 'down' | 'neutral';
  ariaLabel?: string;
  className?: string;
}

function strokeForTone(
  tone: MarketSparklineProps['tone'],
  points: number[]
): string {
  if (tone === 'up') return '#15803d';
  if (tone === 'down') return '#b91c1c';
  if (tone === 'neutral') return '#64748b';
  if (tone === 'accent') return 'var(--tw-accent, #418ceb)';
  const first = points[0];
  const last = points[points.length - 1];
  if (last > first) return '#15803d';
  if (last < first) return '#b91c1c';
  return 'var(--tw-accent, #418ceb)';
}

export default function MarketSparkline({
  points,
  width = 56,
  height = 20,
  tone,
  ariaLabel = '7-day price trend',
  className
}: MarketSparklineProps) {
  const valid = (points || []).filter((n) => Number.isFinite(n) && n > 0);
  if (valid.length < 2) return null;

  const padX = 2.5;
  const padY = 2.5;
  const innerW = Math.max(4, width - padX * 2);
  const innerH = Math.max(4, height - padY * 2);
  const minVal = Math.min(...valid);
  const maxVal = Math.max(...valid);
  const span = maxVal - minVal;

  const coords = valid.map((val, idx) => {
    const x =
      padX + (valid.length === 1 ? innerW / 2 : (idx / (valid.length - 1)) * innerW);
    const ratio = span > 0 ? (val - minVal) / span : 0.5;
    const y = padY + (1 - ratio) * innerH;
    return { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) };
  });

  const linePoints = coords.map((pt) => `${pt.x},${pt.y}`).join(' ');
  const first = coords[0];
  const last = coords[coords.length - 1];
  const baselineY = Number((height - 1).toFixed(2));
  const areaPath = `M ${first.x} ${baselineY} L ${coords
    .map((pt) => `${pt.x} ${pt.y}`)
    .join(' L ')} L ${last.x} ${baselineY} Z`;

  const color = strokeForTone(tone, valid);

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={className ? `${sparklineSvgCls} ${className}` : sparklineSvgCls}
      role="img"
      aria-label={ariaLabel}
      data-testid="market-sparkline"
    >
      <path d={areaPath} fill={color} fillOpacity={0.12} />
      <polyline
        fill="none"
        stroke={color}
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        points={linePoints}
      />
      <circle cx={last.x} cy={last.y} r={2} fill={color} />
    </svg>
  );
}

const sparklineSvgCls = css`
  display: inline-block;
  vertical-align: middle;
  flex-shrink: 0;
  overflow: visible;
`;
