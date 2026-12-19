import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { css } from '@emotion/css';
import {
  getAiEnergyDisplay,
  type AiEnergyDisplayPolicy
} from '~/helpers/aiEnergyDisplay';
import { useNotiContext } from '~/contexts';

// Dragging and the canonical AI Energy display for the shared companion window.

// Movement that makes a press a drag rather than a tap.
const DRAG_THRESHOLD_PX = 6;

// The click that ends a drag is not a tap on whatever was under the finger.
function swallowNextClick() {
  function swallow(event: MouseEvent) {
    event.stopPropagation();
    event.preventDefault();
  }
  window.addEventListener('click', swallow, { capture: true, once: true });
  window.setTimeout(
    () => window.removeEventListener('click', swallow, { capture: true }),
    400
  );
}

interface AiUsagePolicy extends AiEnergyDisplayPolicy {
  energyPercent?: number;
  energySegments?: number;
}

export function useDraggableWindow(initialPosition: { x: number; y: number }) {
  const [position, setPosition] = useState(initialPosition);
  const [dragging, setDragging] = useState(false);
  const draggingRef = useRef(false);
  const [viewport, setViewport] = useState(() => ({
    width: window.visualViewport?.width || window.innerWidth,
    height: window.visualViewport?.height || window.innerHeight,
    left: window.visualViewport?.offsetLeft || 0,
    top: window.visualViewport?.offsetTop || 0
  }));
  const dragOffset = useRef({ x: 0, y: 0 });
  const windowRef = useRef<HTMLDivElement>(null);
  const stopDragging = useRef<(() => void) | null>(null);

  // Keep the controls inside the visible viewport, including above a phone keyboard.
  function clamp(next: { x: number; y: number }) {
    const box = windowRef.current?.getBoundingClientRect();
    const width = box?.width || 0;
    const height = box?.height || 0;
    const visible = window.visualViewport;
    const left = visible?.offsetLeft || 0,
      top = visible?.offsetTop || 0;
    const availableWidth = visible?.width || window.innerWidth;
    const availableHeight = visible?.height || window.innerHeight;
    return {
      x: Math.min(
        Math.max(left, next.x),
        left + Math.max(0, availableWidth - width)
      ),
      y: Math.min(
        Math.max(top, next.y),
        top + Math.max(0, availableHeight - height)
      )
    };
  }
  const clampRef = useRef(clamp);
  clampRef.current = clamp;

  const setClampedPosition = useCallback((next: { x: number; y: number }) => {
    if (draggingRef.current) return;
    setPosition((current) => {
      const clamped = clampRef.current(next);
      return clamped.x === current.x && clamped.y === current.y
        ? current
        : clamped;
    });
  }, []);

  // The handle (.draggable-area; the chat window's whole top bar) moves the
  // window, the same for a mouse and a finger. A press
  // that moves a few pixels is a drag, and the tap it would end in (like
  // the bar's expand toggle) is swallowed; one that doesn't is an ordinary
  // tap. Buttons marked data-no-drag are never handles.
  function handleStart(e: React.PointerEvent) {
    const target = e.target as HTMLElement;
    if (!target.closest('.draggable-area')) return;
    if (target.closest('[data-no-drag]')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    stopDragging.current?.();
    const rect = windowRef.current?.getBoundingClientRect();
    dragOffset.current = {
      x: e.clientX - (rect?.left || 0),
      y: e.clientY - (rect?.top || 0)
    };
    const start = { x: e.clientX, y: e.clientY };
    const pointerId = e.pointerId;
    // The window claims this pointer: every move and the release come
    // straight here, whatever is under the finger or mouse. Listening on the
    // page instead lost them over anything that keeps its own events (a
    // modal like Wordle stops pointer moves, an app's iframe takes them), so
    // dragging worked only some of the time.
    // Capture on a tapped header button itself. Capturing its pointer on
    // the outer window retargets the eventual click and swallows expand taps.
    const handle = (target.closest('button') || e.currentTarget) as HTMLElement;
    try {
      handle.setPointerCapture(pointerId);
    } catch {
      /* The pointer may already be gone; the drag then just doesn't start. */
    }
    let isDragging = false;
    function handleMove(event: PointerEvent) {
      if (event.pointerId !== pointerId) return;
      if (
        !isDragging &&
        Math.hypot(event.clientX - start.x, event.clientY - start.y) <
          DRAG_THRESHOLD_PX
      ) {
        return;
      }
      if (!isDragging) {
        isDragging = true;
        draggingRef.current = true;
        setDragging(true);
      }
      event.preventDefault();
      setPosition(
        clamp({
          x: event.clientX - dragOffset.current.x,
          y: event.clientY - dragOffset.current.y
        })
      );
    }
    function handleEnd(event: PointerEvent) {
      if (event.pointerId !== pointerId) return;
      if (isDragging) swallowNextClick();
      stopDragging.current?.();
    }
    handle.addEventListener('pointermove', handleMove, { passive: false });
    handle.addEventListener('pointerup', handleEnd);
    handle.addEventListener('pointercancel', handleEnd);
    handle.addEventListener('lostpointercapture', handleEnd);
    stopDragging.current = () => {
      handle.removeEventListener('pointermove', handleMove);
      handle.removeEventListener('pointerup', handleEnd);
      handle.removeEventListener('pointercancel', handleEnd);
      handle.removeEventListener('lostpointercapture', handleEnd);
      try {
        if (handle.hasPointerCapture(pointerId)) {
          handle.releasePointerCapture(pointerId);
        }
      } catch {
        /* Already released. */
      }
      if (isDragging) {
        draggingRef.current = false;
        setDragging(false);
      }
      stopDragging.current = null;
    };
  }

  useEffect(() => {
    function handleResize() {
      setViewport({
        width: window.visualViewport?.width || window.innerWidth,
        height: window.visualViewport?.height || window.innerHeight,
        left: window.visualViewport?.offsetLeft || 0,
        top: window.visualViewport?.offsetTop || 0
      });
      setPosition((current) => {
        const next = clamp(current);
        return next.x === current.x && next.y === current.y ? current : next;
      });
    }
    window.addEventListener('resize', handleResize);
    window.visualViewport?.addEventListener('resize', handleResize);
    window.visualViewport?.addEventListener('scroll', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.visualViewport?.removeEventListener('resize', handleResize);
      window.visualViewport?.removeEventListener('scroll', handleResize);
      stopDragging.current?.();
    };
  }, []);

  return {
    position,
    setPosition: setClampedPosition,
    dragging,
    viewport,
    windowRef,
    handleStart
  };
}

export function EnergyBattery({
  width = 20,
  margin = '1rem 0.5rem'
}: {
  width?: number;
  margin?: string;
}) {
  const aiUsagePolicy = useNotiContext(
    (v) => v.state.todayStats?.aiUsagePolicy
  ) as AiUsagePolicy | null;
  const energyDisplay = getAiEnergyDisplay(aiUsagePolicy);
  const batteryLevel = energyDisplay.percent ?? 0;
  const energySegments = useMemo(
    () => Math.max(1, aiUsagePolicy?.energySegments || 5),
    [aiUsagePolicy?.energySegments]
  );
  const visualSegmentFill = (batteryLevel / 100) * energySegments;

  return (
    <div
      aria-label={`AI Energy ${energyDisplay.label}`}
      className={css`
        width: calc(${width} * var(--px));
        margin: ${margin};
        background-color: #e0e0e0;
        border-radius: 10px;
        padding: calc(3 * var(--px));
        position: relative;
        display: flex;
        flex-direction: column;
        justify-content: flex-end;
        gap: calc(3 * var(--px));
        flex-shrink: 0;
      `}
    >
      {Array.from({ length: energySegments }).map((_, index) => {
        const fillRatio = Math.max(
          0,
          Math.min(1, visualSegmentFill - (energySegments - index - 1))
        );
        return (
          <span
            key={index}
            className={css`
              position: relative;
              width: 100%;
              flex: 1;
              overflow: hidden;
              border-radius: 6px;
              background-color: rgba(255, 255, 255, 0.65);
            `}
          >
            {fillRatio > 0 && (
              <span
                className={css`
                  position: absolute;
                  right: 0;
                  bottom: 0;
                  left: 0;
                  height: ${fillRatio * 100}%;
                  border-radius: inherit;
                  background-color: #4caf50;
                  transition: height 0.3s ease-in-out;
                `}
              />
            )}
          </span>
        );
      })}
      <div
        className={css`
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%) rotate(90deg);
          white-space: nowrap;
          color: ${batteryLevel < 30 ? '#333' : '#fff'};
          font-weight: 600;
          font-size: 1.1rem;
          width: calc(80 * var(--px));
          text-align: center;
        `}
      >
        {energyDisplay.label}
      </div>
    </div>
  );
}

// The same canonical AI Energy display as EnergyBattery, laid out as a small
// horizontal battery with its label beside it, for headers too short for the
// upright one.
export function EnergyChip() {
  const aiUsagePolicy = useNotiContext(
    (v) => v.state.todayStats?.aiUsagePolicy
  ) as AiUsagePolicy | null;
  const energyDisplay = getAiEnergyDisplay(aiUsagePolicy);
  const batteryLevel = energyDisplay.percent ?? 0;
  const energySegments = Math.max(1, aiUsagePolicy?.energySegments || 5);
  const visualSegmentFill = (batteryLevel / 100) * energySegments;
  return (
    <div
      aria-label={`AI Energy ${energyDisplay.label}`}
      title={`AI Energy ${energyDisplay.label}`}
      className={css`
        display: flex;
        align-items: center;
        gap: 0.5rem;
        flex-shrink: 0;
        padding: 0 0.6rem;
        font-size: 1.1rem;
        font-weight: 700;
        color: #4c5767;
        white-space: nowrap;
      `}
    >
      <span
        aria-hidden
        className={css`
          display: flex;
          align-items: center;
        `}
      >
        <span
          className={css`
            display: grid;
            grid-template-columns: repeat(${energySegments}, 1fr);
            gap: 2px;
            width: calc(30 * var(--px));
            height: calc(14 * var(--px));
            padding: 2px;
            border: 1.5px solid #8b97a8;
            border-radius: 4px;
            background: #fff;
          `}
        >
          {Array.from({ length: energySegments }).map((_, index) => {
            const fillRatio = Math.max(
              0,
              Math.min(1, visualSegmentFill - index)
            );
            return (
              <span
                key={index}
                className={css`
                  position: relative;
                  overflow: hidden;
                  border-radius: 1.5px;
                  background: #e6eaf0;
                `}
              >
                {fillRatio > 0 && (
                  <span
                    className={css`
                      position: absolute;
                      top: 0;
                      bottom: 0;
                      left: 0;
                      width: ${fillRatio * 100}%;
                      background: ${batteryLevel < 20 ? '#e0a030' : '#4caf50'};
                      transition: width 0.3s ease-in-out;
                    `}
                  />
                )}
              </span>
            );
          })}
        </span>
        <span
          className={css`
            width: 2px;
            height: calc(6 * var(--px));
            margin-left: 1px;
            border-radius: 0 1px 1px 0;
            background: #8b97a8;
          `}
        />
      </span>
      <span>{energyDisplay.label}</span>
    </div>
  );
}
