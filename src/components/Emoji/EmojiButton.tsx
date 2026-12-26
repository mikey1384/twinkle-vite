import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import { isMobile } from '~/helpers';
import { importWithRecovery } from '~/helpers/lazyImportHelpers';
import { caretOf, deleteAtCaret, insertAtCaret, loadEmojiFont } from '~/helpers/emojiField';
import EmojiDock, { rememberKeyboardHeight } from './EmojiDock';
import EmojiPopover from './EmojiPopover';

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
  // On a computer, as tall as the panel it stands in for, so it opens in place.
  const loadingHeight = deviceIsMobile ? 264 : standardOnly ? 314 : 359;
  const panel = (
    <Suspense fallback={<Loading style={{ height: loadingHeight }} />}>
      <EmojiPanel mode={standardOnly ? 'standard' : 'all'} onPick={handlePick} />
    </Suspense>
  );
  const typeInstead = open && deviceIsMobile;
  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={buttonClass}
        style={standardOnly ? { top: 0, bottom: 0, margin: 'auto 0' } : undefined}
        aria-label={typeInstead ? 'Back to typing' : 'Add an emoji'}
        title={typeInstead ? 'Back to typing' : 'Add an emoji'}
        aria-haspopup="dialog"
        aria-expanded={open}
        // Keep the caret and, on a computer, the focus in the text box.
        onMouseDown={(event) => event.preventDefault()}
        onClick={toggle}
      >
        <Icon icon={['far', typeInstead ? 'keyboard' : 'smile']} />
      </button>
      {open && (deviceIsMobile ? (
        <>
          {/* Safari scrolls by whole pixels, which can cut off the bottom border of a box at the end of a pop-up. */}
          {!standardOnly && <div aria-hidden style={{ flex: 'none', height: 1 }} />}
          <EmojiDock anchorRef={buttonRef} fieldRef={fieldRef} label="Emoji keyboard" onDelete={handleDelete} onDismiss={() => setOpen(false)}>
            {panel}
          </EmojiDock>
        </>
      ) : (
        <EmojiPopover anchorRef={buttonRef} besideRef={fieldRef} label="Emoji keyboard" width={372} onDismiss={() => setOpen(false)}>
          {panel}
        </EmojiPopover>
      ))}
    </>
  );

  function toggle() {
    const field = fieldRef.current;
    if (!field) return;
    void loadEmojiFont();
    if (deviceIsMobile) {
      // The two keyboards trade places. Focus has to happen inside the tap, or
      // an iPhone will not bring its keyboard back.
      if (open) {
        const caret = caretRef.current;
        field.focus({ preventScroll: true });
        if (caret) field.setSelectionRange(caret.start, caret.end);
      } else {
        rememberKeyboardHeight();
        // Often another box, such as the title, is the one holding the keyboard up.
        (document.activeElement as HTMLElement | null)?.blur();
      }
    } else if (!open) {
      // Enter the box now, so a one-line box grows before the picker is placed.
      field.focus({ preventScroll: true });
    }
    setOpen(!open);
  }

  async function handlePick(text: string) {
    await loadEmojiFont();
    const field = fieldRef.current;
    if (!field) return;
    const caret = document.activeElement === field ? caretOf(field) : caretRef.current;
    // Undo only works for text put in while the box has the focus.
    if (!deviceIsMobile) field.focus({ preventScroll: true });
    caretRef.current = insertAtCaret(field, text, caret);
  }

  function handleDelete() {
    const field = fieldRef.current;
    if (!field) return false;
    caretRef.current = deleteAtCaret(field, caretRef.current);
    return caretRef.current.end > 0;
  }
}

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
