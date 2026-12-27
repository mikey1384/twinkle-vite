import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppContext } from '~/contexts';

export interface ChildLimitNow {
  connected: boolean;
  decides: boolean;
  state: {
    phase: 'open' | 'soon' | 'finishing' | 'stopped';
    reason: 'time' | 'bedtime' | null;
    // in seconds
    closesAt: number | null;
    opensAt: number | null;
  };
  limits: Array<{
    linkId: number;
    parentName: string;
    limit: { dailyMinutes: number | null; bedtimeStart: number | null; bedtimeEnd: number | null };
    answer: '' | 'yes' | 'no';
    on: boolean;
  }>;
}

const EACH = 60_000;

// A child with a parent here tells the server each minute that this page is
// being looked at, and hears how long is left (server: services/childLimits.ts).
// Everyone else asks once.
export function useChildLimit(userId: number | null) {
  const count = useAppContext((v) => v.requestHelpers.countMyTime);
  const [now, setNow] = useState<ChildLimitNow | null>(null);
  const turn = useRef(0);

  const check = useCallback(async () => {
    const mine = ++turn.current;
    try {
      const next = await count();
      if (mine === turn.current) setNow(next);
    } catch {
      // the next minute asks again
    }
  }, [count]);

  useEffect(() => {
    turn.current++;
    setNow(null);
    if (userId) void check();
  }, [userId, check]);

  const connected = Boolean(userId && now?.connected);
  useEffect(() => {
    if (!connected) return;
    const look = () => {
      if (!document.hidden) void check();
    };
    const timer = window.setInterval(look, EACH);
    document.addEventListener('visibilitychange', look);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', look);
    };
  }, [connected, check]);

  return userId ? now : null;
}
