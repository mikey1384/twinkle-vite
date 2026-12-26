import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { css } from '@emotion/css';
import { Z_INDEX } from '~/constants/zIndex';
import { modalStack } from '~/helpers/modalStack';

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
  // Something the panel should stay clear of, such as the text box it fills.
  besideRef?: React.RefObject<HTMLElement | null>;
  children: React.ReactNode;
  label: string;
  width: number;
  onDismiss: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;
  const [place, setPlace] = useState<React.CSSProperties>({ visibility: 'hidden', top: 0, left: 0 });

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(panel);
    // The box holding the button can grow or shrink while this is open.
    const field = anchorRef.current?.parentElement;
    if (field) observer.observe(field);
    window.addEventListener('resize', fit);
    window.visualViewport?.addEventListener('resize', fit);
    document.addEventListener('scroll', handleScroll, true);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', fit);
      window.visualViewport?.removeEventListener('resize', fit);
      document.removeEventListener('scroll', handleScroll, true);
    };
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
      const beside = besideRef?.current?.getBoundingClientRect();
      // With no room either side of it, a very tall text box is partly covered.
      const clear = beside && Math.max(beside.top - top, bottom - beside.bottom) >= 246 ? beside : box;
      const above = clear.top - top - 6;
      const below = bottom - clear.bottom - 6;
      const height = Math.min(panel!.scrollHeight + 2, bottom - top);
      const goAbove = above >= height || above >= below;
      const maxHeight = Math.min(bottom - top, Math.max(200, goAbove ? above : below));
      const shown = Math.min(height, maxHeight);
      const next = {
        width: w,
        maxHeight,
        left: Math.round(Math.max(8, Math.min(box.right - w, window.innerWidth - w - 8))),
        top: Math.round(Math.max(top, Math.min(bottom - shown, goAbove ? clear.top - 6 - shown : clear.bottom + 6)))
      };
      setPlace((old) =>
        old.top === next.top && old.left === next.left && old.width === next.width && old.maxHeight === next.maxHeight
          ? old : next);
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
      style={{ ...place, zIndex: modalStack.getOverlayZIndexAboveModals(Z_INDEX.popoverElevated) }}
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
