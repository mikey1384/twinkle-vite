import React, { useLayoutEffect, useState } from 'react';
import GuideSpotlightRing from '~/components/GuideSpotlightRing';
import { APP_SHELL_HEADER_SELECTOR } from '~/constants/appShell';
import { cancelScrollAnchorRestores } from '~/helpers/scrollAnchorRestorationCoordinator';
import type { WelcomeTourGuide } from './rules';
import { spotlightLayerClass } from './styles';

export interface PointedAt {
  box: DOMRect;
  // a question the page asks on the way to the stop
  isQuestion: boolean;
}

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
  panel,
  pathname,
  toTop,
  onPoint
}: {
  target: string;
  guide: WelcomeTourGuide;
  active: boolean;
  // the target can go and come back (a word's monster): keep looking
  follow: boolean;
  // the stop's own place for the panel; unset is the bottom corner
  panel?: string;
  pathname: string;
  // a tall target goes near the top, with more air inside its ring
  toTop?: boolean;
  // where it points now, for the panel to stay clear of
  onPoint?: (at: PointedAt | null) => void;
}) {
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [isQuestion, setIsQuestion] = useState(false);
  // a page or a section of one, not a thing to press: the panel stays put
  const [isPage, setIsPage] = useState(false);
  // before painting, so the panel never shows in its old place first
  useLayoutEffect(() => {
    if (!onPoint) return;
    const at = rect && !isPage ? { box: rect, isQuestion } : null;
    if (panel || !at) return onPoint(at);
    // the page scrolls to it first: the panel moves once, when that is over
    const timer = window.setTimeout(() => onPoint(at), 300);
    return () => window.clearTimeout(timer);
    // the numbers, not the object: it is measured four times a second
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onPoint, rect?.left, rect?.top, rect?.width, rect?.height, isQuestion, isPage, panel]);
  useLayoutEffect(() => () => onPoint?.(null), [onPoint]);
  useLayoutEffect(() => {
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
      // or a question the page asks on the way there (-also)
      const pressed = [
        ...targetElements(target),
        ...document.querySelectorAll<HTMLElement>(`[data-welcome-tour-also="${target}"]`)
      ].find((one) => one.offsetParent !== null && getComputedStyle(one).visibility !== 'hidden');
      const asks = !!pressed && pressed.dataset.welcomeTour !== target && pressed.dataset.welcomeTourAlso === target;
      setIsQuestion(asks);
      // lit together with what it belongs to (a monster and its button)
      const el = pressed?.closest<HTMLElement>('[data-welcome-tour-frame]') || pressed;
      if (!el) {
        setRect(null);
        return;
      }
      if (!found) {
        found = true;
        frames = 0;
      }
      const at = el.getBoundingClientRect();
      const header = panel ? null : document.querySelector(APP_SHELL_HEADER_SELECTOR)?.getBoundingClientRect();
      const isHeaderOnTop = !!header && header.top < window.innerHeight / 2;
      const under = header && isHeaderOnTop ? header.bottom : 0;
      // a page that opens where it was left moves after the first scroll
      const lost = at.bottom < 24 || at.top > window.innerHeight - 24;
      const again = lost && scrolls < 4 && frames > 0 && frames % 5 === 0 && frames <= 20;
      if (!theirs && (scrolledTo !== el || again)) {
        scrolls = scrolledTo === el ? scrolls + 1 : 0;
        scrolledTo = el;
        // a phone on its side has room for it only above the panel
        const isTight = !toTop && !panel && window.innerHeight <= 520 && window.innerWidth <= 767;
        const high = toTop || isTight;
        if (at.top < under || at.top > window.innerHeight * (high ? 0.2 : 0.55)) {
          // the page must not go back to where they left it
          cancelScrollAnchorRestores();
          const ownMargin = el.style.scrollMarginTop;
          if (isTight) el.style.scrollMarginTop = '2.4rem';
          // clear of the site's bar, with room for the ring
          else if (high) el.style.scrollMarginTop = `max(${ownMargin || getComputedStyle(el).scrollMarginTop}, ${under + 24}px)`;
          el.scrollIntoView({ block: high ? 'start' : 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
          el.style.scrollMarginTop = ownMargin;
        }
      }
      const box = el.getBoundingClientRect();
      // (on a short screen a card can be as tall as a page, never as wide)
      const isPageSized = panel
        ? box.height > window.innerHeight * 0.7 && box.width > window.innerWidth * 0.5
        : box.height > window.innerHeight * 0.15;
      setIsPage(!asks && isPageSized);
      // a page-sized target is pointed at by its visible part only
      // the site's bar stays dark: on top, or at the bottom of a phone
      // (a stop with its own panel place may be over it, full screen)
      const room = toTop && window.innerWidth > 800 ? 14 : 6;
      const top = Math.max(box.top, 8, header && isHeaderOnTop ? header.bottom + room : 8);
      const bottom = Math.min(box.bottom, window.innerHeight - 8, header && !isHeaderOnTop ? header.top - room : Infinity);
      const across = Math.min(box.right, window.innerWidth) - Math.max(box.left, 0);
      if (lit !== el) {
        const still = tick && bottom - top >= 24 && Math.abs(box.top - lastTop) < 2;
        if (tick) lastTop = box.top;
        if (!still) {
          setRect(null);
          return;
        }
        lit = el;
      }
      // off screen, like a phone's closed chat menu: nothing to light
      if (bottom - top < 24 || across < 24) {
        setRect(null);
        return;
      }
      setRect(new DOMRect(box.left - room, top - room, box.width + room * 2, bottom - top + room * 2));
    };
    const timer = window.setInterval(() => {
      frames += 1;
      measure(true);
      // the page may still be loading: stop only once it has been pointed at
      if (lit && !follow && frames > 40) window.clearInterval(timer);
    }, 250);
    // once a frame, however many scroll events come
    let frame = 0;
    const onMove = () => {
      frame ||= window.requestAnimationFrame(() => {
        frame = 0;
        measure();
      });
    };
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
      window.cancelAnimationFrame(frame);
      for (const move of moves) window.removeEventListener(move, onTheirs, true);
      window.removeEventListener('resize', onMove);
      window.removeEventListener('scroll', onMove, true);
    };
  }, [target, active, follow, panel, pathname, toTop]);
  if (!rect) return null;
  return (
    <GuideSpotlightRing
      box={rect}
      guide={guide}
      className={spotlightLayerClass}
      data-welcome-spotlight=""
    />
  );
}
