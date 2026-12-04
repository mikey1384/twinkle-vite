import { Z_INDEX } from '~/constants/zIndex';

export type ModalLayerTier = 'normal' | 'aboveAssistant';

export interface ModalStackEntry {
  readonly id: number;
  readonly openOrder: number;
  readonly tier: ModalLayerTier;
  zIndex: number;
}

const TIER_CONFIG: Record<
  ModalLayerTier,
  { weight: number; base: number; step: number; max: number }
> = {
  normal: {
    weight: 0,
    base: Z_INDEX.modalBase,
    step: Z_INDEX.modalStep,
    max: Z_INDEX.modalMax
  },
  aboveAssistant: {
    weight: 1,
    base: Z_INDEX.aboveAssistantModalBase,
    step: Z_INDEX.aboveAssistantModalStep,
    max: Z_INDEX.aboveAssistantModalMax
  }
};

function compareEntries(a: ModalStackEntry, b: ModalStackEntry): number {
  const tierDiff = TIER_CONFIG[a.tier].weight - TIER_CONFIG[b.tier].weight;
  if (tierDiff !== 0) return tierDiff;
  return a.openOrder - b.openOrder;
}

export interface ModalStackController {
  allocateId(): number;
  allocateOpenOrder(): number;
  register(
    id: number,
    options: { openOrder: number; tier?: ModalLayerTier }
  ): number;
  unregister(id: number): void;
  getZIndex(id: number): number | undefined;
  previewZIndex(tier?: ModalLayerTier): number;
  isTopModal(id: number): boolean;
  getTopModalId(): number | null;
  getTopModalZIndex(): number;
  getOverlayZIndexAboveModals(baseZIndex?: number): number;
  getOpenCount(): number;
  getSnapshot(): readonly Readonly<ModalStackEntry>[];
  subscribe(listener: () => void): () => void;
  reset(): void;
}

/**
 * Creates a monotonic LIFO modal stacking coordinator.
 *
 * Every opened modal receives a strictly higher z-index than all currently
 * open modals in its tier, regardless of mount order, DOM order, out-of-order
 * closes, or simultaneous parent+child mounts.
 */
export function createModalStack(): ModalStackController {
  let idCounter = 0;
  let openOrderCounter = 0;
  let entries: ModalStackEntry[] = [];
  const listeners = new Set<() => void>();

  function notify() {
    for (const listener of Array.from(listeners)) {
      listener();
    }
  }

  function nextZForTier(tier: ModalLayerTier): number {
    const config = TIER_CONFIG[tier];
    let maxZ = -1;
    for (const entry of entries) {
      if (entry.tier === tier && entry.zIndex > maxZ) {
        maxZ = entry.zIndex;
      }
    }
    if (maxZ < 0) return config.base;
    return Math.min(config.max, maxZ + config.step);
  }

  function enforceMonotonicTierZIndices(tier: ModalLayerTier) {
    const config = TIER_CONFIG[tier];
    let previousZ = -1;
    for (const entry of entries) {
      if (entry.tier !== tier) continue;
      if (previousZ < 0) {
        if (entry.zIndex < config.base) {
          entry.zIndex = config.base;
        }
        previousZ = entry.zIndex;
      } else if (entry.zIndex <= previousZ) {
        entry.zIndex = Math.min(config.max, previousZ + config.step);
        previousZ = entry.zIndex;
      } else {
        previousZ = entry.zIndex;
      }
    }
  }

  function allocateId(): number {
    return ++idCounter;
  }

  function allocateOpenOrder(): number {
    return ++openOrderCounter;
  }

  function register(
    id: number,
    {
      openOrder,
      tier = 'normal'
    }: { openOrder: number; tier?: ModalLayerTier }
  ): number {
    const existingIndex = entries.findIndex((entry) => entry.id === id);
    if (existingIndex !== -1) {
      const existing = entries[existingIndex];
      if (existing.openOrder === openOrder && existing.tier === tier) {
        return existing.zIndex;
      }
      entries.splice(existingIndex, 1);
    }

    const config = TIER_CONFIG[tier];
    const sameTierEntries = entries.filter((entry) => entry.tier === tier);
    const highestOpenOrderInTier =
      sameTierEntries.length > 0
        ? sameTierEntries[sameTierEntries.length - 1].openOrder
        : -1;

    let assignedZIndex: number;
    if (sameTierEntries.length === 0) {
      assignedZIndex = config.base;
    } else if (openOrder > highestOpenOrderInTier) {
      // Standard LIFO open: strictly above every already-open modal in tier.
      assignedZIndex = nextZForTier(tier);
    } else {
      // Simultaneous parent+child commit where a lower openOrder registered
      // after a higher openOrder (because React runs layout effects bottom-up).
      // Place it directly after its predecessor in openOrder and bump any
      // subsequent entries monotonically so parent < child is preserved.
      let predecessorZ = -1;
      for (const entry of sameTierEntries) {
        if (entry.openOrder < openOrder && entry.zIndex > predecessorZ) {
          predecessorZ = entry.zIndex;
        }
      }
      assignedZIndex =
        predecessorZ < 0
          ? config.base
          : Math.min(config.max, predecessorZ + config.step);
    }

    const newEntry: ModalStackEntry = {
      id,
      openOrder,
      tier,
      zIndex: assignedZIndex
    };
    entries.push(newEntry);
    entries.sort(compareEntries);
    enforceMonotonicTierZIndices(tier);
    notify();
    return newEntry.zIndex;
  }

  function unregister(id: number): void {
    const index = entries.findIndex((entry) => entry.id === id);
    if (index === -1) return;
    entries.splice(index, 1);
    notify();
  }

  function getZIndex(id: number): number | undefined {
    return entries.find((entry) => entry.id === id)?.zIndex;
  }

  function previewZIndex(tier: ModalLayerTier = 'normal'): number {
    return nextZForTier(tier);
  }

  function isTopModal(id: number): boolean {
    if (entries.length === 0) return false;
    return entries[entries.length - 1].id === id;
  }

  function getTopModalId(): number | null {
    if (entries.length === 0) return null;
    return entries[entries.length - 1].id;
  }

  function getTopModalZIndex(): number {
    if (entries.length === 0) return 0;
    return entries[entries.length - 1].zIndex;
  }

  function getOverlayZIndexAboveModals(
    baseZIndex: number = Z_INDEX.popover
  ): number {
    const topZ = getTopModalZIndex();
    if (topZ < baseZIndex) return baseZIndex;
    return Math.min(Z_INDEX.fatalRecoveryOverlay - 1, topZ + 1);
  }

  function getOpenCount(): number {
    return entries.length;
  }

  function getSnapshot(): readonly Readonly<ModalStackEntry>[] {
    return entries.map((entry) => ({ ...entry }));
  }

  function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  function reset(): void {
    idCounter = 0;
    openOrderCounter = 0;
    entries = [];
    notify();
  }

  return {
    allocateId,
    allocateOpenOrder,
    register,
    unregister,
    getZIndex,
    previewZIndex,
    isTopModal,
    getTopModalId,
    getTopModalZIndex,
    getOverlayZIndexAboveModals,
    getOpenCount,
    getSnapshot,
    subscribe,
    reset
  };
}

export const modalStack = createModalStack();

export function shouldUseModalBodyBottomBorder(padding: string): boolean {
  const trimmed = padding.trim();
  return (
    trimmed.length > 0 &&
    !trimmed.includes(' ') &&
    !/^0(?:\.0+)?(?:[a-z%]+)?$/i.test(trimmed)
  );
}
