import { useEffect, useRef, useState } from 'react';
import { useAppContext } from '~/contexts';

export interface ChildLimitNow {
  connected: boolean;
  decides: boolean;
  state: {
    phase: 'open' | 'soon' | 'finishing' | 'stopped';
    reason: 'time' | 'bedtime' | 'pause' | null;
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
  settings?: Array<{
    linkId: number;
    parentName: string;
    kind: 'chat' | 'pause';
    value: 'friends' | 'off' | 'on';
    answer: '' | 'yes' | 'no';
    on: boolean;
  }>;
  // the chat rule that counts now
  chat?: '' | 'friends' | 'off';
}

const EACH = 60_000;
const CHANGED = 'child-limit-changed';

/** A parent was connected, or a teen said yes or no: look again now. */
export function childLimitChanged() {
  window.dispatchEvent(new Event(CHANGED));
}

/** When Twinkle closes or opens, on this device's clock. */
export function limitTime(seconds: number, lang: 'en' | 'ko' = 'en') {
  const time = new Date(seconds * 1000);
  if (!time.getHours() && !time.getMinutes()) return lang === 'ko' ? '자정' : 'midnight';
  return time.toLocaleTimeString(lang === 'ko' ? 'ko-KR' : 'en-US', { hour: 'numeric', minute: '2-digit' });
}

// A child with a parent here tells the server each minute that this page is
// being looked at, and hears how long is left (server: services/childLimits.ts).
// Everyone else asks once.
export function useChildLimit(userId: number | null) {
  const count = useAppContext((v) => v.requestHelpers.countMyTime);
  // whose it is comes with it: never shown to the next member who signs in
  const [state, setState] = useState<{ userId: number; now: ChildLimitNow } | null>(null);
  const turn = useRef(0);

  useEffect(() => {
    turn.current++;
    setState(null);
    if (!userId) return;
    // a question that failed is asked again, whoever this is
    let asking = true;
    const look = async () => {
      if (document.hidden) return;
      const mine = ++turn.current;
      try {
        const next: ChildLimitNow = await count();
        if (mine !== turn.current) return;
        asking = next.connected;
        setState({ userId, now: next });
      } catch {
        // the next minute asks again
      }
    };
    const again = () => {
      if (asking) void look();
    };
    const changed = () => {
      asking = true;
      void look();
    };
    void look();
    const timer = window.setInterval(again, EACH);
    document.addEventListener('visibilitychange', again);
    window.addEventListener(CHANGED, changed);
    return () => {
      turn.current++;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', again);
      window.removeEventListener(CHANGED, changed);
    };
  }, [userId, count]);

  return userId && state?.userId === userId ? state.now : null;
}
