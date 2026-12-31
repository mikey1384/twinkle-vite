import { useEffect, useState } from 'react';
import { useAppContext } from '~/contexts';
import { readChildTime, type ChildLimitNow } from '~/helpers/childLimitResponse';
export type { ChildLimitNow } from '~/helpers/childLimitResponse';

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

  useEffect(() => {
    // Cleanup invalidates any response belonging to this account.
    let turn = 0;
    setState(null);
    if (!userId) return;
    // a question that failed is asked again, whoever this is
    let asking = true;
    const look = async () => {
      if (document.hidden) return;
      const mine = ++turn;
      try {
        const response = await count();
        if (mine !== turn) return;
        // Reject incomplete replies before changing either the last good limits
        // or the decision to poll again. A bad refresh must not lift a stop.
        const next = readChildTime(response);
        asking = next?.connected ?? false;
        setState(next ? { userId, now: next } : null);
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
      turn++;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', again);
      window.removeEventListener(CHANGED, changed);
    };
  }, [userId, count]);

  return userId && state?.userId === userId ? state.now : null;
}
