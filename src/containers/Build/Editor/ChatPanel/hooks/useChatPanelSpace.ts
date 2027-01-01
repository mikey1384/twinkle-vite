import { useCallback, useLayoutEffect, useRef, useState } from 'react';

// A narrow desktop split can have less room than a phone. Measure the panel,
// including height changes from the keyboard, instead of naming devices.
export default function useChatPanelSpace() {
  const panelRef = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(true);
  const [short, setShort] = useState(false);
  const [tight, setTight] = useState(false);
  const [tightest, setTightest] = useState(false);
  const [wide, setWide] = useState(false);
  const [typing, setTyping] = useState(false);

  const checkTyping = useCallback(() => {
    const field = document.activeElement;
    setTyping(
      field instanceof HTMLTextAreaElement &&
        Boolean(panelRef.current?.contains(field))
    );
  }, []);

  // A focused field that is hidden or removed sends no focusout, so look again
  // after every render and resize too.
  useLayoutEffect(checkTyping);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    function measure() {
      if (!panel) return;
      const { width, height } = panel.getBoundingClientRect();
      checkTyping();
      setCompact(width < 480 || height < 680);
      setShort(height < 480);
      // A half-height phone sheet, then one above the keyboard.
      setTight(height < 360);
      setTightest(height < 250);
      setWide(width >= 600);
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    panel.addEventListener('focusin', checkTyping);
    // The next field has focus only after this event.
    const afterBlur = () => requestAnimationFrame(checkTyping);
    panel.addEventListener('focusout', afterBlur);
    return () => {
      observer.disconnect();
      panel.removeEventListener('focusin', checkTyping);
      panel.removeEventListener('focusout', afterBlur);
    };
  }, [checkTyping]);

  return { panelRef, compact, short, tight, tightest, wide, typing };
}
