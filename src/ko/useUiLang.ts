import { useEffect } from 'react';
import { countKorean } from '~/helpers/koreanCounts';
import { savedUiLang, saveUiLang, uiLang, type UiLang } from './index';

// Korean by itself for supermods and parents, unless they picked English
// (Mikey, 2027-01-02). The pick is kept per account, so a child who logs in on
// the same computer gets English back.
const choiceKey = (userId: number) => `twinkle-ui-lang:${userId}`;

export function readsKorean(
  userType?: string | null,
  limitedAccountKind?: string | null
) {
  return userType === 'supermod' || limitedAccountKind === 'parent';
}

export function wantedUiLang(
  choice: string | null,
  korean: boolean
): UiLang {
  return choice === 'ko' || choice === 'en' ? choice : korean ? 'ko' : 'en';
}

export function useUiLang(
  // the session has answered: before that the page knows who is here but not
  // that they are a supermod, and would turn Korean off and on again, loading
  // the page each time (2027-01-02)
  known: boolean,
  userId: number,
  userType?: string | null,
  limitedAccountKind?: string | null
) {
  useEffect(() => {
    if (!known || !userId) return;
    let choice: string | null = null;
    try {
      choice = window.localStorage.getItem(choiceKey(userId));
    } catch {
      return;
    }
    const wanted = wantedUiLang(
      choice,
      readsKorean(userType, limitedAccountKind)
    );
    // compares with what is saved, not what is on screen: if the Korean failed
    // to load, loading again and again would not help
    if (wanted === (savedUiLang() || 'en')) return;
    if (saveUiLang(wanted)) window.location.reload();
  }, [known, limitedAccountKind, userId, userType]);
}

export function switchUiLang(userId: number) {
  const next: UiLang = uiLang === 'ko' ? 'en' : 'ko';
  try {
    window.localStorage.setItem(choiceKey(userId), next);
  } catch {
    return;
  }
  countKorean(next === 'ko' ? 'to_korean' : 'to_english');
  if (saveUiLang(next)) window.location.reload();
}
