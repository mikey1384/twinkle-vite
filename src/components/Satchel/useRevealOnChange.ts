import { useEffect, type RefObject } from 'react';

// Feedback is only feedback if it's on screen: whenever `signal` becomes a new
// non-empty value, bring the element into view with the smallest scroll that
// shows it. Already-visible elements don't move. Pair with a CSS scroll-margin
// so sticky bars don't cover it.
export function useRevealOnChange(
  ref: RefObject<HTMLElement | null>,
  signal: unknown
) {
  useEffect(() => {
    if (!signal) return;
    const frame = requestAnimationFrame(() =>
      ref.current?.scrollIntoView({
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'auto'
          : 'smooth',
        block: 'nearest'
      })
    );
    return () => cancelAnimationFrame(frame);
  }, [ref, signal]);
}
