import React from 'react';
import { PALETTE, STAR } from './sprites';

export default function PixelStar({ size = '4rem', color }: { size?: string; color?: string }) {
  return (
    <svg
      viewBox="0 0 8 8"
      shapeRendering="crispEdges"
      role="img"
      aria-label="star"
      style={{ width: size, height: size, display: 'block' }}
    >
      {STAR.flatMap((line, y) =>
        [...line].map((key, x) =>
          PALETTE[key] ? (
            <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={color || PALETTE[key]} />
          ) : null
        )
      )}
    </svg>
  );
}
