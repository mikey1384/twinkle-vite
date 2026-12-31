import { useCallback, useEffect, useRef, useState } from 'react';
import { socket } from '~/constants/sockets/api';
import { useAppContext } from '~/contexts';
import type { ProjectChannelMessage } from './types';

type Card = NonNullable<ProjectChannelMessage['branchSuggestion']>;

const WORKING_REFRESH_MS = 6000;

// The card from chat, or a newer look at it. Live updates are the usual way it
// changes; this catches one that was missed, so a card can't stay stuck.
export default function useSuggestionCard<T extends Card | null | undefined>(
  suggestion: T,
  messageId: number
): { card: T | Card; refresh: () => Promise<void> } {
  const load = useAppContext((v) => v.requestHelpers.loadBuildSuggestionCard);
  const [newer, setNewer] = useState<{ over: string; card: Card } | null>(null);
  // A look only stands until chat brings another card.
  const over = JSON.stringify(suggestion || null);
  const latest = useRef({ suggestion, over });
  latest.current = { suggestion, over };
  const asked = useRef(0);
  const card = newer && newer.over === over ? newer.card : suggestion;

  const refresh = useCallback(async () => {
    const { suggestion: current, over: startedOver } = latest.current;
    if (!current || !messageId) return;
    const turn = ++asked.current;
    try {
      const result = await load({
        buildId: current.rootBuildId,
        contributionBuildId: current.branchBuildId,
        messageId
      });
      if (
        result?.card &&
        turn === asked.current &&
        latest.current.over === startedOver
      )
        setNewer({ over: startedOver, card: result.card });
    } catch {
      // Offline, or gone: the next look or live update tells.
    }
  }, [load, messageId]);

  const isWorking = card?.accept?.state === 'working';
  useEffect(() => {
    if (!isWorking) return;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, WORKING_REFRESH_MS);
    return () => clearInterval(timer);
  }, [isWorking, refresh]);

  const canChange = card?.status === 'open' && Boolean(card.canAccept);
  useEffect(() => {
    if (!canChange) return;
    function look() {
      if (document.visibilityState === 'visible') void refresh();
    }
    // Coming back to a chat shows the card as it was cached.
    look();
    socket.on('connect', look);
    document.addEventListener('visibilitychange', look);
    return () => {
      socket.off('connect', look);
      document.removeEventListener('visibilitychange', look);
    };
  }, [canChange, refresh]);

  return { card, refresh };
}
