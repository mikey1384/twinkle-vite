import { useEffect, useRef } from 'react';
import { socket } from '~/constants/sockets/api';
import { useAppContext, useKeyContext } from '~/contexts';
import { useToast } from '~/contexts/Toast';
import {
  gainCursor,
  advanceGainCursor,
  describeGains,
  readGainClocks,
  type KarmaGainPage
} from '~/helpers/karmaGains';

export default function KarmaGainNotifications() {
  const userId = useAppContext((v) => Number(v.user.state.myState.userId || 0));
  const initial = useAppContext((v) => v.user.state.myState.karmaGainCursor);
  const balance = useKeyContext((v) => v.myState.karmaPoints);
  const load = useAppContext((v) => v.requestHelpers.loadKarmaGains);
  const showToast = useToast();
  const refresh = useRef<() => void>(() => {});

  useEffect(() => {
    if (!userId) return;
    let active = true;
    let busy = false;
    let pending = false;
    let after = gainCursor(userId);
    if (
      after === undefined &&
      typeof initial === 'number' &&
      Number.isSafeInteger(initial) &&
      initial >= 0
    ) {
      advanceGainCursor(userId, initial);
      after = initial;
    }

    // Socket events and balance changes are hints. Only the member's
    // ledger can establish a gain or a poster reward. Opening the site, waking
    // the phone and reconnecting catch the cursor up through every page, but
    // only a gain from the last moments earns a banner (describeGains).
    async function sync() {
      if (!active || document.hidden) return;
      if (busy) {
        pending = true;
        return;
      }
      busy = true;
      try {
        do {
          pending = false;
          const stored = gainCursor(userId);
          if (stored !== undefined) after = Math.max(after ?? 0, stored);
          const askedAt = readGainClocks();
          const page: KarmaGainPage = await load(after);
          if (
            !active ||
            !page ||
            page.userId !== userId ||
            !Number.isSafeInteger(page.cursor) ||
            page.cursor < (after ?? 0) ||
            !Array.isArray(page.gains) ||
            !Array.isArray(page.unlocks) ||
            !Number.isFinite(page.karmaPoints)
          )
            return;
          if (after === undefined) {
            advanceGainCursor(userId, page.cursor);
          } else if (page.cursor > after) {
            const received = { ...page, askedAt };
            if (describeGains(received, after)) {
              showToast({
                kind: 'karma',
                ownerUserId: userId,
                page: received,
                linkTo: '/settings'
              });
            } else if (gainCursor(userId) === after) {
              // Do not acknowledge receipts waiting behind another toast.
              advanceGainCursor(userId, page.cursor);
            }
            pending ||= page.hasMore;
          }
          after = page.cursor;
        } while (active && pending && !document.hidden);
      } catch {
        // Keep the previous cursor. The next hint or foreground event retries.
      } finally {
        busy = false;
      }
    }
    refresh.current = sync;
    socket.on('karma_points_updated', sync);
    socket.on('connect', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      active = false;
      refresh.current = () => {};
      socket.off('karma_points_updated', sync);
      socket.off('connect', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [initial, load, showToast, userId]);

  useEffect(() => {
    refresh.current();
  }, [balance, initial, load, showToast, userId]);
  return null;
}
