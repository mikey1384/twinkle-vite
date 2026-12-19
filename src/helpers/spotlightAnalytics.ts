import { countBand } from './analyticsEvents';

const PAGEHIDE_RECENT_HIDE_GRACE_MS = 2000;

export function shouldEmitSpotlightLeave({
  isRecentlyActive,
  isVisible,
  isPageHide = false,
  hiddenForMs = 0
}: {
  isRecentlyActive: boolean;
  isVisible: boolean;
  isPageHide?: boolean;
  hiddenForMs?: number;
}) {
  if (!isRecentlyActive) return false;
  if (!isPageHide) return isVisible;
  if (!isVisible && hiddenForMs > PAGEHIDE_RECENT_HIDE_GRACE_MS) return false;
  return true;
}

export function spotlightVisit() {
  let exposed = false;
  let summarized = false;
  let nextCount = 0;
  const positions = new Set<number>();
  let selection: 'initial' | 'manual' | 'auto' = 'initial';
  return {
    expose(position: number) {
      if (exposed) return false;
      positions.add(position);
      exposed = true;
      return true;
    },
    move(kind: 'next' | 'previous' | 'auto', position: number) {
      selection = kind === 'auto' ? 'auto' : 'manual';
      if (!exposed || summarized || kind === 'auto') return;
      if (kind === 'next') nextCount++;
      positions.add(position);
    },
    selection: () => selection,
    finish(exit_kind: 'open' | 'leave') {
      if (!exposed || summarized) return null;
      summarized = true;
      return {
        manual_next_band: countBand(nextCount),
        max_manual_depth_band: countBand(positions.size),
        exit_kind
      } as const;
    }
  };
}
