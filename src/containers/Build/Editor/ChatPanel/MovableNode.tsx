import React, { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// Something with its own state (an open dialog, a draft) that shows in one of
// several places. Rendering it in each place would start it over on a move.
export function useMovableHost() {
  const [host] = useState(() => {
    const element = document.createElement('div');
    element.style.display = 'contents';
    return element;
  });
  return host;
}

export function MovableNode({
  host,
  children
}: {
  host: HTMLElement;
  children: React.ReactNode;
}) {
  return createPortal(children, host);
}

export function MovableSlot({ host }: { host: HTMLElement }) {
  const slotRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    slotRef.current?.appendChild(host);
  }, [host]);
  return <div ref={slotRef} style={{ display: 'contents' }} />;
}
