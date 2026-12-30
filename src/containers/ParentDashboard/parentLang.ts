import type { ParentLang } from './copy';

let chosen: ParentLang | null = null;

/** Picked during this visit, here or on the sign-up form. */
export const chosenParentLang = () => chosen;

/** The language every page for parents opens in. */
export function saveParentLang(lang: ParentLang) {
  chosen = lang;
  try {
    window.localStorage.setItem('twinkle-guardian-lang', lang);
  } catch {
    // ignore storage errors
  }
}

export function detectSavedParentLang(): ParentLang {
  // also where storage is blocked
  if (chosen) return chosen;
  // our emails link in the language they were written in
  const linked = new URLSearchParams(window.location.search).get('lang');
  if (linked === 'en' || linked === 'ko') return linked;
  try {
    const saved = window.localStorage.getItem('twinkle-guardian-lang');
    if (saved === 'en' || saved === 'ko') return saved;
  } catch {
    // ignore storage errors
  }
  // never by the browser's language: many Korean parents' is English
  return 'ko';
}
