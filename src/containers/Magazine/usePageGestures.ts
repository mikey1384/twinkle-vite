import { useCallback, useEffect, useRef, useState } from 'react';
import { useGesture } from '@use-gesture/react';

const fit = { scale: 1, x: 0, y: 0 };

export default function usePageGestures(turn: (forward: boolean) => void) {
  const stage = useRef<HTMLDivElement>(null);
  const book = useRef<HTMLDivElement>(null);
  const [view, setView] = useState(fit);
  const reset = useCallback(() => setView(fit), []);
  useEffect(() => {
    window.addEventListener('resize', reset);
    return () => window.removeEventListener('resize', reset);
  }, [reset]);

  function move(scale: number, x: number, y: number) {
    if (!book.current || !stage.current) return;
    const dx = Math.max(
      0,
      (book.current.offsetWidth * scale - stage.current.clientWidth) / 2
    );
    const dy = Math.max(
      0,
      (book.current.offsetHeight * scale - stage.current.clientHeight) / 2
    );
    setView({
      scale,
      x: Math.min(dx, Math.max(-dx, x)),
      y: Math.min(dy, Math.max(-dy, y))
    });
  }

  useGesture(
    {
      onDrag: ({
        movement: [dx, dy],
        last,
        pinching,
        touches,
        memo,
        canceled,
        tap
      }) => {
        // filterTaps sends a final event without a start event on ordinary links.
        if (tap) return;
        const start = memo ?? { ...view, skip: false };
        if (pinching || touches > 1 || canceled) start.skip = true;
        if (!start.skip) {
          if (start.scale > 1) move(start.scale, start.x + dx, start.y + dy);
          else if (
            last &&
            Math.abs(dx) > 42 &&
            Math.abs(dx) > Math.abs(dy) * 1.3
          )
            turn(dx < 0);
        }
        return start;
      },
      onPinch: ({ origin: [x, y], offset: [scale], memo, event }) => {
        if (event.cancelable) event.preventDefault();
        const bounds = stage.current?.getBoundingClientRect();
        if (!bounds) return;
        const midX = x - bounds.left - bounds.width / 2;
        const midY = y - bounds.top - bounds.height / 2;
        // Anchor the point under the reader's fingers while zooming.
        const anchor = memo ?? [
          (midX - view.x) / view.scale,
          (midY - view.y) / view.scale
        ];
        move(scale, midX - anchor[0] * scale, midY - anchor[1] * scale);
        return anchor;
      }
    },
    {
      target: stage,
      eventOptions: { passive: false },
      // filterTaps registers a non-passive capture click listener on stage.
      // After a drag it cancels both native link navigation and React clicks.
      drag: { filterTaps: true, pointer: { capture: false, keys: false } },
      pinch: { scaleBounds: { min: 1, max: 4 }, from: () => [view.scale, 0] }
    }
  );
  return {
    stage,
    book,
    zoomed: view.scale > 1,
    style: {
      transform:
        'translate(' + view.x + 'px,' + view.y + 'px) scale(' + view.scale + ')'
    },
    toggleZoom: () => (view.scale > 1 ? reset() : move(2, 0, 0)),
    reset
  };
}
