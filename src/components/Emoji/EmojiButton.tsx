import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import { isMobile } from '~/helpers';
import { importWithRecovery } from '~/helpers/lazyImportHelpers';
import { insertAtCaret, TWINKLE_EMOJI_PATTERN } from '~/helpers/twinkleEmoji';
import EmojiPopover from './EmojiPopover';
import TwinkleEmojiImage from './TwinkleEmojiImage';

const EmojiPanel = lazy(() => importWithRecovery(() => import('./EmojiPanel')));
const deviceIsMobile = isMobile(navigator);

// The smiley inside a text box. It sits in the box's own corner, so no form
// gains a row or a button of its own.
export default function EmojiButton({
  fieldRef,
  disabled,
  standardOnly
}: {
  fieldRef: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
  disabled?: boolean;
  standardOnly?: boolean;
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const caretRef = useRef<{ start: number; end: number } | null>(null);
  const [open, setOpen] = useState(false);
  const used = open && !standardOnly
    ? [...new Set(fieldRef.current?.value.match(TWINKLE_EMOJI_PATTERN) || [])].slice(-8)
    : [];
  const [, redraw] = useState(0);

  // Where the caret was when they left the box. Null until they have been in it,
  // and then the emoji goes at the end.
  useEffect(() => {
    const field = fieldRef.current;
    if (!field) return;
    const remember = () => { caretRef.current = caretOf(field); };
    field.addEventListener('blur', remember);
    return () => field.removeEventListener('blur', remember);
  });

  useEffect(() => { if (disabled) setOpen(false); }, [disabled]);

  if (disabled) return null;
  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={buttonClass}
        style={standardOnly ? { top: 0, bottom: 0, margin: 'auto 0' } : undefined}
        aria-label="Add an emoji"
        title="Add an emoji"
        aria-haspopup="dialog"
        aria-expanded={open}
        // Keep the caret and, on a computer, the focus in the text box.
        onMouseDown={(event) => event.preventDefault()}
        onClick={toggle}
      >
        <Icon icon={['far', 'smile']} />
      </button>
      {open && (
        <EmojiPopover anchorRef={buttonRef} label="Emoji keyboard" width={372} onDismiss={() => setOpen(false)}>
          <Suspense fallback={<Loading style={{ height: 264 }} />}>
            <EmojiPanel mode={standardOnly ? 'standard' : 'all'} onPick={handlePick} />
          </Suspense>
          {used.length > 0 && (
            <div className={draftClass}>
              In your message {used.map((token) => <TwinkleEmojiImage key={token} token={token} size={26} named />)}
            </div>
          )}
        </EmojiPopover>
      )}
    </>
  );

  function toggle() {
    const field = fieldRef.current;
    if (!field) return;
    // On a phone the keyboard would cover the picker. On a computer, enter the
    // box now, so a one-line box grows before the picker is placed beside it.
    if (!open && deviceIsMobile) field.blur();
    if (!open && !deviceIsMobile) field.focus({ preventScroll: true });
    setOpen(!open);
  }

  function handlePick(text: string) {
    const field = fieldRef.current;
    if (!field) return;
    const caret = document.activeElement === field ? caretOf(field) : caretRef.current;
    caretRef.current = insertAtCaret(field, text, caret);
    if (!deviceIsMobile) field.focus({ preventScroll: true });
    redraw((count) => count + 1);
  }
}

const caretOf = (field: HTMLInputElement | HTMLTextAreaElement) => ({
  start: field.selectionStart ?? field.value.length,
  end: field.selectionEnd ?? field.value.length
});

const buttonClass = css`
  position: absolute;
  right: 2px;
  bottom: 1px;
  z-index: 1;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: none;
  color: #7a889c;
  font-size: 20px;
  cursor: pointer;
  touch-action: manipulation;
  &:hover, &[aria-expanded='true'] { color: #334155; }
  &:focus-visible { outline: 2px solid #334155; outline-offset: -4px; }
`;
const draftClass = css`
  flex: none;
  padding: 6px 12px;
  border-top: 1px solid #e2e8f0;
  font-size: calc(12 * var(--px));
  color: #526176;
`;
