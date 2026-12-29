import { getStoredItem, removeStoredItem, setStoredItem } from '~/helpers/userDataHelpers';

// Which promo brought this visitor, kept until they make an account: what it
// showed is open for them from the start (Mikey, 2026-12-24). The server owns
// the list of names and what each one opens; an unknown name opens nothing.
const KEY = 'promo-arrival';
// an under-14's parent can take days to approve
const KEEP_MS = 30 * 24 * 60 * 60 * 1000;
const NAME = /^[a-z][a-z-]{1,23}$/;

export function promoIn(href: string, referrer = '') {
  const url = parse(href);
  if (!url) return '';
  // a topic tour's link, a printed or PDF magazine link, a page the magazine opens
  const name =
    url.searchParams.get('tour') ||
    /^#tw-world=1\.([a-z-]+)\./.exec(url.hash)?.[1] ||
    storyIn(url) ||
    storyIn(parse(referrer), url.origin);
  return name && NAME.test(name) ? name : '';
}

export function rememberPromo(href = window.location.href, referrer = document.referrer) {
  const promo = promoIn(href, referrer);
  if (promo) savePromo(promo);
}

// The magazine's own reader, by the page its button opens
const MAGAZINE_PAGES: Record<string, string> = {
  '/build': 'build',
  '/build/community/recent': 'build',
  '/app/2813': 'alzebra',
  '/grammarbles': 'grammarbles',
  '/chat/vocabulary': 'words',
  '/ai-cards': 'ai-cards'
};

export function magazinePromo(target: string, origin: string) {
  const url = new URL(target, origin);
  return promoIn(url.href) || MAGAZINE_PAGES[url.pathname.replace(/(.)\/$/, '$1')] || '';
}

export function rememberMagazineLaunch(target: string) {
  const promo = magazinePromo(target, window.location.origin);
  if (promo) savePromo(promo);
}

export function readPromoArrival(now = Date.now()) {
  try {
    const saved = JSON.parse(getStoredItem(KEY) || 'null');
    return saved?.expires > now && NAME.test(saved.promo) ? String(saved.promo) : undefined;
  } catch {
    return undefined;
  }
}

export const clearPromoArrival = () => removeStoredItem(KEY);

function savePromo(promo: string) {
  setStoredItem(KEY, JSON.stringify({ promo, expires: Date.now() + KEEP_MS }));
}

// /magazine/1/word-battle, /magazine/1/ko/word-battle
function storyIn(url: URL | null, origin?: string) {
  if (!url || (origin && url.origin !== origin)) return '';
  return /^\/magazine\/\d+\/(?:ko\/)?(?!ko\/?$)([a-z-]+)\/?$/.exec(url.pathname)?.[1] || '';
}

function parse(href: string) {
  try {
    return new URL(href);
  } catch {
    return null;
  }
}
