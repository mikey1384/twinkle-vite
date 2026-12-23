import { useEffect, useRef, useState, type RefObject } from 'react';
import { useToast } from '~/contexts/Toast';
import { shouldRevealFocus } from '~/contexts/Chat/playerHistory';
import type { PlayerHistoryState } from '~/contexts/Chat/playerHistoryFeed';
import { GENERAL_CHAT_ID } from '~/helpers/generalChatFeed';
import type { PlayerHistoryFocus } from '../../Pins/context';

export function playerFocusKey(focus: PlayerHistoryFocus) {
  return `general:${GENERAL_CHAT_ID}:${focus.messageId}`;
}

// Scrolls to an opened older game message once its page is on screen, and
// returns the key of the line to highlight for a moment.
export default function usePlayerFocusReveal({
  focus,
  status,
  rowsRef,
  onMissing
}: {
  focus: PlayerHistoryFocus | null;
  status: PlayerHistoryState['status'];
  rowsRef: RefObject<Record<string, any>>;
  onMissing?: () => void;
}) {
  const toast = useToast();
  const revealed = useRef(0);
  const [highlightedKey, setHighlightedKey] = useState('');
  useEffect(() => {
    if (!focus || !shouldRevealFocus(focus, revealed.current, status)) return;
    revealed.current = focus.key;
    const key = playerFocusKey(focus);
    const row = rowsRef.current?.[key];
    if (!row) {
      toast({
        message: 'Couldn’t open this message. It may have been removed.'
      });
      onMissing?.();
      return;
    }
    setHighlightedKey(key);
    const frame = requestAnimationFrame(() => {
      row.scrollIntoView({ block: 'center' });
      row.focus({ preventScroll: true });
    });
    const timer = setTimeout(() => setHighlightedKey(''), 3500);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      setHighlightedKey('');
    };
    // One reveal for each request, once its page is on screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.key, status]);
  return highlightedKey;
}
