import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState
} from 'react';
import { useGesture } from '@use-gesture/react';

const fit = { scale: 1, x: 0, y: 0 };

function formatTransform(view: { scale: number; x: number; y: number }) {
  return (
    'translate3d(' +
    view.x +
    'px,' +
    view.y +
    'px,0) scale(' +
    view.scale +
    ')'
  );
}

interface GestureMetrics {
  bookWidth: number;
  bookHeight: number;
  stageWidth: number;
  stageHeight: number;
}

export default function usePageGestures(turn: (forward: boolean) => void) {
  const stage = useRef<HTMLDivElement>(null);
  const book = useRef<HTMLDivElement>(null);
  const viewRef = useRef(fit);
  const [zoomed, setZoomed] = useState(false);

  function syncTransform() {
    if (book.current) {
      book.current.style.transform = formatTransform(viewRef.current);
    }
  }

  useLayoutEffect(() => {
    syncTransform();
  });

  function readMetrics(): GestureMetrics | null {
    if (!book.current || !stage.current) return null;
    return {
      bookWidth: book.current.offsetWidth,
      bookHeight: book.current.offsetHeight,
      stageWidth: stage.current.clientWidth,
      stageHeight: stage.current.clientHeight
    };
  }

  function applyView(next: { scale: number; x: number; y: number }) {
    const wasZoomed = viewRef.current.scale > 1;
    const isZoomed = next.scale > 1;
    viewRef.current = next;
    syncTransform();
    if (wasZoomed !== isZoomed) {
      setZoomed(isZoomed);
    }
  }

  const reset = useCallback(() => {
    viewRef.current = fit;
    if (book.current) {
      book.current.style.transform = formatTransform(fit);
    }
    setZoomed(false);
  }, []);

  useEffect(() => {
    window.addEventListener('resize', reset);
    return () => window.removeEventListener('resize', reset);
  }, [reset]);

  function move(
    scale: number,
    x: number,
    y: number,
    metrics?: GestureMetrics | null
  ) {
    const size = metrics ?? readMetrics();
    if (!size) return;
    const dx = Math.max(0, (size.bookWidth * scale - size.stageWidth) / 2);
    const dy = Math.max(0, (size.bookHeight * scale - size.stageHeight) / 2);
    applyView({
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
        const start = memo ?? {
          ...viewRef.current,
          skip: false,
          metrics: readMetrics()
        };
        if (pinching || touches > 1 || canceled) start.skip = true;
        if (!start.skip) {
          if (start.scale > 1)
            move(start.scale, start.x + dx, start.y + dy, start.metrics);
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
        const gesture =
          memo ??
          (() => {
            const bounds = stage.current?.getBoundingClientRect();
            const metrics = readMetrics();
            if (!bounds || !metrics) return null;
            const midX = x - bounds.left - bounds.width / 2;
            const midY = y - bounds.top - bounds.height / 2;
            const current = viewRef.current;
            return {
              bounds,
              metrics,
              anchor: [
                (midX - current.x) / current.scale,
                (midY - current.y) / current.scale
              ] as [number, number]
            };
          })();
        if (!gesture) return memo;
        const midX = x - gesture.bounds.left - gesture.bounds.width / 2;
        const midY = y - gesture.bounds.top - gesture.bounds.height / 2;
        // Anchor the point under the reader's fingers while zooming.
        move(
          scale,
          midX - gesture.anchor[0] * scale,
          midY - gesture.anchor[1] * scale,
          gesture.metrics
        );
        return gesture;
      }
    },
    {
      target: stage,
      eventOptions: { passive: false },
      // filterTaps registers a non-passive capture click listener on stage.
      // After a drag it cancels both native link navigation and React clicks.
      drag: { filterTaps: true, pointer: { capture: false, keys: false } },
      pinch: {
        scaleBounds: { min: 1, max: 4 },
        from: () => [viewRef.current.scale, 0]
      }
    }
  );
  return {
    stage,
    book,
    zoomed,
    style: {},
    toggleZoom: () => (viewRef.current.scale > 1 ? reset() : move(2, 0, 0)),
    reset
  };
}
