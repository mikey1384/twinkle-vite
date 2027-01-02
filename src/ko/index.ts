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

// "{0} Users..." with "Searching" or "Loading" in the gap. Only the words listed
// for that sentence ("{0} Users...|Loading") turn Korean, so a name or a title
// stays as it was written.
function koPart<T>(sentence: string, gap: T): T | string {
  if (!phrases || typeof gap !== 'string' || !gap.trim()) return gap;
  const place = `${sentence}|${gap}`.replace(/\s+/g, ' ').trim();
  const key = place.replace(/ ?\| ?/g, '|');
  return Object.hasOwn(phrases, key) ? ko(gap, key) : gap;
}

// A sentence with gaps: "{0} sent you {1} coins". Korean may move a gap or leave
// one out (a plural "s").
export function koMix(text: string, ...gaps: ReactNode[]): ReactNode {
  gaps = gaps.map((gap) => koPart(text, gap));
  const parts = forBots(ko(text), gaps).split(/\{(\d+)\}/);
  return createElement(
    Fragment,
    null,
    ...parts.map((part, i) => (i % 2 ? gaps[Number(part)] : part))
  );
}

export function koFill(text: string, ...gaps: unknown[]): string {
  return fill(text, ko(text), gaps);
}

/** A part chosen inside a sentence; `place` is "the sentence|the part". */
export function koFillIn(
  place: string,
  text: string,
  ...gaps: unknown[]
): string {
  return fill(place, ko(text, place), gaps);
}

function fill(sentence: string, korean: string, gaps: unknown[]): string {
  gaps = gaps.map((gap) => koPart(sentence, gap));
  return forBots(korean, gaps).replace(/\{(\d+)\}/g, (_, n) =>
    String(gaps[Number(n)])
  );
}

// People are 님, our bots are not (Mikey, 2027-01-02), and without it the
// particle follows how the name sounds: "{0}님이" is "Zero가" and "Ciel이".
const BOTS: Record<string, [string, string]> = {
  Zero: ['가는를와', '로'],
  Ciel: ['이은을과', '로'],
  Lumine: ['가는를와', '로']
};
function botName(gap: any): string {
  const name =
    typeof gap === 'string'
      ? gap
      : gap?.props?.user?.username ||
        gap?.props?.username ||
        gap?.props?.label ||
        gap?.props?.children;
  if (typeof name === 'string') {
    const plain = name.trim().replace(/^@/, '');
    return Object.hasOwn(BOTS, plain) ? plain : '';
  }
  return gap?.props && name && !Array.isArray(name) ? botName(name) : '';
}
export function forBots(korean: string, gaps: unknown[]): string {
  return korean.replace(
    /\{(\d+)\}\s?님(으로|[이은을과])?/g,
    (all, n, particle = '') => {
      const bot = botName(gaps[Number(n)]);
      if (!bot) return all;
      const [four, toward] = BOTS[bot];
      return `{${n}}${
        particle === '으로'
          ? toward
          : particle
            ? four['이은을과'.indexOf(particle)]
            : ''
      }`;
    }
  );
}

/** 님 after a person's name, and nothing after a bot's. */
export const nim = (username?: string | null, particle = '') =>
  forBots(`{0}님${particle}`, [username || '']).slice(3);

// Our sentences reach the screen in more ways than the build can follow, so
// src/jsx asks here too: only a whole sentence of ours, word for word. Short
// labels stay out, because a member may have written the same word.
const sentences = phrases && new Map<string, string>();
if (phrases && sentences) {
  for (const [text, korean] of Object.entries(phrases)) {
    if (
      korean &&
      text.length > 13 &&
      text.split(' ').length > 2 &&
      !/\{\d+\}|\.tsx\|/.test(text)
    ) {
      sentences.set(text, korean);
    }
  }
}
export function koSentence(text: string): string {
  return (text.length > 13 && sentences?.get(text.trim())) || text;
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
