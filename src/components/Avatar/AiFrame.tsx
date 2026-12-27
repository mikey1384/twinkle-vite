import React from 'react';
import { css, cx } from '@emotion/css';
import { CIEL_TWINKLE_ID, ZERO_TWINKLE_ID } from '~/constants/defaultValues';
import AvatarFrame from './AvatarFrame';
import { useLook, useLumineFrame } from './looks';

// The AI members' frame, for a round picture of them that isn't a ProfilePic.
// It wraps the picture and takes its size, and follows the same size rules.
// Around a picture sized in percent, className gives the size instead.
export default function AiFrame({
  ai,
  className,
  children
}: {
  ai: 'Zero' | 'Ciel' | 'Lumine';
  className?: string;
  children: React.ReactNode;
}) {
  const look = useLook(ai === 'Ciel' ? CIEL_TWINKLE_ID : ZERO_TWINKLE_ID);
  const lumineFrame = useLumineFrame();
  const frame = ai === 'Lumine' ? lumineFrame : look?.frame;
  return (
    <span
      className={cx(holderClass, className)}
      data-framed={frame ? '' : undefined}
    >
      {children}
      {frame && (
        <span className={frameClass}>
          <AvatarFrame frame={frame} art="painted" />
        </span>
      )}
    </span>
  );
}

// For an AI picture with its own border: none, at the same size, in a frame.
export const noBorderInAiFrame = `
  [data-framed] > & {
    border-width: 0;
  }
`;

const holderClass = css`
  position: relative;
  display: flex;
  flex-shrink: 0;
`;

const frameClass = css`
  position: absolute;
  inset: 0;
  pointer-events: none;
  /* AvatarFrame picks its drawing or its thin ring from this width. */
  container-type: inline-size;
`;
