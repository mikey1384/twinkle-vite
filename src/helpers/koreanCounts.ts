import { useEffect } from 'react';
import { guestLead } from '~/ko/guestLang';
import { reportFeatureHealth } from '~/helpers/featureHealthBeacon';

// Do teachers and parents use the Korean site and the guide? Read by the daily
// run (Mikey, 2027-01-02). Counts only: teacher, parent, student or Mikey, never
// which account, and never what they read.
export type KoreanStep =
  | 'day_ko'
  | 'day_en'
  | 'to_korean'
  | 'to_english'
  | 'post_korean'
  | 'post_original'
  | 'post_failed';
type GuestStep =
  | 'card_seen'
  | 'card_join'
  | 'card_guide'
  | 'opened'
  | 'guide_join'
  | 'to_korean'
  | 'to_english';

let who = '';
export function readerKind(
  userId: number,
  userType?: string | null,
  limitedAccountKind?: string | null
) {
  // both of Mikey's accounts, so his own looks are never taken for a teacher's
  if (userId === 5 || userId === 263) return 'mikey';
  if (userType === 'supermod') return 'teacher';
  return limitedAccountKind === 'parent' ? 'parent' : 'student';
}

/** One count a day for each teacher's or parent's browser, in which language. */
export function useKoreanDay(
  known: boolean,
  userId: number,
  lang: 'ko' | 'en',
  userType?: string | null,
  limitedAccountKind?: string | null
) {
  useEffect(() => {
    who =
      known && userId ? readerKind(userId, userType, limitedAccountKind) : '';
    if (!who || who === 'student') return;
    // a page that is about to load again in the other language is not a day
    const timer = setTimeout(() => {
      if (oncePerDay(`${userId}:${lang}`)) countKorean(`day_${lang}`);
    }, 5000);
    return () => clearTimeout(timer);
  }, [known, lang, limitedAccountKind, userId, userType]);
}

/** `about` keeps two different posts tapped within a minute apart; never sent. */
export function countKorean(step: KoreanStep, about?: string) {
  if (!who) return;
  reportFeatureHealth({
    feature: 'korean_site',
    outcome: step,
    detail: who,
    attemptKey: about
  });
}

export function countGuide(step: 'opened' | 'show_me') {
  if (!who) return;
  reportFeatureHealth({ feature: 'guide', outcome: step, detail: who });
}

/** Someone not logged in. Once a day for each step, and only which step it was. */
export function countGuest(step: GuestStep) {
  // the card in Korean first is counted apart from the English one
  const name =
    step.startsWith('card_') && guestLead !== 'en' ? `${step}_ko` : step;
  try {
    if (
      window.location.origin !== 'https://www.twin-kle.com' ||
      navigator.webdriver ||
      window.top !== window.self ||
      window.localStorage.getItem('twinkle-analytics-opt-out') === '1' ||
      !oncePerDay(`guest:${name}`)
    )
      return;
    const api = import.meta.env?.VITE_URL || 'https://api.twinkle.network';
    void fetch(`${api}/telemetry/promo`, {
      method: 'POST',
      keepalive: true,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      body: JSON.stringify({ guest: name })
    }).catch(() => {});
  } catch {
    // counting never gets in the way
  }
}

const KEY = 'twinkle-korean-counts';
function oncePerDay(name: string) {
  try {
    const day = new Date().toDateString();
    const kept = JSON.parse(window.localStorage.getItem(KEY) || '{}');
    const names: string[] = kept.day === day ? kept.names : [];
    if (names.includes(name)) return false;
    window.localStorage.setItem(
      KEY,
      JSON.stringify({ day, names: [...names, name] })
    );
    return true;
  } catch {
    return false;
  }
}
