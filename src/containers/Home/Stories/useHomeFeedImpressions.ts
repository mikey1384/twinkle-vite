import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useAppContext, useKeyContext } from '~/contexts';
import { createHomeFeedImpressions } from '~/helpers/homeFeedImpressions';
import { getStoredItem } from '~/helpers/userDataHelpers';

export function useHomeFeedImpressions() {
  const record = useAppContext((v) => v.requestHelpers.recordFeedImpressions);
  const checkUserChange = useKeyContext((v) => v.helpers.checkUserChange);
  const viewer = useKeyContext((v) => v.homeFeedImpressionSession);
  const cards = useRef(new Set<HTMLDivElement>());
  const observer = useRef<IntersectionObserver | null>(null);
  const tracker = useMemo(() => {
    const userId = viewer?.userId;
    if (!userId) return null;
    return createHomeFeedImpressions<Element>(viewer.sentOrQueued, (ids) => {
      // Cleanup can run after a logout or a switch in another tab.
      const storedId = getStoredItem('userId');
      if (checkUserChange(userId) || (storedId && Number(storedId) !== userId)) {
        return;
      }
      // false keeps the ids queued for a retry (see createHomeFeedImpressions)
      return Promise.resolve(record(ids, viewer.authHeader)).catch(() => false);
    });
  }, [viewer, checkUserChange, record]);

  const observeCard = useCallback((card: HTMLDivElement | null) => {
    if (!card?.dataset.homeFeedId || !tracker) return;
    cards.current.add(card);
    observer.current?.observe(card);
    return () => {
      cards.current.delete(card);
      observer.current?.unobserve(card);
      tracker.cancelDwell(card);
    };
  }, [tracker]);

  useEffect(() => {
    if (!tracker) return;
    const pause = () => {
      observer.current?.disconnect();
      observer.current = null;
      tracker.pause();
    };
    const resume = () => {
      if (
        document.visibilityState === 'hidden' ||
        observer.current ||
        typeof IntersectionObserver === 'undefined'
      ) return;
      const next = new IntersectionObserver(
        (entries) => {
          if (next !== observer.current || document.visibilityState === 'hidden') return;
          for (const entry of entries) {
            const card = entry.target as HTMLDivElement;
            if (!cards.current.has(card)) continue;
            if (
              entry.isIntersecting &&
              entry.intersectionRatio >= 0.5 &&
              entry.intersectionRect.height > 0 &&
              entry.intersectionRect.width > 0
            ) {
              tracker.startDwell(card, Number(card.dataset.homeFeedId));
            } else {
              tracker.cancelDwell(card);
            }
          }
        },
        { threshold: 0.5 }
      );
      observer.current = next;
      for (const card of cards.current) next.observe(card);
    };
    function handleVisibility() {
      if (document.visibilityState === 'hidden') pause();
      else resume();
    }
    resume();
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', pause);
    window.addEventListener('pageshow', resume);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', pause);
      window.removeEventListener('pageshow', resume);
      pause();
    };
  }, [tracker]);

  // Awaited by Home's Refresh: buffered views reach the server first.
  const flushImpressions = useCallback(async () => {
    await tracker?.flushNow();
  }, [tracker]);

  return { observeCard, markFeedSeen: tracker?.markFeedSeen, flushImpressions };
}
