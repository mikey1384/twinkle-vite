import { createElement, Fragment, type ReactNode } from 'react';

// The interface in Korean for supermods (Mikey, 2027-01-02). The build wraps our
// own words in ko() (scripts/ko/plugin.mjs); what members write never passes
// through here. The language is read once, as the page loads, so switching it
// loads the page again. Words without Korean stay in English.
const KEY = 'twinkle-ui-lang';
export type UiLang = 'ko' | 'en';

declare global {
  interface Window {
    __twinkleKo?: Record<string, string>;
  }
}

const phrases = typeof window === 'undefined' ? undefined : window.__twinkleKo;
export const uiLang: UiLang = phrases ? 'ko' : 'en';

/** `place` ("MainNavs/index.tsx|Build") is where one word needs other Korean. */
export function ko(text: string, place?: string): string {
  if (!phrases) return text;
  const find = (key?: string) =>
    (key && Object.hasOwn(phrases, key) && phrases[key]) || '';
  const exact = find(place) || find(text);
  const korean = exact || find(text.replace(/\s+/g, ' ').trim());
  if (!korean) return text;
  if (korean !== korean.trim()) return korean;
  // ' your pick' keeps the space that stands between it and a name
  const [before] = text.match(/^\s*/)!;
  const [after] = text.match(/\s*$/)!;
  return before + korean + after;
}

/** Whether a label says this, in either language. */
export function koIs(label: unknown, text: string): boolean {
  return label === text || label === ko(text);
}

// A sentence with gaps: "{0} sent you {1} coins". Korean may move a gap or leave
// one out (a plural "s").
export function koMix(text: string, ...gaps: ReactNode[]): ReactNode {
  const parts = ko(text).split(/\{(\d+)\}/);
  return createElement(
    Fragment,
    null,
    ...parts.map((part, i) => (i % 2 ? gaps[Number(part)] : part))
  );
}

export function koFill(text: string, ...gaps: unknown[]): string {
  return ko(text).replace(/\{(\d+)\}/g, (_, n) => String(gaps[Number(n)]));
}

/** For dates people read: toLocaleDateString(koLocale('en-US'), …). */
export const koLocale = (locale: string) => (phrases ? 'ko-KR' : locale);

export function savedUiLang(): UiLang | null {
  try {
    const saved = window.localStorage.getItem(KEY);
    return saved === 'ko' || saved === 'en' ? saved : null;
  } catch {
    return null;
  }
}

/** Returns false where nothing can be saved, so the page is not loaded again. */
export function saveUiLang(lang: UiLang | null): boolean {
  try {
    if (lang) window.localStorage.setItem(KEY, lang);
    else window.localStorage.removeItem(KEY);
    return savedUiLang() === lang;
  } catch {
    return false;
  }
}
