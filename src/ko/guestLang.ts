import { useEffect } from 'react';
import { savedUiLang, saveUiLang, uiLang, type UiLang } from './index';

// Someone who isn't logged in (Mikey, 2027-01-02: "it should be nuanced").
// On a device set to Korean, what explains Twinkle and the log-in window say
// Korean first with English under it, and the community itself stays English:
// that phone can be a parent's or a student's. Where they are is never looked
// up. Their own pick turns the whole site, stays on this device, and ends where
// an account begins: from there useUiLang decides.
const PICK = 'twinkle-ui-lang:guest';

export type GuestLead = 'ko' | 'both' | 'en';

/** `languages` is the device's list; only its first choice speaks for it. */
export function guestLeadFor(
  site: UiLang,
  pick: string | null,
  languages: readonly string[]
): GuestLead {
  if (site === 'ko') return 'ko';
  return pick !== 'en' && /^ko\b/i.test(languages[0] || '') ? 'both' : 'en';
}

function guestPick(): UiLang | null {
  try {
    const pick = window.localStorage.getItem(PICK);
    return pick === 'ko' || pick === 'en' ? pick : null;
  } catch {
    return null;
  }
}

export const guestLead: GuestLead =
  typeof window === 'undefined'
    ? 'en'
    : guestLeadFor(
        uiLang,
        guestPick(),
        navigator.languages?.length ? navigator.languages : [navigator.language]
      );

/** Brings their pick back after someone else logged out on this device. */
export function useGuestUiLang(signedOut: boolean) {
  useEffect(() => {
    const pick = signedOut && guestPick();
    if (!pick || pick === (savedUiLang() || 'en')) return;
    if (saveUiLang(pick)) window.location.reload();
  }, [signedOut]);
}

export function pickGuestUiLang(lang: UiLang) {
  try {
    window.localStorage.setItem(PICK, lang);
  } catch {
    return;
  }
  if (saveUiLang(lang)) window.location.reload();
}

/** For a title or a label that can only be plain words. */
export const guestText = (en: string, ko: string) => inLead(guestLead, en, ko);

export const inLead = (lead: GuestLead, en: string, ko: string) =>
  lead === 'en' ? en : lead === 'ko' || !ko ? ko : `${ko} · ${en.trim()}`;
