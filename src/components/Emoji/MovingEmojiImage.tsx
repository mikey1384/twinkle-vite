import React, { useEffect, useRef, useState } from 'react';
import { css, cx } from '@emotion/css';
import { emojiName } from '~/helpers/twinkleEmoji';
import { motionPictures, motionStyle, type MovingEmoji } from './motions';

// A moving emoji. It starts when it comes into view, plays three times and
// rests. In a post a tap plays it again; in the keyboard, pointing at it does.
export default function MovingEmojiImage({ emoji, size, interactive, onError }: {
  emoji: MovingEmoji;
  size: number | string;
  interactive?: boolean;
  onError: () => void;
}) {
  const [plays, setPlays] = useState(0);
  const boxRef = useRef<HTMLSpanElement>(null);
  const pictures = motionPictures(emoji);
  const style = motionStyle(emoji);
  const name = emojiName(emoji);

  useEffect(() => {
    const box = boxRef.current;
    if (!box || typeof IntersectionObserver === 'undefined') return setPlays(1);
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      setPlays((count) => count || 1);
    }, { threshold: 0.5 });
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const image = (
    <span
      ref={boxRef}
      className={boxClass}
      style={{ width: size, height: size }}
      data-moving={plays}
      role={interactive ? undefined : 'img'}
      aria-label={interactive ? undefined : name}
      onPointerEnter={interactive ? undefined : () => setPlays((count) => count + 1)}
    >
      {/* A new key starts the whole motion over, every picture in step. */}
      <span key={plays} className={cx(bodyClass, plays > 0 && style.body)}>
        {pictures.map((src, index) => (
          <img key={index} src={src} alt="" draggable={false} onError={onError}
            className={plays > 0 ? style.pictures[index] : undefined}
            style={{ opacity: index === style.rest ? 1 : 0, imageRendering: emoji.kind === 'moveMonster' ? 'pixelated' : undefined }} />
        ))}
      </span>
    </span>
  );
  if (!interactive) return image;
  return (
    <button type="button" className={buttonClass} title={name} aria-label={`${name}. Play again`}
      onClick={(event) => { event.stopPropagation(); event.preventDefault(); setPlays((count) => count + 1); }}>
      {image}
    </button>
  );
}

const boxClass = css`
  display: inline-block;
  vertical-align: -0.38em;
  margin: 0.15em 0.08em;
`;
const bodyClass = css`
  display: block;
  position: relative;
  width: 100%;
  height: 100%;
  transform-origin: 50% 100%;
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }
`;
const buttonClass = css`
  display: inline;
  margin: 0;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  line-height: inherit;
  cursor: pointer;
  &:focus-visible { outline: 2px solid var(--ui-border-strong); border-radius: 8px; }
`;
