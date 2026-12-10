import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { css, cx } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import { Z_INDEX } from '~/constants/zIndex';
import SparkForumIcon, { SparkSpinner } from './SparkForumIcon';

const scrimCss = css`
  position: fixed;
  inset: 0;
  z-index: ${Z_INDEX.fullscreenActivity};
  background: rgba(20, 14, 6, 0.45);
  animation: spark-drawer-fade 0.2s ease-out;
  @keyframes spark-drawer-fade {
    from {
      opacity: 0;
    }
  }
`;

const drawerCss = css`
  position: fixed;
  z-index: ${Z_INDEX.fullscreenActivity + 1};
  top: 0;
  right: 0;
  bottom: 0;
  width: min(760px, 96vw);
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 1.2rem;
  font-size: 1.4rem;
  line-height: 1.5;
  animation: spark-drawer-in 0.32s cubic-bezier(0.2, 0.8, 0.2, 1);
  @keyframes spark-drawer-in {
    from {
      transform: translateX(104%);
    }
  }
  @media (max-width: ${mobileMaxWidth}) {
    top: auto;
    left: 0;
    width: auto;
    height: 88%;
    padding: 0;
    animation-name: spark-sheet-in;
    @keyframes spark-sheet-in {
      from {
        transform: translateY(104%);
      }
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const closeCss = css`
  position: absolute;
  top: 1.4rem;
  right: 1.4rem;
  z-index: 3;
  appearance: none;
  cursor: pointer;
  width: 3.4rem;
  height: 3.4rem;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 1.6rem;
`;

const grabberCss = css`
  display: none;
  width: 4.4rem;
  height: 0.5rem;
  border-radius: 3px;
  margin: 0 auto 1.2rem;
  @media (max-width: ${mobileMaxWidth}) {
    display: block;
  }
`;

export default function SparkDrawerShell({
  label,
  onClose,
  surfaceClassName,
  closeClassName,
  grabberColor = '#5c5040',
  children
}: {
  label: string;
  onClose: () => void;
  surfaceClassName: string;
  closeClassName?: string;
  grabberColor?: string;
  children: React.ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const FOCUSABLE_SELECTOR = [
      'a[href]',
      'button',
      'input:not([type="hidden"])',
      'select',
      'textarea',
      '[tabindex]:not([tabindex="-1"])',
      '[contenteditable="true"]'
    ].join(',');
    const previouslyFocused = document.activeElement as HTMLElement | null;
    panelRef.current?.focus({ preventScroll: true });
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key === 'Tab') trapTab(event);
    }
    // Keeps Tab / Shift+Tab inside the open drawer, wrapping last <-> first.
    function trapTab(event: KeyboardEvent) {
      const panel = panelRef.current;
      if (!panel) return;
      const active = document.activeElement as HTMLElement | null;
      // another dialog stacked on top (e.g. a confirm modal) owns its own focus
      if (
        active &&
        !panel.contains(active) &&
        active.closest('[aria-modal="true"], [role="dialog"]')
      ) {
        return;
      }
      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter(
        (element) =>
          !element.hasAttribute('disabled') &&
          element.getAttribute('aria-hidden') !== 'true' &&
          element.getClientRects().length > 0
      );
      if (!focusables.length) {
        event.preventDefault();
        panel.focus({ preventScroll: true });
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const inside = !!active && panel.contains(active);
      if (event.shiftKey) {
        if (!inside || active === first || active === panel) {
          event.preventDefault();
          last.focus();
        }
      } else if (!inside || active === last) {
        event.preventDefault();
        first.focus();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <>
      <div className={scrimCss} onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        className={drawerCss}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
      >
        <div className={surfaceClassName}>
          <span
            className={grabberCss}
            style={{ background: grabberColor }}
            aria-hidden="true"
          />
          <button
            type="button"
            className={cx(closeCss, closeClassName)}
            onClick={onClose}
            aria-label="Close"
          >
            <SparkForumIcon name="x" />
          </button>
          {children}
        </div>
      </div>
    </>,
    document.body
  );
}

const switchCss = css`
  appearance: none;
  cursor: pointer;
  position: relative;
  flex-shrink: 0;
  width: 4.4rem;
  height: 2.5rem;
  border-radius: 999px;
  border: 1px solid rgba(0, 0, 0, 0.35);
  background: #4a4136;
  transition: background 0.2s;
  padding: 0;
  &::after {
    content: '';
    position: absolute;
    top: 0.25rem;
    left: 0.3rem;
    width: 1.9rem;
    height: 1.9rem;
    border-radius: 50%;
    background: #f3e8d2;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.4);
    transition: transform 0.2s;
  }
  &[aria-checked='true'] {
    background: #1fae6b;
  }
  &[aria-checked='true']::after {
    transform: translateX(1.85rem);
  }
  &[disabled] {
    cursor: not-allowed;
    opacity: 0.55;
  }
  .spark-switch__spinner {
    position: absolute;
    top: 0.45rem;
    left: 50%;
    margin-left: -0.75rem;
    width: 1.5rem;
    height: 1.5rem;
    color: #fff;
    z-index: 1;
  }
`;

// An ON/OFF switch that never flips until the canonical answer arrives.
export function SparkSwitch({
  checked,
  pending,
  disabled,
  label,
  onChange
}: {
  checked: boolean;
  pending?: boolean;
  disabled?: boolean;
  label: string;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      className={switchCss}
      aria-checked={checked}
      aria-label={label}
      aria-busy={pending || undefined}
      disabled={disabled || pending}
      onClick={() => onChange(!checked)}
    >
      {pending ? <SparkSpinner className="spark-switch__spinner" /> : null}
    </button>
  );
}
