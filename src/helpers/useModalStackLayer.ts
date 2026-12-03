import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { modalStack, type ModalLayerTier } from '~/helpers/modalStack';

interface UseModalStackLayerOptions {
  isOpen: boolean;
  tier?: ModalLayerTier;
  onEscape?: () => void;
  closeOnEscape?: boolean;
  targetDocument?: Document | null;
}

/**
 * Registers a custom full-screen dialog/overlay (such as a lightbox or mobile
 * picker sheet that does not render through `<Modal>`) in the canonical LIFO
 * modal stack so it always layers cleanly above prior modals and coordinates
 * Escape handling with every `<Modal>`.
 */
export function useModalStackLayer({
  isOpen,
  tier = 'normal',
  onEscape,
  closeOnEscape = true,
  targetDocument
}: UseModalStackLayerOptions) {
  const [layerId] = useState(() => modalStack.allocateId());
  const wasOpenRef = useRef(false);
  const openOrderRef = useRef(0);
  if (isOpen && !wasOpenRef.current) {
    wasOpenRef.current = true;
    openOrderRef.current = modalStack.allocateOpenOrder();
  } else if (!isOpen && wasOpenRef.current) {
    wasOpenRef.current = false;
  }

  const [zIndex, setZIndex] = useState<number>(() =>
    modalStack.previewZIndex(tier)
  );
  const onEscapeRef = useRef(onEscape);
  onEscapeRef.current = onEscape;

  useLayoutEffect(() => {
    if (!isOpen) return;
    const assigned = modalStack.register(layerId, {
      openOrder: openOrderRef.current,
      tier
    });
    setZIndex(assigned);
    const unsubscribe = modalStack.subscribe(() => {
      const current = modalStack.getZIndex(layerId);
      if (current !== undefined) {
        setZIndex((prev) => (prev === current ? prev : current));
      }
    });
    return () => {
      unsubscribe();
      modalStack.unregister(layerId);
    };
  }, [isOpen, layerId, tier]);

  useEffect(() => {
    if (!isOpen || !closeOnEscape || !onEscapeRef.current) return;
    const doc =
      targetDocument ?? (typeof document !== 'undefined' ? document : null);
    if (!doc) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.keyCode === 229
      ) {
        return;
      }
      if (event.key !== 'Escape') return;
      if (!modalStack.isTopModal(layerId)) return;
      event.preventDefault();
      event.stopPropagation();
      onEscapeRef.current?.();
    }

    doc.addEventListener('keydown', handleKeyDown);
    return () => doc.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeOnEscape, layerId, targetDocument]);

  return {
    layerId,
    zIndex,
    isTopModal: () => modalStack.isTopModal(layerId)
  };
}
