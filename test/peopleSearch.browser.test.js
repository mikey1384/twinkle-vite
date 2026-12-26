import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { build, stop } from 'esbuild';

const require = createRequire(import.meta.url);
const {
  chromium
} = require('/Users/mikey/.npm-packages/lib/node_modules/playwright');
const repo = fileURLToPath(new URL('..', import.meta.url));
const EMAIL = 'someone.invented@example.org';

// The real People page, useSearch and user reducer; everything around them is
// a plain stand-in.
const stubs = {
  '~/contexts': `
import React, {useReducer} from 'react';
import {createContext, useContextSelector} from './src/contexts/selectableContext';
import UserReducer from './src/contexts/User/reducer';
import userHelpers from './src/contexts/requestHelpers/user';
const input = {state: {userSearchText: ''}, actions: {
  onSetSearchText: ({searchText}) => {input.state = {userSearchText: searchText};}
}};
window.requests = [];
window.lists = [];
const {searchUsers} = userHelpers({
  auth: () => ({}), token: () => '', handleError: error => Promise.reject(error)
});
const requestHelpers = {searchUsers, loadUsers: () => {
  if (window.listMode === 'fail') return Promise.reject(new Error('down'));
  if (window.listMode === 'hold') return new Promise(resolve => window.lists.push(() => resolve([{id: 1}])));
  return Promise.resolve([{id: 1}]);
}};
const App = createContext(null);
// The same store the site uses: its readers hear about a change after the commit.
export function Provider({children}) {
  const [state, dispatch] = useReducer(UserReducer, {
    loadMoreButton: false, profilesLoaded: true, profiles: [{id: 1}],
    orderUsersBy: 'Last Online', searchedProfiles: [], searchedProfilesFor: '',
    userObj: {}, myState: {userId: window.guest ? null : 1}
  });
  window.signIn = id => dispatch({type: 'LOGIN', data: {userId: id}});
  window.signOut = () => dispatch({type: 'LOGOUT'});
  const actions = {
    onLoadUsers: data => dispatch({type: 'LOAD_USERS', data}),
    onLoadMoreUsers: data => dispatch({type: 'LOAD_MORE_USERS', data}),
    onSearchUsers: ({users, searchText}) => dispatch({type: 'SEARCH_USERS', users, searchText}),
    onSetOrderUsersBy: label => dispatch({type: 'SET_ORDER_USERS_BY', label}),
    onClearUserSearch: () => dispatch({type: 'CLEAR_USER_SEARCH'})
  };
  return <App.Provider value={{requestHelpers, user: {state, actions}}}>{children}</App.Provider>;
}
export const useAppContext = select => useContextSelector(App, select);
export const useKeyContext = select => useContextSelector(App, v => select({myState: v.user.state.myState}));
export const useInputContext = select => select(input);
const none = () => undefined;
export const useContentContext = none, useProfileContext = none,
  useChatContext = none, useHomeContext = none, useViewContext = none,
  useExploreContext = none, useNotiContext = none, useMissionContext = none,
  useManagementContext = none, useInteractiveContext = none, useBuildContext = none,
  useChessContext = none;
`,
  axios: `
export default {get: url => new Promise((resolve, reject) => window.requests.push({
  query: new URL(url, 'http://site.test').searchParams.get('queryString'),
  resolve: users => resolve({data: users}), reject
}))};`,
  './axiosInstance': 'export default {};',
  '~/components/Texts/SearchInput': `
import React from 'react';
export default ({value, onChange}) => <input value={value} onChange={e => onChange(e.target.value)}/>;`,
  '~/components/ProfilePanel': `
import React from 'react';
export default ({profileId}) => <article>{profileId}</article>;`,
  '~/components/ProfilePanel/useApplyUserCards': `
export const useApplyUserCards = () => () => {};`,
  '~/components/Buttons/LoadMoreButton': `
import React from 'react';
export default ({label, onClick}) => <button onClick={onClick}>{label}</button>;`,
  '~/components/Loading': `
import React, {useEffect} from 'react';
window.spinners = 0;
export default ({text}) => {
  useEffect(() => {window.spinners++;}, []);
  return <div role="status">{text}</div>;
};`,
  './FilterBar': `
import React from 'react';
export default ({onSetOrderByText, dropdownLabel}) =>
  <button onClick={() => onSetOrderByText(dropdownLabel)}>sort</button>;`,
  '~/helpers/hooks/useScrollAnchorRestoration': `
export const useScrollAnchorRestoration = () => {};`,
  '~/theme/hooks/useRoleColor': `
export const useRoleColor = () => ({color: 'logoBlue'});`,
  '~/components/Texts/UsernameText': 'export default () => null;'
};

const fixture = `
import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import People from './src/containers/Home/People';
import {Provider} from '~/contexts';
function Site() {
  const [open, setOpen] = useState(true);
  window.openPeople = setOpen;
  return open ? <People/> : null;
}
createRoot(document.getElementById('root')).render(<Provider><Site/></Provider>);
`;

test('People search keeps one calm view while an address is typed', { timeout: 60000 }, async (t) => {
  const bundle = await build({
    stdin: { contents: fixture, resolveDir: repo, loader: 'tsx' },
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    jsx: 'transform',
    logLevel: 'error',
    define: {
      'process.env.NODE_ENV': '"development"',
      global: 'window',
      'import.meta.env': '{}',
      __APP_VERSION__: '"test"'
    },
    plugins: [
      {
        name: 'people-stubs',
        setup(builder) {
          builder.onResolve({ filter: /^(~\/|\.\/FilterBar$|\.\/axiosInstance$|axios$)/ }, (args) => {
            if (Object.hasOwn(stubs, args.path)) {
              return { path: args.path, namespace: 'stub' };
            }
            if (!args.path.startsWith('~/')) return;
            return builder.resolve('./' + path.join('src', args.path.slice(2)), {
              resolveDir: repo,
              kind: args.kind
            });
          });
          builder.onLoad({ filter: /.*/, namespace: 'stub' }, (args) => ({
            contents: stubs[args.path],
            loader: 'jsx',
            resolveDir: repo
          }));
        }
      }
    ]
  });
  stop();
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--mute-audio']
  });

  async function open(options = {}) {
    const page = await browser.newPage();
    page.setDefaultTimeout(3000);
    await page.route('**/*', (route) => route.abort());
    await page.clock.install();
    await page.setContent('<div id="root"></div>');
    await page.evaluate((options) => Object.assign(window, options), options);
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    await page.locator('input').waitFor();
    return page;
  }
  const type = (page, text) => page.locator('input').fill(text);
  // React draws through MessageChannel, which the fake clock does not drive.
  const drawn = (page) =>
    page.evaluate(async () => {
      for (let turn = 0; turn < 20; turn++) {
        await new Promise((resolve) => {
          const { port1, port2 } = new MessageChannel();
          port1.onmessage = () => {
            port1.close();
            resolve();
          };
          port2.postMessage(0);
        });
      }
    });
  const wait = async (page, ms) => {
    await drawn(page);
    await page.clock.runFor(ms);
    await drawn(page);
  };
  const answer = async (page, index, ids) => {
    await page.evaluate(
      ({ index, ids }) =>
        window.requests[index].resolve(ids.map((id) => ({ id }))),
      { index, ids }
    );
    await wait(page, 20);
  };
  const look = (page) =>
    page.evaluate(() => ({
      asked: window.requests.map((r) => r.query),
      spinners: window.spinners,
      spinning: document.querySelectorAll('[role=status]').length,
      none: /No Users Found/.test(document.body.textContent),
      cards: [...document.querySelectorAll('article')].map((n) => n.textContent),
      dimmed: !!document.querySelector('[aria-busy=true]'),
      failed: /Could not search users/.test(document.body.textContent)
    }));

  try {
    await t.test('pauses while typing do not start a new spinner each time', async () => {
      const page = await open();
      const parts = ['some', 'someone.', 'someone.inve', 'someone.invented', 'someone.invented@exa', EMAIL];
      for (const [index, text] of parts.entries()) {
        await type(page, text);
        if (index > 0) {
          const kept = await look(page);
          assert.equal(kept.none, true);
          assert.equal(kept.dimmed, true);
          assert.equal(kept.spinning, 0);
        }
        await wait(page, 510);
        await answer(page, index, text === EMAIL ? [7] : []);
        await wait(page, 300);
      }
      const seen = await look(page);
      await wait(page, 1000);
      assert.deepEqual((await look(page)).asked, parts);
      assert.equal((await look(page)).dimmed, false);
      assert.deepEqual(seen.cards, ['7']);
      assert.equal(seen.none, false);
      assert.equal(seen.spinning, 0);
      assert.equal(seen.spinners, 1);
      // shortening it keeps the person up until the next answer
      await type(page, EMAIL.slice(0, -1));
      assert.deepEqual((await look(page)).cards, ['7']);
      await page.close();
    });

    await t.test('a slow answer shows one spinner, also while typing goes on', async () => {
      const page = await open();
      await type(page, 'some');
      await wait(page, 510);
      await answer(page, 0, []);
      await type(page, 'someone');
      await wait(page, 900);
      assert.equal((await look(page)).spinning, 0);
      await wait(page, 200);
      assert.equal((await look(page)).spinning, 1);
      assert.equal((await look(page)).none, false);
      await type(page, EMAIL);
      await wait(page, 510);
      const seen = await look(page);
      assert.equal(seen.spinning, 1);
      assert.equal(seen.spinners, 2);
      await answer(page, 2, [7]);
      assert.deepEqual((await look(page)).cards, ['7']);
      await page.close();
    });

    await t.test('an older answer never replaces a newer one', async () => {
      const page = await open();
      await type(page, 'first');
      await wait(page, 510);
      await type(page, 'second');
      await wait(page, 510);
      await answer(page, 1, [2]);
      await answer(page, 0, [9]);
      assert.deepEqual((await look(page)).cards, ['2']);
      await page.close();
    });

    await t.test('an older failure of the same text never replaces a newer answer', async () => {
      const page = await open();
      await type(page, 'robin');
      await wait(page, 510);
      await type(page, 'robins');
      await type(page, 'robin');
      await wait(page, 510);
      await answer(page, 1, [2]);
      await page.evaluate(() => window.requests[0].reject(new Error('late')));
      await wait(page, 20);
      const seen = await look(page);
      assert.deepEqual(seen.cards, ['2']);
      assert.equal(seen.failed, false);
      await page.close();
    });

    await t.test('leaving mid-search and coming back searches again', async () => {
      const page = await open();
      await type(page, EMAIL);
      await wait(page, 510);
      await page.evaluate(() => window.openPeople(false));
      await page.locator('input').waitFor({ state: 'detached' });
      await answer(page, 0, [9]);
      await page.evaluate(() => window.openPeople(true));
      await page.locator('input').waitFor();
      await wait(page, 510);
      const back = await look(page);
      assert.deepEqual(back.asked, [EMAIL, EMAIL]);
      assert.equal(back.none, false);
      assert.deepEqual(back.cards, []);
      await answer(page, 1, [7]);
      assert.deepEqual((await look(page)).cards, ['7']);
      // an answered search is not asked again on the next visit
      await page.evaluate(() => window.openPeople(false));
      await page.locator('input').waitFor({ state: 'detached' });
      await page.evaluate(() => window.openPeople(true));
      await page.locator('input').waitFor();
      await wait(page, 1000);
      const again = await look(page);
      assert.deepEqual(again.cards, ['7']);
      assert.equal(again.asked.length, 2);
      await page.close();
    });

    await t.test('changing the account clears what the last one typed', async () => {
      const page = await open();
      await type(page, EMAIL);
      await wait(page, 510);
      await page.evaluate(() => window.signIn(5));
      await answer(page, 0, [9]);
      await wait(page, 1000);
      const seen = await look(page);
      assert.equal(await page.locator('input').inputValue(), '');
      assert.deepEqual(seen.cards, ['1']);
      assert.equal(seen.asked.length, 1);
      await page.close();
    });

    await t.test('a visitor who signs in mid-search is answered as a member', async () => {
      const page = await open({ guest: true });
      await type(page, EMAIL);
      await wait(page, 510);
      await page.evaluate(() => window.signIn(5));
      await answer(page, 0, []);
      await wait(page, 510);
      assert.equal((await look(page)).none, false);
      await answer(page, 1, [7]);
      await wait(page, 1000);
      const seen = await look(page);
      assert.deepEqual(seen.cards, ['7']);
      assert.equal(seen.asked.length, 2);
      await page.close();
    });

    await t.test('an address with a plus is sent as typed', async () => {
      const page = await open();
      await type(page, 'robin+tag&x@example.org');
      await wait(page, 510);
      assert.deepEqual((await look(page)).asked, ['robin+tag&x@example.org']);
      await page.close();
    });

    await t.test('search works when the member list could not load', async () => {
      const page = await open();
      await page.evaluate(() => {
        window.listMode = 'fail';
        window.signOut();
      });
      await wait(page, 50);
      await type(page, EMAIL);
      await wait(page, 510);
      await answer(page, 0, [7]);
      const seen = await look(page);
      assert.deepEqual(seen.cards, ['7']);
      assert.equal(seen.spinning, 0);
      await page.close();
    });

    await t.test('a different search does not keep the last person on screen', async () => {
      const page = await open();
      await type(page, 'first');
      await wait(page, 510);
      await answer(page, 0, [2]);
      await type(page, 'second');
      const seen = await look(page);
      assert.deepEqual(seen.cards, []);
      assert.equal(seen.spinning, 1);
      await page.close();
    });

    await t.test('clearing mid-search goes back to the list and stays there', async () => {
      const page = await open();
      await type(page, EMAIL);
      await wait(page, 510);
      await type(page, '');
      await answer(page, 0, [7]);
      const seen = await look(page);
      assert.deepEqual(seen.cards, ['1']);
      assert.equal(seen.spinning, 0);
      await page.close();
    });

    await t.test('changing the sort mid-search keeps the search', async () => {
      const page = await open();
      await type(page, EMAIL);
      await wait(page, 510);
      await page.evaluate(() => (window.listMode = 'hold'));
      await page.getByText('sort').click();
      await wait(page, 50);
      await answer(page, 0, [7]);
      assert.equal(await page.evaluate(() => window.lists.length), 1);
      assert.deepEqual((await look(page)).cards, ['7']);
      assert.equal((await look(page)).spinning, 0);
      await page.evaluate(() => window.lists[0]());
      await wait(page, 700);
      const seen = await look(page);
      assert.deepEqual(seen.cards, ['7']);
      assert.equal(seen.spinning, 0);
      assert.equal(seen.spinners, 1);
      assert.deepEqual(seen.asked, [EMAIL]);
      await page.close();
    });

    await t.test('a failed search says so and can be tried again', async () => {
      const page = await open();
      await type(page, EMAIL);
      await wait(page, 510);
      await page.evaluate(() => window.requests[0].reject(new Error('down')));
      await wait(page, 20);
      const seen = await look(page);
      assert.equal(seen.failed, true);
      assert.equal(seen.none, false);
      await page.getByText('Could not search users').click();
      await wait(page, 510);
      await answer(page, 1, [7]);
      assert.deepEqual((await look(page)).cards, ['7']);
      await page.close();
    });
  } finally {
    await browser.close();
  }
});
