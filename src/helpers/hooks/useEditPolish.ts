import { useLayoutEffect, useRef } from 'react';
import useWritingProvenance from './useWritingProvenance';

// Each editable field owns its preview and undo point. An edit contributes
// only its polish signal, never a replacement for the author's typing history.
export default function useEditPolish(
  text: string,
  replaceText: (value: string) => void,
  initialOriginal?: string
) {
  const writing = useWritingProvenance({
    text,
    replaceText,
    initial: initialOriginal ? {
      originalContent: initialOriginal, polishedField: 'body',
      polishedText: text,
      activeMs: 0, pastedChars: 0
    } : undefined
  });
  const previous = useRef(text);
  const { restore, dismiss } = writing;
  const original = writing.snapshot().originalContent;
  useLayoutEffect(() => {
    if (text === previous.current) return;
    previous.current = text;
    if (!text.trim() || original?.trim() === text.trim()) restore();
    else dismiss();
  }, [text, original, restore, dismiss]);
  return {
    ...writing,
    original: text.trim() && original?.trim() !== text.trim() ? original : undefined
  };
}
