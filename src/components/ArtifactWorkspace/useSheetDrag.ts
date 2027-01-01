import { useLayoutEffect, useRef, useState } from 'react';
import type { ArtifactWorkspaceSheetSize } from './types';

const TAP_SLOP_PX = 6;
const FLICK_PX_PER_MS = 0.5;
// A browser can send the click of a finished drag a little late.
const DRAG_CLICK_MS = 350;

// Where a released phone sheet settles. A flick moves one step; a slow drag
// goes to the nearest size.
export function settleSheet({
  height,
  velocity,
  half,
  tall
}: {
  height: number;
  /** Pixels per millisecond, positive when moving up. */
  velocity: number;
  half: number;
  tall: number;
}): ArtifactWorkspaceSheetSize | 'closed' {
  if (velocity > FLICK_PX_PER_MS) return height > half ? 'tall' : 'half';
  if (velocity < -FLICK_PX_PER_MS) return height > half ? 'half' : 'closed';
  if (height < half / 2) return 'closed';
  return height < (half + tall) / 2 ? 'half' : 'tall';
}

export default function useSheetDrag({
  open,
  initialSize,
  onTap,
  onClose
}: {
  /** The phone sheet is on screen. */
  open: boolean;
  initialSize: ArtifactWorkspaceSheetSize;
  /** What a tap on the handle does. Without it, a tap changes the size. */
  onTap?: () => void;
  onClose: () => void;
}) {
  const asideRef = useRef<HTMLElement>(null);
  const [size, setSize] = useState(initialSize);
  const draggedAtRef = useRef(-Infinity);
  const drag = useRef<{
    pointerId: number;
    startY: number;
    startHeight: number;
    lastY: number;
    lastAt: number;
    velocity: number;
    moved: boolean;
  } | null>(null);

  // It can close, or become the desktop rail, in the middle of a drag. Either
  // way it starts fresh: no left-over height, and its first size again.
  useLayoutEffect(() => {
    drag.current = null;
    draggedAtRef.current = -Infinity;
    clearDraggedHeight();
    setSize(initialSize);
    // Safari keeps a field focused after its sheet is hidden.
    const aside = asideRef.current;
    const focused = document.activeElement;
    if (
      aside?.hidden &&
      focused instanceof HTMLElement &&
      aside.contains(focused)
    ) {
      focused.blur();
    }
  }, [open, initialSize]);

  function clearDraggedHeight() {
    const aside = asideRef.current;
    if (!aside) return;
    aside.style.height = '';
    delete aside.dataset.dragging;
  }

  function sizes() {
    const room = asideRef.current?.parentElement?.clientHeight || 0;
    return { half: Math.min(room * 0.6, 520), tall: room - 6 };
  }

  function finish(event: React.PointerEvent, cancelled: boolean) {
    const current = drag.current;
    if (!current || event.pointerId !== current.pointerId) return;
    drag.current = null;
    const height = asideRef.current?.offsetHeight || 0;
    clearDraggedHeight();
    if (!current.moved) return;
    draggedAtRef.current = performance.now();
    if (cancelled) return;
    // Held still before letting go: where it is counts, not the earlier speed.
    const velocity =
      performance.now() - current.lastAt > 100 ? 0 : current.velocity;
    const next = settleSheet({ height, velocity, ...sizes() });
    if (next === 'closed') onClose();
    else setSize(next);
  }

  return {
    asideRef,
    size,
    handleProps: {
      onPointerDown(event: React.PointerEvent) {
        const aside = asideRef.current;
        if (!aside || drag.current || !event.isPrimary || event.button !== 0) {
          return;
        }
        event.currentTarget.setPointerCapture(event.pointerId);
        draggedAtRef.current = -Infinity;
        drag.current = {
          pointerId: event.pointerId,
          startY: event.clientY,
          startHeight: aside.offsetHeight,
          lastY: event.clientY,
          lastAt: performance.now(),
          velocity: 0,
          moved: false
        };
      },
      onPointerMove(event: React.PointerEvent) {
        const aside = asideRef.current;
        const current = drag.current;
        if (!aside || !current || event.pointerId !== current.pointerId) return;
        const up = current.startY - event.clientY;
        if (!current.moved && Math.abs(up) < TAP_SLOP_PX) return;
        const now = performance.now();
        current.moved = true;
        current.velocity =
          (current.lastY - event.clientY) / Math.max(1, now - current.lastAt);
        current.lastY = event.clientY;
        current.lastAt = now;
        aside.dataset.dragging = 'true';
        aside.style.height = `${Math.max(0, Math.min(sizes().tall, current.startHeight + up))}px`;
      },
      onPointerUp: (event: React.PointerEvent) => finish(event, false),
      onPointerCancel: (event: React.PointerEvent) => finish(event, true),
      onLostPointerCapture: (event: React.PointerEvent) => finish(event, true),
      // A tap, Enter or Space. The click that ends a drag is none of these.
      onClick(event: React.MouseEvent) {
        const fromDrag =
          event.detail > 0 &&
          performance.now() - draggedAtRef.current < DRAG_CLICK_MS;
        draggedAtRef.current = -Infinity;
        if (fromDrag) return;
        if (onTap) onTap();
        else setSize((now) => (now === 'tall' ? 'half' : 'tall'));
      }
    }
  };
}
