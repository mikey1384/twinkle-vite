import React, { createContext, useCallback, useContext, useState } from 'react';
import { createPortal } from 'react-dom';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';

// The page supplies only a place beside its title. MainNavs owns the button,
// including the current target, accepted pin state and the save queue.
const Mount = createContext<React.RefCallback<HTMLSpanElement> | null>(null);
const Slot = createContext<HTMLSpanElement | null>(null);

export function PagePinProvider({ children }: { children: React.ReactNode }) {
  const [slot, setSlot] = useState<HTMLSpanElement | null>(null);
  const mount = useCallback((node: HTMLSpanElement | null) => {
    if (!node) return;
    setSlot(node);
    // React may detach a previously retained route after its replacement mounts.
    return () => setSlot((current) => (current === node ? null : current));
  }, []);
  return (
    <Mount.Provider value={mount}>
      <Slot.Provider value={slot}>{children}</Slot.Provider>
    </Mount.Provider>
  );
}

export default function PagePin({ compact = false }: { compact?: boolean }) {
  const mount = useContext(Mount);
  return (
    <span
      ref={mount}
      className={slotClass}
      data-compact={compact || undefined}
    />
  );
}

export function PagePinButton({
  pinned,
  pending,
  onToggle
}: {
  pinned: boolean;
  pending: boolean;
  onToggle: () => void;
}) {
  const slot = useContext(Slot);
  if (!slot) return null;
  const action = pinned ? 'Unpin this page' : 'Pin this page';
  return createPortal(
    <button
      type="button"
      data-page-pin
      className={buttonClass}
      title={action}
      aria-label={action}
      aria-pressed={pinned}
      aria-busy={pending || undefined}
      aria-disabled={pending || undefined}
      onClick={(event) => {
        event.stopPropagation();
        if (!pending) onToggle();
      }}
    >
      <Icon
        icon={pending ? 'spinner' : pinned ? 'thumbtack' : ['far', 'thumbtack']}
        pulse={pending}
      />
    </button>,
    slot
  );
}

const slotClass = css`
  display: inline-flex;
  vertical-align: middle;
  flex: none;
  line-height: 1;
  margin-inline-start: 0.4rem;
  &:empty {
    display: none;
  }
`;

const buttonClass = css`
  display: inline-grid;
  place-items: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: none;
  border-radius: 50%;
  cursor: pointer;
  touch-action: manipulation;
  color: inherit;
  text-shadow: none;
  font-size: 15px;
  background: transparent;
  @media (pointer: coarse) {
    width: 40px;
    height: 40px;
  }
  [data-compact] > & {
    width: 28px;
    height: 28px;
    font-size: 14px;
    @media (pointer: coarse) {
      width: 36px;
      height: 36px;
    }
  }
  &[aria-pressed='false']:not([aria-busy]) svg {
    transform: rotate(35deg);
  }
  &:hover,
  &:focus-visible {
    background: color-mix(in srgb, currentColor 10%, transparent);
  }
  &[aria-pressed='true'] {
    background: #e2edff;
    color: #1755ad;
  }
  &:focus-visible {
    outline: 2px solid currentColor;
    outline-offset: -2px;
  }
  &[aria-busy] {
    cursor: progress;
  }
`;
