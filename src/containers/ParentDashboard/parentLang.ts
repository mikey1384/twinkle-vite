import type { ParentLang } from './copy';

/** The language every page for parents opens in. */
export function saveParentLang(lang: ParentLang) {
  try {
    window.localStorage.setItem('twinkle-guardian-lang', lang);
  } catch {
    // ignore storage errors
  }
}

export function detectSavedParentLang(): ParentLang {
  try {
    const saved = window.localStorage.getItem('twinkle-guardian-lang');
    if (saved === 'en' || saved === 'ko') return saved;
  } catch {
    // ignore storage errors
  }
  // never by the browser's language: many Korean parents' is English
  return 'ko';
}
