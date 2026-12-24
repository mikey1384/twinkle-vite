import React from 'react';
import { ARROW, PALETTE, SIGNS } from './sprites';

export default function PixelIcon({ name, size = '4rem' }: { name: string; size?: string }) {
  return (
    <svg
      viewBox="0 0 8 8"
      shapeRendering="crispEdges"
      role="img"
      aria-label={name}
      aria-hidden={name === 'arrow' || undefined}
      style={{ width: size, height: size, display: 'block' }}
    >
      {(name === 'arrow' ? ARROW : SIGNS[name] || []).flatMap((line, y) =>
        [...line].map((key, x) =>
          PALETTE[key] ? (
            <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={PALETTE[key]} />
          ) : null
        )
      )}
    </svg>
  );
}
