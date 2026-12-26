import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { css } from '@emotion/css';
import { Z_INDEX } from '~/constants/zIndex';
import { modalStack } from '~/helpers/modalStack';
import { buttonsFor, placePanel, type PanelPlace } from './placePanel';

// A small panel beside its button, above any open modal, kept inside the part
// of the screen the phone keyboard leaves visible.
export default function EmojiPopover({
  anchorRef,
  besideRef,
  children,
  label,
  width,
  onDismiss
}: {
  anchorRef: React.RefObject<HTMLElement | null>;
  // The text box the panel fills: it stays clear of that and of its buttons.
  besideRef?: React.RefObject<HTMLElement | null>;
  children: React.ReactNode;
  label: string;
  width: number;
  onDismiss: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    let last: PanelPlace | null = null;
    let tallest = 0;
    let watched: Element | null = null;
    let frame = 0;
    const observer = new ResizeObserver(fit);
    fit();
    observer.observe(panel);
    // The box holding the button can grow or shrink while this is open.
    const field = anchorRef.current?.parentElement;
    if (field) observer.observe(field);
    window.addEventListener('resize', handleResize);
    window.visualViewport?.addEventListener('resize', handleResize);
    document.addEventListener('scroll', handleScroll, true);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', handleResize);
      window.visualViewport?.removeEventListener('resize', handleResize);
      document.removeEventListener('scroll', handleScroll, true);
    };
    function handleResize() {
      last = null;
      fit();
    }
    function handleScroll(event: Event) {
      if (!panel!.contains(event.target as Node)) fit();
    }
    function fit() {
      const anchor = anchorRef.current;
      if (!anchor?.isConnected) return dismissRef.current();
      const view = window.visualViewport;
      const top = (view?.offsetTop || 0) + 8;
      const bottom = (view?.offsetTop || 0) + (view?.height || window.innerHeight) - 8;
      const box = anchor.getBoundingClientRect();
      // Its own search box can raise the keyboard over the button; stay open then.
      if ((box.bottom < top || box.top > bottom) && !panel!.contains(document.activeElement)) return dismissRef.current();
      const w = Math.min(width, window.innerWidth - 16);
      const field = besideRef?.current;
      if (field) {
        const { scope, buttons } = buttonsFor(field);
        // The row of buttons can open or wrap after the panel does.
        if (scope && scope !== watched) {
          if (watched) observer.unobserve(watched);
          observer.observe(watched = scope);
        }
        // Squeezed, the panel only shows what it was given, not what it needs.
        const { offsetHeight } = panel!;
        tallest = offsetHeight >= (parseFloat(panel!.style.maxHeight) || Infinity) - 1 ? Math.max(tallest, offsetHeight) : offsetHeight;
        last = placePanel({
          view: { left: 8, top, right: window.innerWidth - 8, bottom },
          anchor: box,
          field: field.getBoundingClientRect(),
          buttons,
          width: w,
          height: Math.min(tallest, bottom - top),
          last
        });
        if (last) {
          const { left, top, room, bottom: line } = last;
          // Held by its lower edge, it can change height without a jump.
          return show({ width: w, maxHeight: room, left, ...(line === undefined ? { top } : { bottom: Math.round(document.documentElement.clientHeight - line) }) });
        }
      }
      // With no room around it, a very tall text box is partly covered.
      const above = box.top - top - 6;
      const below = bottom - box.bottom - 6;
      const height = Math.min(panel!.scrollHeight + 2, bottom - top);
      const goAbove = above >= height || above >= below;
      const maxHeight = Math.min(bottom - top, Math.max(200, goAbove ? above : below));
      const shown = Math.min(height, maxHeight);
      show({
        width: w,
        maxHeight,
        left: Math.round(Math.max(8, Math.min(box.right - w, window.innerWidth - w - 8))),
        top: Math.round(Math.max(top, Math.min(bottom - shown, goAbove ? box.top - 6 - shown : box.bottom + 6)))
      });
    }
    // Straight to the element: by way of React it could land a frame late and
    // be seen over a text box that has just grown.
    function show(next: { width: number; maxHeight: number; left: number; top?: number; bottom?: number }) {
      // Resized while being watched, it would set off a browser error; look again next frame.
      if (panel!.style.maxHeight !== `${next.maxHeight}px`) {
        observer.unobserve(panel!);
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => observer.observe(panel!));
      }
      for (const key of ['width', 'maxHeight', 'left', 'top', 'bottom'] as const) {
        panel!.style[key] = next[key] === undefined ? '' : `${next[key]}px`;
      }
    }
  }, [anchorRef, besideRef, width]);

  useEffect(() => {
    function handleOutside(event: Event) {
      const target = event.target as Node;
      if (!panelRef.current?.contains(target) && !anchorRef.current?.contains(target)) dismissRef.current();
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      dismissRef.current();
    }
    document.addEventListener('pointerdown', handleOutside, true);
    document.addEventListener('keydown', handleKey, true);
    return () => {
      document.removeEventListener('pointerdown', handleOutside, true);
      document.removeEventListener('keydown', handleKey, true);
    };
  }, [anchorRef]);

  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      data-popup-extension
      aria-label={label}
      className={panelClass}
      style={{ zIndex: modalStack.getOverlayZIndexAboveModals(Z_INDEX.popoverElevated) }}
      onClick={(event) => event.stopPropagation()}
      onKeyUp={(event) => event.stopPropagation()}
    >
      {children}
    </div>,
    document.getElementById('outer-layer') || document.body
  );
}

const panelClass = css`
  position: fixed;
  box-sizing: border-box;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  border: 1px solid #dce3ed;
  border-radius: 12px;
  background: #fff;
  color: #334155;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.16);
  pointer-events: auto;
  text-align: left;
`;
