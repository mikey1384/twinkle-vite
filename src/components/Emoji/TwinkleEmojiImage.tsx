import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { css } from '@emotion/css';
import { emojiName, isMovingEmoji, parseEmojiToken } from '~/helpers/twinkleEmoji';
import { describeEmoji, emojiSource } from './details';
import EmojiPopover from './EmojiPopover';
import MovingEmojiImage from './MovingEmojiImage';

// One earned or crafted emoji. In a post it can be tapped to see what it is
// and how to get it; in a control (picker, reaction) the control speaks for it.
export default function TwinkleEmojiImage({
  token,
  size = '1.6em',
  interactive,
  lazy,
  still,
  replayOnHover,
  prominent,
  named
}: {
  token: string;
  size?: number | string;
  interactive?: boolean;
  lazy?: boolean;
  still?: boolean;
  replayOnHover?: boolean;
  prominent?: boolean;
  named?: boolean; // Says its name where no control around it does.
}) {
  const emoji = useMemo(() => parseEmojiToken(token), [token]);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLButtonElement>(null);
  useEffect(() => setFailed(false), [token]);
  if (!emoji) return <>{token}</>;
  if (failed) return <span>({emojiName(emoji)})</span>;
  if (!still && isMovingEmoji(emoji)) return <MovingEmojiImage key={token} emoji={emoji} size={size} interactive={interactive} named={named} replayOnHover={replayOnHover} prominent={prominent} onError={() => setFailed(true)} />;
  const details = interactive ? describeEmoji(emoji) : null;
  const image = (
    <img
      src={emojiSource(emoji, still)}
      alt={details ? details.name : named ? emojiName(emoji) : ''}
      data-emoji=""
      draggable={false}
      loading={lazy ? 'lazy' : undefined}
      className={imageClass}
      style={{
        display: 'inline-block',
        marginBlock: prominent ? '0.15em' : undefined,
        width: size,
        height: size,
        borderRadius: emoji.kind === 'boss' ? '22%' : undefined,
        imageRendering: emoji.kind === 'monster' || emoji.kind === 'moveMonster' || emoji.kind === 'craft' ? 'pixelated' : undefined
      }}
      onError={() => setFailed(true)}
    />
  );
  if (!details) return image;
  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        className={buttonClass}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={(event) => {
          event.stopPropagation();
          event.preventDefault();
          setOpen((shown) => !shown);
        }}
      >
        {image}
      </button>
      {open && (
        <EmojiPopover anchorRef={anchorRef} label={details.name} width={280} onDismiss={() => setOpen(false)}>
          <div className={detailsClass}>
            <img src={emojiSource(emoji)} alt="" style={{ imageRendering: 'auto', borderRadius: emoji.kind === 'boss' ? 12 : 0 }} />
            <div>
              <b>{details.name}</b>
              <p>{details.how}</p>
              {details.to && <Link to={details.to} onClick={() => setOpen(false)}>{details.link}</Link>}
            </div>
          </div>
        </EmojiPopover>
      )}
    </>
  );
}

const imageClass = css`
  object-fit: contain;
  vertical-align: -0.38em;
  margin: 0 0.08em;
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
  &:focus-visible {
    outline: 2px solid var(--ui-border-strong);
    border-radius: 4px;
  }
`;
const detailsClass = css`
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 12px;
  font-size: calc(14 * var(--px));
  line-height: 1.45;
  color: #334155;
  img { width: 60px; height: 60px; object-fit: contain; flex: none; }
  b { display: block; color: #0f172a; }
  p { margin: 2px 0 0; }
  a { display: inline-block; margin-top: 4px; font-weight: 600; }
`;
