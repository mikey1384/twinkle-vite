import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { build, stop } from 'esbuild';

const require = createRequire(import.meta.url);
const { chromium } = require(
  process.env.PLAYWRIGHT_MODULE || '/Users/mikey/.npm-packages/lib/node_modules/playwright'
);

test('Discover drops all prior shelves synchronously and filters ranked, sale and fallback cards', async () => {
  const stubs = {
    '~/contexts': `
      export const useKeyContext = select => select({myState: {userId: window.viewer}});
      export const useChatContext = select => select({state: {cardObj: {}}});
      export const useAppContext = select => select({requestHelpers: window.requests});`,
    '~/components/ErrorBoundary': 'export default ({children}) => children;',
    '~/components/AICard': 'export default ({card}) => card.word + " offer:" + (card.myOffer || 0);',
    '~/components/VideoThumb': 'export default ({video}) => video.title;',
    '~/components/Loading': 'export default () => "loading";',
    '~/components/Button': 'export default ({children}) => children;',
    '~/components/Icon': 'export default () => null;',
    '~/components/Texts/UsernameText': 'export default () => null;',
    '~/components/Modals/AICardModal': 'export default () => null;',
    '~/constants/defaultValues': 'export const cloudFrontURL = "";',
    '~/constants/css': 'export const mobileMaxWidth = "767px";',
    '~/helpers/stringHelpers': 'export const capitalize = String, addCommasToNumber = String;',
    '~/helpers/timeStampHelpers': 'export const timeSince = String;'
  };
  const bundle = await build({
    stdin: { contents: `
      import React from 'react';
      import {createRoot} from 'react-dom/client';
      import {flushSync} from 'react-dom';
      import {MemoryRouter} from 'react-router-dom';
      import Discover from './src/containers/Explore/Discover';
      const root = createRoot(document.body.appendChild(document.createElement('main')));
      const pending = new Map();
      window.requests = Object.fromEntries([
        'loadAICards','loadDiscoverAICards','loadFilteredAICards','loadFeaturedSubjects',
        'loadByUserUploads','loadRecommendedUploads','loadContinueWatching',
        'loadFeaturedPlaylists','loadPublicBuilds'
      ].map(name => [name, () => new Promise(resolve => pending.set(window.viewer + name, resolve))]));
      window.requests.loadFeeds = async () => ({ data: { feeds: [{
        contentId: 84, feedUploader: { id: 12, username: 'learner' }, previewContent: { question: 'Reflection ' + window.viewer, description: 'I learned to draw.', streakAtTime: 5, uploader: { id: 12 } }
      }] } });
      window.resolveShelf = (viewer, name, data) => pending.get(viewer + name)(data);
      window.switchViewer = id => {
        window.viewer = id;
        flushSync(() => root.render(<MemoryRouter><Discover /></MemoryRouter>));
        return document.body.innerText;
      };
    `, resolveDir: process.cwd(), loader: 'tsx' },
    bundle: true, write: false, define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env.PROD': 'false' },
    plugins: [{ name: 'shelf-fixture', setup(builder) {
      builder.onResolve({ filter: /^~\// }, ({ path }) => {
        if (Object.hasOwn(stubs, path)) return { path, namespace: 'fixture' };
      });
      builder.onLoad({ filter: /.*/, namespace: 'fixture' }, ({ path }) => ({ contents: stubs[path] }));
    } }]
  });
  await stop();
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    const switchTo = id => page.evaluate(id => window.switchViewer(id), id);
    const resolve = (id, name, data) => page.evaluate(
      ([id, name, data]) => window.resolveShelf(id, name, data), [id, name, data]
    );
    const named = name => Array.from({ length: 4 }, (_, i) => ({ id: i + 1, title: name + i }));
    const subjects = (id, rows) => Promise.all([
      resolve(id, 'loadFeaturedSubjects', rows),
      resolve(id, 'loadByUserUploads', {}), resolve(id, 'loadRecommendedUploads', {})
    ]);
    const card = { id: 12, imagePath: '/ready', word: 'first-card', myOffer: 99 };
    await switchTo(1);
    await resolve(1, 'loadDiscoverAICards', { cards: [card] });
    await resolve(1, 'loadFilteredAICards', { cards: [{ ...card, word: 'first-sale' }] });
    await subjects(1, named('first-subject'));
    await resolve(1, 'loadPublicBuilds', { builds: named('first-build') });
    await resolve(1, 'loadFeaturedPlaylists', []);
    await resolve(1, 'loadContinueWatching', { videos: named('first-video') });
    await page.getByRole('button', { name: 'For Sale' }).click();
    const reflection = page.getByTestId('discover-shelf-reflections').locator('a[href="/daily-reflections/84"]');
    await reflection.waitFor();
    assert.match(await reflection.innerText(), /learner · 5-day streak/);
    assert.match(await reflection.innerText(), /Reflection 1/);
    assert.match(await reflection.innerText(), /I learned to draw/);
    await page.setViewportSize({ width: 390, height: 844 });
    for (const direction of ['left', 'right']) {
      const arrow = page.getByRole('button', { name: 'Scroll Shared Reflections ' + direction });
      assert.equal(await arrow.isVisible(), true);
    }
    const initial = await page.locator('body').innerText();
    for (const label of ['first-card', 'first-sale', 'offer:99', 'first-subject', 'first-video', 'first-build']) {
      assert.ok(initial.includes(label), label);
    }
    assert.equal(await switchTo(2), 'loading');
    const hidden = [
      { ...card, isMystery: true }, { ...card, isMysteryCard: true },
      { ...card, isTotalMystery: true, isMystery: true }, { ...card, isBurned: true },
      { ...card, imagePath: 'generating' }, { ...card, imagePath: '' }
    ];
    await resolve(2, 'loadDiscoverAICards', { spotlightCard: hidden[0], cards: [] });
    await resolve(2, 'loadAICards', { cards: hidden });
    await resolve(2, 'loadFilteredAICards', { cards: hidden });
    await subjects(2, named('second-subject'));
    await page.getByRole('heading', { name: 'second-subject0', level: 2 }).waitFor();
    assert.doesNotMatch(await page.locator('body').innerText(), /first-|offer:99/);
    assert.equal(await switchTo(0), 'loading');
    await resolve(2, 'loadPublicBuilds', { builds: named('late-second-build') });
    await resolve(0, 'loadDiscoverAICards', { cards: [] });
    await resolve(0, 'loadAICards', { cards: hidden });
    await subjects(0, []);
    await page.getByTestId('explore-discover-view').waitFor({ state: 'attached' });
    assert.equal(await page.getByTestId('discover-spotlight').count(), 0);
    assert.doesNotMatch(await page.locator('body').innerText(), /first-|second-|offer:99/);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
