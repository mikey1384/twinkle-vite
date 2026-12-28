import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { build, stop } from 'esbuild';

const require = createRequire(import.meta.url);
const { chromium } = require(
  process.env.PLAYWRIGHT_MODULE || '/Users/mikey/.npm-packages/lib/node_modules/playwright'
);
const repo = fileURLToPath(new URL('..', import.meta.url));

async function bundleCarousel() {
  const stubs = {
    '~/contexts': `
      export const useKeyContext = select => select({myState: {userId: window.viewer}});
      export const useAppContext = select => select({
        requestHelpers: window.requests,
        user: {actions: {onOpenSigninModal: () => window.events.push('signin')}}
      });
      export const useChatContext = select => select({actions: {
        onSetWordleModalShown: () => {
          window.wordleClick = window.measurements.at(-1);
          window.events.push('wordle');
        },
        onUpdateSelectedChannelId: id => window.events.push(id)
      }});
      export const useHomeContext = select => select({state: window.homeState, actions: {
        onSetSpotlightCache: cache => window.dispatchHome({type: 'SET_SPOTLIGHT_CACHE', cache}),
        onSetChessPuzzleModalShown: () => window.events.push('chess')
      }});
      export const useContentContext = select => select({actions: {
        onLikeContent: payload => window.events.push('contentLike:' + payload.contentType + ':' + payload.contentId)
      }});`,
    '~/components/ErrorBoundary': 'export default ({children}) => children;',
    '~/components/Icon': 'export default () => null;',
    '~/components/Texts/UsernameText': 'export default ({ user, children }) => children || user.username;',
    '~/components/Modals/AICardModal': `
      import React from 'react';
      export default ({cardId, onHide}) =>
        <button onClick={onHide}>Close card {cardId}</button>;`,
    '~/helpers/analytics': 'export const trackEvent = (name, params) => window.measurements.push([name, params]);',
    '~/helpers/lazyImportHelpers': "export { lazy as lazyWithRetry } from 'react';",
    '~/constants/defaultValues': 'export const GENERAL_CHAT_ID = 2, GENERAL_CHAT_PATH_ID = 102, cloudFrontURL = "https://cdn.example";',
    '~/constants/css': `export const desktopMinWidth="768px", tabletMaxWidth="1024px", mobileMaxWidth="767px";
      export const Color = {wellGray: opacity => 'rgba(235,235,235,' + opacity + ')'};`
  };
  try {
    const result = await build({
      stdin: { resolveDir: repo, loader: 'tsx', contents: `
        import React from 'react';
        import {createRoot} from 'react-dom/client';
        import {flushSync} from 'react-dom';
        import homeReducer from './src/contexts/Home/reducer';
        import {MemoryRouter, useLocation} from 'react-router-dom';
        import Spotlight from './src/containers/Home/Stories/Featured/Spotlight';
        window.measurements = [];
        window.calls = [];
        window.events = [];
        window.pending = {};
        window.requests = {
          loadHomeSpotlight: ({offset, limit}) => {
            window.calls.push([window.viewer, offset, limit]);
            return new Promise(resolve => window.pending[window.viewer + ':' + offset] = resolve);
          },
          toggleSpotlightHelpful: id => new Promise(resolve => {
            window.events.push('helpful:' + id);
            window.pending.helpful = resolve;
          }),
          likeContent: ({id, contentType}) => new Promise(resolve => {
            window.events.push('like:' + contentType + ':' + id);
            window.pending.like = resolve;
          })
        };
        const root = createRoot(document.getElementById('root'));
        function Location() {
          const {pathname, search} = useLocation();
          return <output>{pathname}{search}</output>;
        }
        window.homeState = {spotlightCache: null};
        window.dispatchHome = action => { window.homeState = homeReducer(window.homeState, action); };
        window.show = viewer => {
          if (window.viewer !== viewer) window.dispatchHome({type: 'RESET_FEEDS'});
          window.viewer = viewer;
          flushSync(() => root.render(<MemoryRouter><Spotlight /><Location /></MemoryRouter>));
          return document.body.innerText;
        };
        window.show(2);` },
      bundle: true,
      write: false,
      define: { 'process.env.NODE_ENV': '"production"' },
      plugins: [{ name: 'spotlight-fixture', setup(builder) {
        builder.onResolve({ filter: /^~\// }, ({ path }) => {
          if (Object.hasOwn(stubs, path)) return { path, namespace: 'fixture' };
        });
        builder.onLoad({ filter: /.*/, namespace: 'fixture' }, ({ path }) => ({
          contents: stubs[path], resolveDir: repo, loader: 'jsx'
        }));
      } }]
    });
    return result.outputFiles[0].text;
  } finally {
    await stop();
  }
}

test('Hottest Today prefetches past ten and opens and votes on canonical moments', { timeout: 45_000 }, async () => {
  const script = await bundleCarousel();
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage({ viewport: { width: 375, height: 640 } });
    page.setDefaultTimeout(4000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setContent('<style>html{font-size:10px}#root{width:80vw;height:17rem}</style><div id="root"></div>');
    await page.addScriptTag({ content: script });
    const categories = [
      ['ai_card', 'AI Card'], ['build_book', 'Book Maker'],
      ['chess', 'Chess'], ['wordle', 'Wordle'], ['arena', 'Arena'],
      ['grammarbles', 'Grammarbles'], ['build_milestone', 'Red Square'],
      ['build_milestone', 'Math Lab'], ['build_article', 'Newspaper'],
      ['build_world', 'Twinkle Explorers'], ['build_milestone', 'App Milestone'],
      ['build_creation', 'Creation']
    ];
    const first = categories.map(([category, badgeLabel], index) => ({
      id: index + 1, contentType: 'moment', category, badgeLabel,
      title: 'Moment ' + (index + 1), uploader: { username: 'Mira' },
      path: index === 0 ? '/ai-cards?cardId=71' : '/app/32?book=17',
      cardId: index === 0 ? 71 : undefined, helpfulCount: 3, isHelpful: false
    }));
    const resolve = async (key, value) => {
      await page.waitForFunction(key => !!window.pending[key], key);
      await page.evaluate(([key, value]) => window.pending[key](value), [key, value]);
    };
    const loading = page.getByRole('status', { name: 'Loading Spotlight' });
    await loading.waitFor();
    const shapes = loading.locator('span');
    assert.equal(await shapes.count(), 4);
    assert.ok(await shapes.evaluateAll(nodes => nodes.every(node =>
      node.offsetWidth > 0 && node.offsetHeight > 0 && getComputedStyle(node).animationName !== 'none')));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert.ok(await shapes.evaluateAll(nodes => nodes.every(node => getComputedStyle(node).animationName === 'none')));
    await resolve('2:0', { items: first, hasMore: true, nextOffset: 12 });
    const next = page.getByRole('button', { name: 'Next spotlight item' });
    const contentLink = page.getByRole('link').filter({ has: page.getByRole('heading') });
    await page.getByText('#1', { exact: true }).waitFor();
    await page.waitForFunction(() => window.measurements.some(([name]) => name === 'spotlight_shown'));
    await contentLink.click();
    await page.getByRole('button', { name: 'Close card 71' }).click();
    assert.equal(await page.locator('output').innerText(), '/');
    const helpful = page.getByRole('button', { name: /Helpful/ });
    await helpful.click();
    assert.equal(await helpful.getAttribute('aria-pressed'), 'false');
    assert.equal(await helpful.innerText(), 'Helpful 3');
    await resolve('helpful', { isHelpful: true, helpfulCount: 18 });
    await page.getByRole('button', { name: 'Helpful 18', pressed: true }).waitFor();
    await helpful.click();
    await resolve('helpful', { isHelpful: false, helpfulCount: 16 });
    await page.getByRole('button', { name: 'Helpful 16', pressed: false }).waitFor();

    for (let index = 1; index < first.length; index++) {
      await next.click();
      await page.getByText('#' + (index + 1), { exact: true }).waitFor();
      await page.getByText(categories[index][1], { exact: true }).waitFor();
      if (index === 1) {
        await contentLink.click();
        await page.getByText('/app/32?book=17', { exact: true }).waitFor();
      }
      if (index === 2 || index === 3) await contentLink.click();
      if (index === 3) {
        await page.getByText('/chat/102', { exact: true }).waitFor();
        const [name, params] = await page.evaluate(() => window.wordleClick);
        assert.equal(name, 'featured_click');
        assert.equal(params.content_id, first[index].id);
        assert.deepEqual(await page.evaluate(() => window.events), [
          'helpful:1', 'helpful:1', 'chess', 2, 'wordle'
        ]);
      }
      if (index === 7) {
        assert.deepEqual(await page.evaluate(() => window.calls), [[2, 0, 12]]);
      }
      if (index === 8) {
        await page.waitForFunction(() => !!window.pending['2:12']);
      }
    }
    // A slow network keeps the current card painted and remembers one Next.
    await next.click();
    assert.equal(await page.getByRole('heading').innerText(), 'Moment 12');
    const second = ['subject', 'video', 'url', 'build'].map((contentType, i) => ({
      id: i + 1, contentType, title: 'Native ' + i,
      path: '/subjects/' + (i + 1), uploader: { username: 'Mira' }
    }));
    await resolve('2:12', { items: [first[11], ...second], hasMore: false, nextOffset: null });
    for (const [i, name] of ['Subject', 'Video', 'Link', 'Lumine App'].entries()) {
      if (i) await next.click();
      await page.getByText('#' + (13 + i), { exact: true }).waitFor();
      await page.getByText(name, { exact: true }).waitFor();
    }
    await next.click();
    await page.getByRole('button', { name: 'Helpful 16', pressed: false }).waitFor();
    assert.deepEqual(await page.evaluate(() => window.calls), [[2, 0, 12], [2, 12, 12]]);

    const measurements = await page.evaluate(() => window.measurements);
    assert.equal(measurements.filter(([name]) => name === 'spotlight_shown').length, 1);
    assert.deepEqual(measurements.filter(([name]) => name === 'spotlight_browse'), [
      ['spotlight_browse', { manual_next_band: '0', max_manual_depth_band: '1', exit_kind: 'open' }]
    ]);
    assert.deepEqual(measurements.filter(([name]) => name === 'featured_click')
      .map(([, params]) => [params.content_type, params.selection_mode]), [
      ['moment', 'initial'], ['moment', 'manual'], ['moment', 'manual'], ['moment', 'manual']
    ]);
    await helpful.click();
    assert.equal(await page.evaluate(() => window.homeState.spotlightCache.viewerId), 2);
    assert.doesNotMatch(await page.evaluate(() => window.show(0)), /Moment 1/);
    assert.equal(await page.evaluate(() => window.homeState.spotlightCache), null);
    await resolve('0:0', { items: [{ ...first[0], helpfulCount: 4 }], hasMore: false });
    await resolve('helpful', { isHelpful: true, helpfulCount: 17 });
    await page.getByRole('button', { name: 'Helpful 4', pressed: false }).click();
    assert.equal(await page.evaluate(() => window.events.at(-1)), 'signin');
    assert.equal(await page.evaluate(() => window.homeState.spotlightCache.viewerId), 0);
    assert.doesNotMatch(await page.evaluate(() => window.show(2)), /Moment 1/);
    await loading.waitFor();
    assert.equal(await page.evaluate(() => window.homeState.spotlightCache), null);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('Hottest Today docks full-height prev/next rails to opposite edges and swipes', { timeout: 45_000 }, async () => {
  const script = await bundleCarousel();
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    for (const [width, height] of [[390, 844], [1280, 800]]) {
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: true });
      const page = await context.newPage();
      page.setDefaultTimeout(4000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      // Same slot as Home/Stories/Featured: 80% wide, 17rem tall.
      await page.setContent('<style>html{font-size:10px}body{margin:0}#root{width:80vw;height:17rem}</style><div id="root"></div>');
      await page.addScriptTag({ content: script });
      await page.waitForFunction(() => !!window.pending['2:0']);
      await page.evaluate(() => window.pending['2:0']({
        items: [1, 2, 3].map(id => ({
          id, contentType: 'moment', category: 'arena', title: 'Rail moment ' + id,
          uploader: { username: 'A_really_long_username_here' },
          signalLabel: '12 cheers today', path: '/arena', helpfulCount: 12
        })),
        hasMore: false, nextOffset: null
      }));
      await page.getByText('#1', { exact: true }).waitFor();
      const previous = page.getByRole('button', { name: 'Previous spotlight item' });
      const next = page.getByRole('button', { name: 'Next spotlight item' });
      const geometry = await page.evaluate(() => {
        const card = document.querySelector('[data-testid="home-spotlight-carousel"]');
        const box = el => el.getBoundingClientRect().toJSON();
        const [prev, content, nxt] = [...card.children].map(box);
        const overflow = [...card.querySelectorAll('*')].some(el => {
          const r = el.getBoundingClientRect();
          return r.width && (r.left < content.left - 0.5 || r.right > content.right + 0.5) &&
            !el.closest('[aria-label$="spotlight item"]');
        });
        return {
          card: box(card), prev, content, next: nxt, overflow,
          scroll: card.scrollWidth - card.clientWidth,
          docScroll: document.documentElement.scrollWidth - window.innerWidth
        };
      });
      const { card, prev, content } = geometry;
      const label = `${width}px`;
      assert.ok(Math.abs(prev.left - card.left) <= 1.5, label);
      assert.ok(Math.abs(geometry.next.right - card.right) <= 1.5, label);
      for (const rail of [prev, geometry.next]) {
        assert.ok(rail.width >= 36, `${label} rail width ${rail.width}`);
        assert.ok(rail.height >= 100 && rail.height >= card.height - 3, `${label} rail height ${rail.height}`);
      }
      assert.ok(prev.right <= content.left + 0.5 && content.right <= geometry.next.left + 0.5, label);
      assert.ok(geometry.next.left - prev.right > 150, `${label} rails sit far apart`);
      assert.equal(geometry.overflow, false, `${label} content stays between the rails`);
      assert.ok(geometry.scroll <= 0 && geometry.docScroll <= 0, `${label} no horizontal overflow`);

      await next.click();
      await page.getByText('#2', { exact: true }).waitFor();
      await previous.click();
      await page.getByText('#1', { exact: true }).waitFor();
      await previous.click();
      await page.getByText('#3', { exact: true }).waitFor();
      await next.click();
      await page.getByText('#1', { exact: true }).waitFor();

      const swipe = (dx, dy) => page.evaluate(([dx, dy]) => {
        const target = document.querySelector('[data-testid="home-spotlight-carousel"] h3');
        const r = target.getBoundingClientRect();
        const x = r.left + r.width / 2, y = r.top + r.height / 2;
        const touch = (cx, cy) => new Touch({ identifier: 1, target, clientX: cx, clientY: cy });
        const start = touch(x, y), end = touch(x + dx, y + dy);
        target.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [start], changedTouches: [start] }));
        target.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [end] }));
      }, [dx, dy]);
      const counter = () => page.locator('[data-testid="home-spotlight-carousel"]').getByText(/^#\d+$/).innerText();
      await swipe(-80, 6);
      await page.getByText('#2', { exact: true }).waitFor();
      await swipe(70, -10);
      await page.getByText('#1', { exact: true }).waitFor();
      await swipe(-30, 0); // too short
      await swipe(-60, 70); // vertical scroll wins
      assert.equal(await counter(), '#1');
      await swipe(-60, 30);
      await page.getByText('#2', { exact: true }).waitFor();
      assert.equal(await page.locator('output').innerText(), '/', 'swipes never open the item');
      assert.deepEqual(errors, []);
      await context.close();
    }
  } finally {
    await browser.close();
  }
});

test('Hottest Today shows cached or shared artwork at once and rails keep no blue focus box', { timeout: 45_000 }, async () => {
  const script = await bundleCarousel();
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.setDefaultTimeout(4000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setContent('<style>html{font-size:10px}body{margin:0}#root{width:80vw;height:17rem}</style><div id="root"></div>');
    await page.addScriptTag({ content: script });
    const svg = (w, h, fill) => 'data:image/svg+xml,' + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="${fill}"/></svg>`);
    const wide = svg(320, 120, '#38bdf8');
    const portrait = svg(90, 120, '#f97316');
    // The portrait is already in the browser's image cache before it shows.
    await page.evaluate(src => new Promise(resolve => {
      window.cachedImage = new Image();
      window.cachedImage.onload = resolve;
      window.cachedImage.src = src;
    }), portrait);
    await page.waitForFunction(() => !!window.pending['2:0']);
    await page.evaluate(items => window.pending['2:0']({ items, hasMore: false, nextOffset: null }), [
      { id: 1, contentType: 'subject', title: 'Fortress boss cleared', coverUrl: wide },
      { id: 2, contentType: 'subject', title: 'Cleared a fortress boss', coverUrl: wide },
      { id: 3, contentType: 'subject', title: 'Boss portrait', coverUrl: portrait }
    ].map(item => ({ ...item, path: '/subjects/' + item.id, uploader: { username: 'Mira' }, signalLabel: 'hot' })));
    const thumb = page.locator('[data-shape]');
    await page.locator('[data-shape="wide"][data-loaded="true"]').waitFor();
    await page.waitForFunction(() =>
      getComputedStyle(document.querySelector('[data-shape] img')).opacity === '1'
    );

    // Read the DOM right after React commits the click, before any image
    // load event can run: shared and cached artwork must already be visible.
    const nextNow = () => page.evaluate(async () => {
      document.querySelector('[aria-label="Next spotlight item"]').click();
      await null;
      await null;
      const tile = document.querySelector('[data-shape]');
      return {
        title: document.querySelector('h3').textContent,
        loaded: tile.dataset.loaded,
        shape: tile.dataset.shape,
        opacity: getComputedStyle(tile.querySelector('img')).opacity
      };
    });
    assert.deepEqual(await nextNow(), {
      title: 'Cleared a fortress boss', loaded: 'true', shape: 'wide', opacity: '1'
    });
    assert.deepEqual(await nextNow(), {
      title: 'Boss portrait', loaded: 'true', shape: 'portrait', opacity: '1'
    });
    assert.equal(await thumb.count(), 1);

    const next = page.getByRole('button', { name: 'Next spotlight item' });
    const previous = page.getByRole('button', { name: 'Previous spotlight item' });
    await next.click();
    await page.getByText('#1', { exact: true }).waitFor();
    await page.mouse.move(1279, 799);
    await page.emulateMedia({ reducedMotion: 'reduce' }); // settle the tint at once
    const ring = locator => locator.evaluate(el => {
      const style = getComputedStyle(el);
      return {
        focused: document.activeElement === el,
        focusVisible: el.matches(':focus-visible'),
        outline: style.outlineStyle,
        background: style.backgroundColor
      };
    });
    const tapped = await ring(next);
    assert.equal(tapped.focused, true);
    assert.equal(tapped.outline, 'none', 'a click leaves no outline');
    // Keyboard focus: Shift+Tab from Explore lands on the previous rail.
    await page.getByRole('link', { name: 'Explore' }).focus();
    await page.keyboard.press('Shift+Tab');
    assert.deepEqual(await ring(previous), {
      focused: true, focusVisible: true, outline: 'none', background: 'rgb(241, 245, 249)'
    });
    await page.emulateMedia({ forcedColors: 'active' });
    assert.deepEqual(await previous.evaluate(el => {
      const style = getComputedStyle(el);
      return [style.outlineStyle, style.outlineWidth, style.outlineOffset];
    }), ['solid', '2px', '-3px']);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('Celebration moments render real avatars, unified Like/Comment footer, and route lead + sub-rows to /moments/:id and ai_card to /ai-card-summons/:cardId', { timeout: 45_000 }, async () => {
  const script = await bundleCarousel();
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.setDefaultTimeout(4000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setContent('<style>html{font-size:10px}#root{width:880px;height:17rem}</style><div id="root"></div>');
    await page.addScriptTag({ content: script });
    const avatarDataUri = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#2563eb"/></svg>');
    await page.evaluate(avatar => {
      window.pending['2:0']({
        items: [
          {
            id: 42,
            contentType: 'moment',
            category: 'arena',
            badgeLabel: 'Arena',
            title: 'Mastery clear · SAT Math',
            uploader: { id: 101, username: 'Cristiano', profilePicUrl: avatar },
            recentActors: [{ id: 101, username: 'Cristiano', profilePicUrl: avatar }],
            path: '/arena',
            momentPath: '/moments/42',
            signalLabel: 'Achievement',
            isCelebrationMoment: true,
            likeCount: 3,
            isLiked: false,
            commentCount: 2,
            groupHighlightCount: 2,
            extraHighlights: [
              {
                id: 43,
                contentType: 'moment',
                category: 'arena',
                title: 'Mastery clear · Suneung English',
                signalLabel: 'Achievement',
                badgeLabel: 'Arena',
                path: '/arena',
                momentPath: '/moments/43',
                timeStamp: 1,
                uploaderUsername: 'Lemon78717'
              }
            ],
            timeStamp: 1
          },
          {
            id: 44,
            contentType: 'moment',
            category: 'ai_card',
            badgeLabel: 'AI Card',
            cardId: 777,
            title: 'Summoned a Legendary AI Card',
            uploader: { id: 102, username: 'Mira', profilePicUrl: avatar },
            recentActors: [{ id: 102, username: 'Mira', profilePicUrl: avatar }],
            path: '/ai-card-summons/777',
            signalLabel: 'Achievement',
            helpfulCount: 1,
            isHelpful: false,
            timeStamp: 1
          }
        ],
        offset: 0,
        limit: 12,
        nextOffset: 2,
        hasMore: false
      });
    }, avatarDataUri);

    await page.getByText('Mastery clear · SAT Math').waitFor();
    // Real avatar image renders inside actor stack
    const avatarCount = await page.locator('[data-testid="spotlight-actor-stack"] img').count();
    assert.equal(avatarCount, 1);

    // Unified Like + Comment footer replaces Helpful on celebration moments
    assert.equal(await page.getByRole('button', { name: /Helpful/i }).count(), 0);
    const likeBtn = page.getByTestId('spotlight-like-button');
    assert.equal(await likeBtn.getAttribute('aria-pressed'), 'false');
    await likeBtn.click();
    await page.evaluate(() => window.pending.like([
      { id: 1, username: 'A' },
      { id: 2, username: 'Viewer' },
      { id: 3, username: 'B' },
      { id: 4, username: 'C' }
    ]));
    await page.waitForFunction(
      () => document.querySelector('[data-testid="spotlight-like-button"]')?.getAttribute('aria-pressed') === 'true'
    );
    assert.equal(await likeBtn.getAttribute('aria-pressed'), 'true');
    assert.match(await likeBtn.innerText(), /4/);

    // Sub-row opens its own /moments/43 page
    await page.getByRole('link', { name: /Lemon78717/ }).click();
    await page.getByText('/moments/43', { exact: true }).waitFor();

    // Comment link opens lead /moments/42 page
    await page.getByTestId('spotlight-comment-link').click();
    await page.getByText('/moments/42', { exact: true }).waitFor();

    // ai_card navigates straight to /ai-card-summons/777 (no modal intercept)
    await page.getByRole('button', { name: 'Next spotlight item' }).click();
    await page.getByText('Summoned a Legendary AI Card').waitFor();
    await page.getByRole('link', { name: /Summoned a Legendary AI Card/ }).click();
    await page.getByText('/ai-card-summons/777', { exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: /Close card/ }).count(), 0);

    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
