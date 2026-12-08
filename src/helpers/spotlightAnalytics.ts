import { countBand } from './analyticsEvents';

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
