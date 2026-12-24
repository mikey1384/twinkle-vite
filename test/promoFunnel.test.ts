import test from 'node:test';
import assert from 'node:assert/strict';
import { articles } from '../scripts/magazineArticles/index.mjs';
import { countReader } from '../scripts/magazineArticles/visit.mjs';
import { createPromoFunnel, PROMO_STORIES } from '../src/helpers/promoFunnel';
import { USER_ACTIVITY_INPUT_EVENT } from '../src/helpers/userActivity';

const site = 'https://www.twin-kle.com';
const story = `${site}/magazine/1/ko/grammarbles`;

function browser(store = new Map<string, string>()) {
  const sent: any[] = [];
  function open(href: string, referrer = '') {
    const win: any = new EventTarget();
    const document: any = new EventTarget();
    Object.assign(document, { referrer, visibilityState: 'visible' });
    Object.assign(win, {
      document,
      location: new URL(href),
      navigator: { webdriver: false },
      localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) },
      timers: [] as (() => void)[],
      setTimeout: (run: () => void) => win.timers.push(run),
      clearTimeout: (id: number) => id && (win.timers[id - 1] = () => {}),
      fetch: async (_url: string, init: any) => void sent.push(JSON.parse(init.body))
    });
    win.top = win.self = win;
    return win;
  }
  const app = (href: string, referrer: string, member = false, now?: () => number) => {
    const win = open(href, referrer);
    const funnel = createPromoFunnel(win, async (body) => void sent.push(JSON.parse(body)), now);
    funnel.arrive(member);
    return { win, ...funnel };
  };
  const read = (href: string, slug: string, door: string, referrer = '') => {
    const win = open(href, referrer);
    countReader(win, slug, door, 'api');
    return win;
  };
  return { open, app, read, sent, steps: () => sent.map((s) => s.step) };
}

test('every published story is counted, with the page its Play button opens', () => {
  assert.deepEqual(
    Object.fromEntries(articles.map((a: any) => [a.slug, a.play.split('?')[0]])),
    PROMO_STORIES
  );
});

test('a reader from Naver is followed through Ciel, sign-up, the tour and a game, once each', () => {
  const b = browser();
  const page = b.read(story, 'grammarbles', 'ko', 'https://m.search.naver.com/search?query=x');
  assert.deepEqual(b.sent, []);
  page.timers.forEach((run: () => void) => run());
  assert.deepEqual(b.sent, [{ story: 'grammarbles', door: 'ko', from: 'naver', step: 'read' }]);

  const app = b.app(`${site}/grammarbles?tour=grammarbles`, story);
  app.step('greeted', 'grammarbles');
  app.step('pick_ciel', 'grammarbles');
  app.step('pick_ciel', 'grammarbles');
  b.app(`${site}/grammarbles`, story, true);
  // sign-up can come after a reload, from an address without the tour
  const later = b.app(`${site}/`, '');
  later.event('sign_up');
  later.event('grammarbles_complete');
  later.event('grammarbles_complete');
  assert.deepEqual(b.steps(), ['read', 'arrive_guest', 'greeted', 'pick_ciel', 'sign_up', 'play']);
  assert.ok(b.sent.every((s) => s.door === 'ko' && s.from === 'naver' && Object.keys(s).length === 4));
  // a second look at the story is the same reader
  b.read(story, 'grammarbles', 'ko').timers.forEach((run: () => void) => run());
  assert.equal(b.sent.length, 6);
});

test('someone who never came from a story is not counted', () => {
  const b = browser();
  const app = b.app(`${site}/grammarbles`, `${site}/`);
  app.event('sign_up');
  app.event('login');
  app.event('grammarbles_complete');
  b.app(`${site}/chat/vocabulary?tour=constructor`, '').event('login');
  // reading alone is not arriving
  b.read(story, 'grammarbles', 'ko').timers.forEach((run: () => void) => run());
  app.event('sign_up');
  assert.deepEqual(b.steps(), ['read']);
});

test('a shared tour link counts without a story, and an account belongs to the latest arrival', () => {
  const b = browser();
  b.app(`${site}/grammarbles?tour=grammarbles`, '', false, () => 1000);
  const app = b.app(`${site}/chat/vocabulary?tour=word-battle`, '', false, () => 2000);
  app.event('login');
  assert.deepEqual(b.sent.at(-1), { story: 'word-battle', door: 'link', from: 'none', step: 'log_in' });
});

test('Alzebra counts as played at the first touch inside that game only', () => {
  const b = browser();
  const app = b.app(`${site}/app/2813`, `${site}/magazine/1/alzebra`, true);
  const touch = (buildId: number) =>
    app.win.dispatchEvent(new CustomEvent(USER_ACTIVITY_INPUT_EVENT, { detail: { buildId } }));
  touch(5);
  assert.deepEqual(b.steps(), ['arrive_member']);
  touch(2813);
  touch(2813);
  assert.deepEqual(b.steps(), ['arrive_member', 'play']);
});

test('robots, embeds, untrusted input and test sites are not readers', () => {
  const b = browser();
  const start = (change: (win: any) => void, href = story) => {
    const win = b.open(href);
    change(win);
    countReader(win, 'grammarbles', 'ko', 'api');
    win.dispatchEvent(new Event('pointerdown'));
    return win;
  };
  for (const win of [
    start((w) => (w.navigator.webdriver = true)),
    start((w) => (w.top = {})),
    start(() => {}, 'http://localhost:3000/magazine/1/ko/grammarbles')
  ])
    assert.equal(win.timers.length, 0);
  start(() => {});
  assert.deepEqual(b.sent, []);
});

test('the kind of site is all that is kept of where a reader came from', () => {
  for (const [referrer, from] of [
    ['https://www.google.co.kr/', 'google'],
    ['https://gemini.google.com/app', 'ai'],
    ['https://chatgpt.com/', 'ai'],
    ['https://www.bing.com/search?q=x', 'search'],
    ['https://notgoogle.com/', 'other'],
    [`${site}/magazine`, 'twinkle'],
    ['', 'none']
  ]) {
    const b = browser();
    b.read(story, 'grammarbles', 'ko', referrer).timers.forEach((run: () => void) => run());
    assert.equal(b.sent[0].from, from, referrer);
  }
});
