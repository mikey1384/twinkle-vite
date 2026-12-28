import React, { useEffect, useRef } from 'react';
import { AVATAR_ART } from './art';
import type { AvatarDesign } from './catalog';
import { AVATAR_SIZE, composeAvatar } from './compose';

// Draws a design straight from the layers, with the same code the server uses
// for the saved picture. Only the editor loads this (and the art with it).
export default function AvatarCanvas({
  design,
  label,
  className
}: {
  design: AvatarDesign;
  label?: string;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    canvasRef.current
      ?.getContext('2d')
      ?.putImageData(
        new ImageData(
          composeAvatar(design, AVATAR_ART),
          AVATAR_SIZE,
          AVATAR_SIZE
        ),
        0,
        0
      );
  }, [design]);
  return (
    <canvas
      ref={canvasRef}
      width={AVATAR_SIZE}
      height={AVATAR_SIZE}
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}
