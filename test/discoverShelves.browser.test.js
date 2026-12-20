import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { build, stop } from 'esbuild';

const require = createRequire(import.meta.url);
const { chromium } = require(
  process.env.PLAYWRIGHT_MODULE || '/Users/mikey/.npm-packages/lib/node_modules/playwright'
);

// Discover keeps its shelves in ExploreContext: the fixture runs the real
// Explore reducer and actions behind a tiny external store.
const EXPLORE_CONTEXT_STUB = `
  import React from 'react';
  import reduce from './src/contexts/Explore/reducer';
  import makeActions from './src/contexts/Explore/actions';
  import { initialDiscoverState } from './src/contexts/Explore/discoverSnapshot';
  let state = { discover: initialDiscoverState, search: { resultObj: {}, pages: {} } };
  const listeners = new Set();
  const actions = makeActions(action => {
    state = reduce(state, action);
    listeners.forEach(listener => listener());
  });
  window.exploreActions = actions;
  window.exploreState = () => state;
  const subscribe = listener => { listeners.add(listener); return () => listeners.delete(listener); };
  export const useExploreContext = select =>
    select({ state: React.useSyncExternalStore(subscribe, () => state), actions });
  export const useKeyContext = select => select({myState: {userId: window.viewer}});
  export const useChatContext = select => select({state: {cardObj: {}}});
  export const useAppContext = select => select({requestHelpers: window.requests});`;

test('Discover drops all prior shelves synchronously and filters ranked, sale and fallback cards', async () => {
  const stubs = {
    '~/contexts': EXPLORE_CONTEXT_STUB,
    '~/containers/Home/Stories/FeedCard': 'export default ({feed}) => feed.title;',
    '~/components/Buttons/LoadMoreButton': 'import React from "react"; export default ({onClick}) => <button onClick={onClick}>More</button>;',
    '~/components/ContentListItem': 'export default ({contentObj}) => contentObj.title;',
    '~/components/Link': 'export default ({children}) => children;',
    '~/helpers/analyticsEvents': 'export const countBand = () => "one";',
    '~/helpers/analytics': 'export const trackEvent = () => {};',
    '~/helpers/featureHealthBeacon': 'export const reportFeatureHealth = () => {};',
    '~/components/WritingProvenanceBadge': 'export default () => null;',
    '~/components/ErrorBoundary': 'export default ({children}) => children;',
    '~/components/AICard': 'export default ({card}) => card.word + " offer:" + (card.myOffer || 0);',
    '~/components/VideoThumb': 'export default ({video}) => video.title;',
    '~/components/Loading': 'export default () => "loading";',
    '~/components/Button': 'export default ({children}) => children;',
    '~/components/Icon': 'export default () => null;',
    '~/components/Texts/UsernameText': 'export default () => null;',
    '~/components/Modals/AICardModal': 'export default () => null;',
    '~/constants/defaultValues': 'export const cloudFrontURL = "";',
    '~/constants/css': 'export const Color = {}, mobileMaxWidth = "767px", tabletMaxWidth = "1024px";',
    '~/components/FilterBar': 'import React from "react"; export default ({children}) => <div className="nav-section">{children}</div>;',
    '~/helpers/scrollAnchorDiagnostics': 'export const recordScrollDiagnostic = () => {}, isScrollDiagnosticsLoggingEnabled = () => false, shouldRecordScrollDiagnostics = () => false;',
    './Search': 'export default () => null;',
    './DisplayedContent': `
      import React from 'react';
      import Discover from './src/containers/Explore/Discover';
      export default ({category}) => category === 'discover' ? <Discover /> : <div>Loading Trade</div>;`,
    '~/helpers/stringHelpers': 'export const stringIsEmpty = text => !text, capitalize = String, addCommasToNumber = String, getFileInfoFromFileName = () => ({});',
    '~/helpers/timeStampHelpers': 'export const timeSince = String;'
  };
  const bundle = await build({
    stdin: { contents: `
      import React from 'react';
      import {createRoot} from 'react-dom/client';
      import {flushSync} from 'react-dom';
      import {MemoryRouter, Routes, Route, useNavigate} from 'react-router-dom';
      import Explore from './src/containers/Explore';
      import {markAppScrollOwnershipTaken, scrollAnchorSavesAreSuppressed} from '~/helpers/scrollAnchorRestorationCoordinator';
      import {getSavedScrollAnchor} from '~/helpers/hooks/useScrollAnchorRestoration';
      import Discover from './src/containers/Explore/Discover';
      const root = createRoot(document.body.appendChild(document.createElement('main')));
      const pending = new Map();
      window.requests = Object.fromEntries([
        'loadAICards','loadDiscoverAICards','loadFilteredAICards','loadFeaturedSubjects',
        'loadByUserUploads','loadRecommendedUploads','loadDiscoverVideos',
        'loadPublicBuilds'
      ].map(name => [name, () => new Promise(resolve => pending.set(window.viewer + name, resolve))]));
      window.requests.loadFeeds = async () => ({ data: { feeds: [{
        contentId: 84, feedUploader: { id: 12, username: 'learner' }, previewContent: { question: 'Reflection ' + window.viewer, description: 'I learned to draw.', streakAtTime: 5, uploader: { id: 12 } }
      }] } });
      window.resolveShelf = (viewer, name, data) => pending.get(viewer + name)(data);
      import Reflections from './src/containers/Explore/Reflections';
      import Results from './src/containers/Explore/Search/Results';
      window.listCalls = [];
      window.showList = (filter) => {
        window.requests.loadFeeds = async ({lastCursor}) => {
          window.listCalls.push(lastCursor || 'first');
          return {feeds: [{feedId: lastCursor || 1, title: 'entry' + (lastCursor || 1)}],
            loadMoreButton: true, nextCursor: (lastCursor || 1) + 1};
        };
        window.requests.searchContent = async ({filter, shownResults}) => {
          window.listCalls.push(filter);
          return {results: [{id: shownResults ? 2 : 1, title: filter + (shownResults ? 2 : 1)}],
            loadMoreButton: filter !== 'video'};
        };
        flushSync(() => root.render(filter === 'reflections' ? <Reflections /> : <Results filter={filter} searchText="test"/>));
        return document.body.innerText;
      };
      window.leaveDiscover = () => flushSync(() => root.render(null));
      function ExploreTabs() {
        window.go = useNavigate();
        return <div id="App" style={{height: 540, overflowY: 'auto'}}>
          <Routes>
            <Route path="/explore" element={<Explore category="discover" />} />
            <Route path="/trade" element={<Explore category="trade" />} />
          </Routes>
        </div>;
      }
      window.openTabs = () => {
        markAppScrollOwnershipTaken();
        window.readyToScroll = () => !scrollAnchorSavesAreSuppressed();
        window.savedTop = () => getSavedScrollAnchor(
          document.querySelector('[data-testid="explore-single-canvas"]').dataset.scrollAnchorGroupKey
        )?.scrollTop;
        flushSync(() => root.render(<MemoryRouter key="tabs" initialEntries={['/explore']}><ExploreTabs /></MemoryRouter>));
      };
      window.switchViewer = id => {
        window.viewer = id;
        flushSync(() => root.render(<MemoryRouter><Discover /></MemoryRouter>));
        return document.body.innerText;
      };
    `, resolveDir: process.cwd(), loader: 'tsx' },
    bundle: true, write: false, define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env.PROD': 'false' },
    plugins: [{ name: 'shelf-fixture', setup(builder) {
      builder.onResolve({ filter: /^(?:~\/|\.\/(?:Search|DisplayedContent)$)/ }, ({ path }) => {
        if (Object.hasOwn(stubs, path)) return { path, namespace: 'fixture' };
      });
      builder.onLoad({ filter: /.*/, namespace: 'fixture' }, ({ path }) => ({ contents: stubs[path], resolveDir: process.cwd(), loader: 'tsx' }));
    } }]
  });
  await stop();
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(6000);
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
    await resolve(1, 'loadDiscoverVideos', { videos: named('first-video') });
    await page.getByRole('heading', { name: 'Trending Videos' }).waitFor();
    assert.equal(await page.getByText('Featured Videos').count(), 0);
    assert.match(await page.locator('body').innerText(), /first-card/);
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
    for (const label of ['first-sale', 'offer:99', 'first-subject', 'first-video', 'first-build']) {
      assert.ok(initial.includes(label), label);
    }
    await page.waitForFunction(() => window.exploreState().discover.fetchedAt > 0);
    const apps = page.getByTestId('discover-shelf-apps').locator('> div:last-child');
    const offset = await apps.evaluate(el => { el.scrollLeft = 280; return el.scrollLeft; });
    assert.ok(offset > 0);
    await page.evaluate(() => window.leaveDiscover());
    await switchTo(1);
    assert.equal(await page.getByRole('button', { name: 'For Sale' }).getAttribute('aria-pressed'), 'true');
    assert.equal(await apps.evaluate(el => el.scrollLeft), offset);
    // Reuse Explore across routes. The incoming short Trade shell clamps
    // scrollTop before React runs the old Discover layout cleanup.
    await page.evaluate(() => window.openTabs());
    assert.deepEqual(errors, []);
    for (const back of [false, true]) {
      const top = back ? 385 : 460;
      await page.waitForFunction(() => window.readyToScroll());
      await page.locator('#App').evaluate((el, value) => { el.scrollTop = value; }, top);
      await page.waitForFunction(value => window.savedTop() === value, top);
      await page.getByTestId('explore-tab-trade').click();
      await page.getByText('Loading Trade').waitFor();
      assert.equal(await page.locator('#App').evaluate(el => el.scrollTop), 0);
      if (back) await page.evaluate(() => window.go(-1));
      else await page.getByTestId('explore-tab-discover').click();
      await page.waitForFunction(value => document.querySelector('#App').scrollTop === value, top);
      assert.equal(await apps.evaluate(el => el.scrollLeft), offset);
      assert.equal(await page.getByRole('button', { name: 'For Sale' }).getAttribute('aria-pressed'), 'true');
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
    await page.getByRole('heading', { name: 'second-subject0', level: 3 }).waitFor();
    assert.doesNotMatch(await page.locator('body').innerText(), /first-|offer:99/);
    assert.equal(await switchTo(0), 'loading');
    await resolve(2, 'loadPublicBuilds', { builds: named('late-second-build') });
    await resolve(0, 'loadDiscoverAICards', { cards: [] });
    await resolve(0, 'loadAICards', { cards: hidden });
    await subjects(0, []);
    await page.getByTestId('explore-discover-view').waitFor({ state: 'attached' });
    assert.equal(await page.getByTestId('discover-spotlight').count(), 0);
    assert.doesNotMatch(await page.locator('body').innerText(), /first-|second-|offer:99/);
    const list = filter => page.evaluate(filter => window.showList(filter), filter);
    await list('reflections');
    await page.getByText('More').click();
    await page.getByText('entry2').waitFor();
    await list('subjects');
    await page.getByText('More').click();
    await page.getByText('subject2').waitFor();
    await list('videos');
    await page.getByText('video1').waitFor();
    assert.match(await list('subjects'), /subject2/);
    assert.equal(await page.getByText('More').count(), 1);
    assert.match(await list('reflections'), /entry2/);
    await page.getByText('More').click();
    await page.getByText('entry3').waitFor();
    assert.deepEqual(await page.evaluate(() => window.listCalls), ['first', 2, 'subject', 'subject', 'video', 3]);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('Back to Discover paints the cached shelves at once; a stale return refreshes silently behind a pill', async () => {
  const stubs = {
    '~/contexts': EXPLORE_CONTEXT_STUB,
    '~/components/WritingProvenanceBadge': 'export default () => null;',
    '~/components/ErrorBoundary': 'export default ({children}) => children;',
    '~/components/AICard': 'export default ({card}) => card.word;',
    '~/components/VideoThumb': 'export default ({video}) => video.title;',
    '~/components/Loading': 'export default () => "loading";',
    '~/components/Button': 'export default ({children}) => children;',
    '~/components/Icon': 'export default () => null;',
    '~/components/Texts/UsernameText': 'export default () => null;',
    '~/components/Modals/AICardModal': 'export default () => null;',
    '~/constants/defaultValues': 'export const cloudFrontURL = "";',
    '~/constants/css': 'export const Color = {}, mobileMaxWidth = "767px";',
    '~/helpers/stringHelpers': 'export const capitalize = String, addCommasToNumber = String, getFileInfoFromFileName = () => ({});',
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
      window.viewer = 7;
      window.calls = [];
      window.round = 'first';
      const rows = (name, start = 1) => Array.from({ length: 4 }, (_, i) => ({ id: start + i, title: name + i }));
      const data = () => window.round === 'first' ? {
        subjects: rows('first-subject'), videos: rows('first-video'), builds: rows('first-build')
      } : window.round === 'same' ? {
        subjects: rows('same-subject'), videos: rows('same-video'), builds: rows('same-build')
      } : {
        subjects: rows('new-subject', 50), videos: rows('new-video', 60), builds: rows('new-build', 70)
      };
      const track = (name, value) => { window.calls.push(name); return Promise.resolve(value); };
      window.requests = {
        loadAICards: () => track('loadAICards', { cards: [] }),
        loadDiscoverAICards: () => track('loadDiscoverAICards', { cards: [] }),
        loadFilteredAICards: () => track('loadFilteredAICards', { cards: [] }),
        loadFeaturedSubjects: () => track('loadFeaturedSubjects', data().subjects),
        loadByUserUploads: () => track('loadByUserUploads', {}),
        loadRecommendedUploads: () => track('loadRecommendedUploads', {}),
        loadDiscoverVideos: () => track('loadDiscoverVideos', { videos: data().videos }),
        loadPublicBuilds: () => track('loadPublicBuilds', { builds: data().builds }),
        loadFeeds: () => track('loadFeeds', { data: { feeds: [] } })
      };
      window.show = shown => {
        flushSync(() => root.render(shown ? <MemoryRouter><Discover /></MemoryRouter> : null));
        return document.body.innerText;
      };
      window.age = ms => window.exploreActions.onPatchDiscover({
        viewerId: 7, patch: { fetchedAt: window.exploreState().discover.fetchedAt - ms }
      });
    `, resolveDir: process.cwd(), loader: 'tsx' },
    bundle: true, write: false, define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env.PROD': 'false' },
    plugins: [{ name: 'shelf-fixture', setup(builder) {
      builder.onResolve({ filter: /^~\// }, ({ path }) => {
        if (Object.hasOwn(stubs, path)) return { path, namespace: 'fixture' };
      });
      builder.onLoad({ filter: /.*/, namespace: 'fixture' }, ({ path }) => ({ contents: stubs[path], resolveDir: process.cwd(), loader: 'tsx' }));
    } }]
  });
  await stop();
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    const show = shown => page.evaluate(shown => window.show(shown), shown);
    const calls = () => page.evaluate(() => window.calls.length);
    const fetchedAt = () => page.evaluate(() => window.exploreState().discover.fetchedAt);

    assert.equal(await show(true), 'loading');
    await page.getByRole('heading', { name: 'Trending Videos' }).waitFor();
    await page.waitForFunction(() => window.exploreState().discover.fetchedAt > 0);
    const firstCalls = await calls();

    // Leave and come back within the window: painted in the same frame, no
    // loader, no request.
    await show(false);
    const back = await show(true);
    assert.doesNotMatch(back, /loading/);
    for (const label of ['first-subject0', 'first-video0', 'first-build0']) assert.ok(back.includes(label), label);
    await page.waitForTimeout(50);
    assert.equal(await calls(), firstCalls, 'a fresh snapshot is not refetched');

    // Stale return with new content: the old shelves stay put, a pill offers
    // the new snapshot, and only a tap applies it.
    await show(false);
    await page.evaluate(() => { window.round = 'new'; });
    await page.evaluate(() => window.age(3 * 60 * 1000));
    const stale = await show(true);
    assert.ok(stale.includes('first-video0'), 'stale shelves paint at once');
    assert.doesNotMatch(stale, /loading/);
    const pill = page.getByTestId('discover-update-pill');
    await pill.waitFor();
    assert.match(await pill.innerText(), /New updates available\s*·\s*Refresh/);
    let body = await page.locator('body').innerText();
    assert.ok(body.includes('first-video0') && !body.includes('new-video0'), 'nothing replaced mid-scroll');
    await pill.click();
    await page.getByText('new-video0').waitFor();
    body = await page.locator('body').innerText();
    assert.ok(!body.includes('first-video0'));
    assert.equal(await pill.count(), 0);

    // Stale return with the same items: refreshed quietly, no pill.
    await show(false);
    await page.evaluate(() => window.age(3 * 60 * 1000));
    const before = await fetchedAt();
    await show(true);
    await page.waitForFunction(old => window.exploreState().discover.fetchedAt > old, before);
    assert.equal(await page.getByTestId('discover-update-pill').count(), 0);
    assert.ok((await page.locator('body').innerText()).includes('new-video0'));

    // The video shelf never falls back to Continue Watching or playlists.
    assert.equal(await page.evaluate(() => window.calls.some(name => /ContinueWatching|FeaturedPlaylists/.test(name))), false);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
