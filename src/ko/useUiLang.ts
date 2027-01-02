import { useEffect } from 'react';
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
  userId: number,
  userType?: string | null,
  limitedAccountKind?: string | null
) {
  useEffect(() => {
    if (!userId) return;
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
  }, [limitedAccountKind, userId, userType]);
}

export function switchUiLang(userId: number) {
  const next: UiLang = uiLang === 'ko' ? 'en' : 'ko';
  try {
    window.localStorage.setItem(choiceKey(userId), next);
  } catch {
    return;
  }
  if (saveUiLang(next)) window.location.reload();
}

// each in its own language, so it reads to whoever needs it
export const switchUiLangLabel =
  uiLang === 'ko' ? 'English' : '한국어로 보기';
