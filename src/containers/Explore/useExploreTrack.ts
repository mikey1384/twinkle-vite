import { useLayoutEffect, useRef } from 'react';
import { useExploreContext, useKeyContext } from '~/contexts';

// Save each independent rail before React removes its DOM. Avoid re-rendering
// the Explore tree for every pixel during a swipe.
export default function useExploreTrack(key: string, selector?: string) {
  const ref = useRef<HTMLDivElement | null>(null);
  const viewerId = Number(useKeyContext((v) => v.myState.userId) || 0);
  const left = useExploreContext((v) =>
    v.state.tracks?.viewerId === viewerId
      ? v.state.tracks.offsets[key]
      : undefined
  );
  const save = useExploreContext((v) => v.actions.onSaveExploreTrack);

  useLayoutEffect(() => {
    const track = selector
      ? ref.current?.querySelector<HTMLElement>(selector)
      : ref.current;
    if (!track) return;
    if (left != null) track.scrollLeft = left;
    else if (selector) {
      const active = track.querySelector<HTMLElement>('[aria-current="page"]');
      if (active) {
        const box = track.getBoundingClientRect();
        const item = active.getBoundingClientRect();
        track.scrollLeft +=
          Math.min(0, item.left - box.left) +
          Math.max(0, item.right - box.right);
      }
    } else track.scrollLeft = 0;
    return () => {
      if (track.scrollLeft !== (left ?? 0))
        save(viewerId, key, track.scrollLeft);
    };
    // Restore only when entering this rail, never while scrolling it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewerId, key, selector]);
  return ref;
}
