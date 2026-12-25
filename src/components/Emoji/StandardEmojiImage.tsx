import React, { useState } from 'react';
import { css } from '@emotion/css';
import { markEmoji, standardEmojiSource } from '~/helpers/standardEmojiArt';

// A standard emoji in Twinkle's own art, or the device's emoji without it.
export default function StandardEmojiImage({ emoji, size = '1.35em', lazy }: {
  emoji: string;
  size?: number | string;
  lazy?: boolean;
}) {
  const source = standardEmojiSource(emoji);
  const [failed, setFailed] = useState('');
  if (!source || failed === source) return <span style={{ fontSize: typeof size === 'number' ? size * 0.8 : undefined }}>{emoji}</span>;
  return (
    <img
      src={source}
      alt={markEmoji(emoji)} // So a copied emoji pastes as ours.
      data-emoji=""
      draggable={false}
      loading={lazy ? 'lazy' : undefined}
      className={imageClass}
      // Posts make plain images block-level; emoji stay in the line.
      style={{ display: 'inline-block', width: size, height: size }}
      onError={() => setFailed(source)}
    />
  );
}

const imageClass = css`
  object-fit: contain;
  vertical-align: -0.3em;
  margin: 0 0.06em;
`;
