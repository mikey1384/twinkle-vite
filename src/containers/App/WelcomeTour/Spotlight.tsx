import React, { useEffect, useState } from 'react';
import { cancelScrollAnchorRestores } from '~/helpers/scrollAnchorRestorationCoordinator';
import type { WelcomeTourGuide } from './rules';
import { GUIDE_COLOR, spotlightClass } from './styles';

// a tour's own mark, or the name Zero and Ciel already use to point at it
export function targetElements(target: string) {
  if (!target) return [];
  return [
    ...document.querySelectorAll<HTMLElement>(`[data-welcome-tour="${target}"], [data-twinkle-guide="${target}"]`)
    // never point at a button they can't press
  ].filter((el) => !el.matches(':disabled'));
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
}

// A ring around the stop's feature, with the rest of the page dimmed. Waits a
// moment for the page to draw the element; no ring if it never appears. With
// reduced motion the page jumps to it instead of scrolling (review 11-26 #9).
export default function Spotlight({
  target,
  guide,
  active,
  follow,
  pathname,
  toTop
}: {
  target: string;
  guide: WelcomeTourGuide;
  active: boolean;
  // the target can go and come back (a word's monster): keep looking
  follow: boolean;
  pathname: string;
  // a tall target goes near the top, with more air inside its ring
  toTop?: boolean;
}) {
  const [rect, setRect] = useState<DOMRect | null>(null);
  useEffect(() => {
    setRect(null);
    if (!active) return;
    // scroll once to each element: a new word brings a new button
    let scrolledTo: HTMLElement | null = null;
    let scrolls = 0;
    let theirs = false;
    let frames = 0;
    let found = false;
    // the ring first lights once the page has stopped gliding to its target
    let lit: HTMLElement | null = null;
    let lastTop = NaN;
    const measure = (tick = false) => {
      const el = targetElements(target).find((one) => one.offsetParent !== null);
      if (!el) {
        setRect(null);
        return;
      }
      if (!found) {
        found = true;
        frames = 0;
      }
      const at = el.getBoundingClientRect();
      // a page that opens where it was left moves after the first scroll
      const lost = at.bottom < 24 || at.top > window.innerHeight - 24;
      const again = lost && scrolls < 4 && frames > 0 && frames % 5 === 0 && frames <= 20;
      if (!theirs && (scrolledTo !== el || again)) {
        scrolls = scrolledTo === el ? scrolls + 1 : 0;
        scrolledTo = el;
        const box = at;
        if (box.top < 0 || box.top > window.innerHeight * (toTop ? 0.2 : 0.55)) {
          // the page must not go back to where they left it
          cancelScrollAnchorRestores();
          el.scrollIntoView({ block: toTop ? 'start' : 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
        }
      }
      const box = el.getBoundingClientRect();
      // a page-sized target is pointed at by its visible part only
      const top = Math.max(box.top, 8);
      const bottom = Math.min(box.bottom, window.innerHeight - 8);
      if (lit !== el) {
        const still = tick && bottom - top >= 24 && Math.abs(box.top - lastTop) < 2;
        if (tick) lastTop = box.top;
        if (!still) {
          setRect(null);
          return;
        }
        lit = el;
      }
      if (bottom - top < 24) {
        setRect(null);
        return;
      }
      const room = toTop && window.innerWidth > 800 ? 14 : 6;
      setRect(new DOMRect(box.left - room, top - room, box.width + room * 2, bottom - top + room * 2));
    };
    const timer = window.setInterval(() => {
      frames += 1;
      measure(true);
      // the page may still be loading: stop only once it has been pointed at
      if (lit && !follow && frames > 40) window.clearInterval(timer);
    }, 250);
    const onMove = () => measure();
    // once they scroll, the page is theirs
    const onTheirs = (event: Event) => {
      const key = (event as KeyboardEvent).key;
      if (!key || ['PageDown', 'PageUp', 'End', 'Home', 'ArrowDown', 'ArrowUp'].includes(key)) theirs = true;
    };
    const moves = ['wheel', 'touchmove', 'keydown'];
    for (const move of moves) window.addEventListener(move, onTheirs, { capture: true, passive: true });
    window.addEventListener('resize', onMove);
    window.addEventListener('scroll', onMove, true);
    return () => {
      window.clearInterval(timer);
      for (const move of moves) window.removeEventListener(move, onTheirs, true);
      window.removeEventListener('resize', onMove);
      window.removeEventListener('scroll', onMove, true);
    };
  }, [target, active, follow, pathname, toTop]);
  if (!rect) return null;
  return (
    <div
      className={spotlightClass}
      data-welcome-spotlight=""
      style={
        {
          '--guide': GUIDE_COLOR[guide],
          top: rect.top,
          left: rect.left,
          width: rect.width,
          height: rect.height
        } as React.CSSProperties
      }
    />
  );
}
