import React, { useEffect, useRef, useState } from 'react';
import { css, cx } from '@emotion/css';
import { emojiName } from '~/helpers/twinkleEmoji';
import { motionBodyClass, motionPictures, motionStyle, type MovingEmoji } from './motions';

// Share one observer across a long feed. Restart only after a full exit.
const listeners = new WeakMap<Element, (visible: boolean) => void>();
let observer: IntersectionObserver | undefined;

// A moving emoji. It starts when it comes into view, plays three times and
// rests. In a post a tap plays it again; in the keyboard, pointing at it does.
export default function MovingEmojiImage({ emoji, size, interactive, named, replayOnHover, prominent, onError }: {
  emoji: MovingEmoji;
  size: number | string;
  interactive?: boolean;
  named?: boolean;
  replayOnHover?: boolean;
  prominent?: boolean;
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
    observer ??= new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting || entry.intersectionRatio >= 0.5) {
          listeners.get(entry.target)?.(entry.isIntersecting);
        }
      }
    }, { threshold: [0, 0.5] });
    listeners.set(box, (visible) => setPlays((count) => visible ? count || 1 : 0));
    observer.observe(box);
    return () => {
      observer?.unobserve(box);
      listeners.delete(box);
    };
  }, [interactive]); // The button wrapper replaces the observed span.

  const image = (
    <span
      ref={boxRef}
      className={boxClass}
      style={{ width: size, height: size, marginBlock: prominent ? '0.15em' : 0 }}
      data-emoji=""
      data-moving={plays}
      role={named && !interactive ? 'img' : undefined}
      aria-label={named && !interactive ? name : undefined}
      onPointerEnter={replayOnHover ? () => setPlays((count) => count + 1) : undefined}
    >
      {/* A new key starts the whole motion over, every picture in step. */}
      <span key={plays} className={cx(motionBodyClass, plays > 0 && style.body)}>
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
  margin-inline: 0.08em;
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
