import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { build } from 'esbuild';

// Lumine's page (/users/Lumine), rendered for real at three widths.
// LUMINE_PAGE_SHOTS=<dir> saves screenshots.

const require = createRequire(import.meta.url);
const { chromium } = require('/Users/mikey/.npm-packages/lib/node_modules/playwright');
const repo = fileURLToPath(new URL('..', import.meta.url));
const HEADLESS_SHELL =
  '/Users/mikey/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell';

const contexts = `
const w=window;w.calls=[];
const app={requestHelpers:{
  createBuild:async(input)=>{w.calls.push(['create',input]);await new Promise(r=>setTimeout(r,60));if(w.fail)throw w.fail;return {build:{id:77}}},
  loadMyBuilds:async()=>({builds:w.builds||[]}),
  loadProfile:async()=>{w.calls.push(['profile']);return {}},
  loadProfileViaUsername:async()=>{w.calls.push(['profile']);return {pageNotExists:true}}
},user:{state:{userObj:{}},actions:{onSetUserState:()=>{},onOpenSigninModal:()=>w.calls.push(['signin'])}}};
export const useAppContext=fn=>fn(app);
export const useKeyContext=fn=>fn({myState:{userId:w.viewer,banned:w.banned}});
const other=fn=>fn({state:{},actions:{}});
export const useViewContext=other,useNotiContext=other,useChatContext=other,useHomeContext=other,useInputContext=other,useContentContext=other,useProfileContext=other,useMissionContext=other,useExploreContext=other,useManagementContext=other,useBuildContext=other,useChessContext=other,useInteractiveContext=other;
export const KeyContext={};
export const AppContextProvider=({children})=>children;
export const BuildContextProvider=({children})=>children;
`;
const fixture = `
import React from 'react';
import {createRoot} from 'react-dom/client';
import {library} from '@fortawesome/fontawesome-svg-core';
import {faLaptopCode} from '@fortawesome/pro-solid-svg-icons/faLaptopCode';
library.add(faLaptopCode);
import {MemoryRouter,Routes,Route,useLocation} from 'react-router-dom';
import Lumine from './src/containers/Lumine';
import UsernameText from './src/components/Texts/UsernameText';
import LumineLink from './src/components/ZeroPic/LumineLink';
import {Link} from 'react-router-dom';
function Post(){return <div style={{padding:'6rem 3rem',fontSize:'1.7rem',lineHeight:1.6}}>Hey <UsernameText user={{id:0,username:'lumine'}}><Link className="mention" to="/users/lumine">@lumine</Link></UsernameText> can you help? <p><LumineLink>Lumine</LumineLink> said hi</p></div>}
function Arrived(){const l=useLocation();window.arrived={path:l.pathname,state:l.state};return <p>arrived</p>}
createRoot(document.getElementById('root')).render(<MemoryRouter initialEntries={[window.at||'/users/lumine']}><Routes><Route path="/users/Lumine/*" element={<Lumine/>}/><Route path="/post" element={<Post/>}/><Route path="/users/:username/*" element={<p>a member</p>}/><Route path="*" element={<Arrived/>}/></Routes></MemoryRouter>);
`;

let bundled;
async function open(browser, width, setup = {}) {
  bundled ||= (
    await build({
      stdin: { contents: fixture, resolveDir: repo, loader: 'tsx' },
      bundle: true, write: false, format: 'iife', platform: 'browser', jsx: 'transform',
      alias: { 'react-sanitized-html': path.join(repo, 'src/shims/react-sanitized-html.tsx') },
      loader: { '.gif': 'dataurl', '.png': 'dataurl', '.svg': 'dataurl', '.jpg': 'dataurl', '.webp': 'dataurl', '.mp3': 'dataurl', '.ttf': 'dataurl' },
      define: { 'process.env.NODE_ENV': '"development"', 'import.meta.env': '{}' },
      plugins: [{
        name: 'fixture',
        setup(api) {
          // Vite ?url / ?worker imports: an empty address is enough here
          api.onResolve({ filter: /\?(url|worker|raw)$/ }, (args) => ({ path: args.path, namespace: 'asset' }));
          api.onLoad({ filter: /.*/, namespace: 'asset' }, () => ({ contents: 'export default ""', loader: 'js' }));
          api.onResolve({ filter: /^~\/contexts$/ }, () => ({ path: 'contexts', namespace: 'fake' }));
          api.onLoad({ filter: /.*/, namespace: 'fake' }, () => ({ contents: contexts, loader: 'js' }));
          api.onResolve({ filter: /^~\// }, (args) => api.resolve('./src/' + args.path.slice(2), { resolveDir: repo, kind: args.kind }));
        }
      }]
    })
  ).outputFiles[0].text;
  const page = await browser.newPage({ viewport: { width, height: 820 } });
  await page.route('**/*', (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/img/lumine-page.webp') return route.fulfill({ contentType: 'image/webp', body: readFileSync(path.join(repo, 'public', pathname)) });
    return route.fulfill({ contentType: 'text/html', body: '<!doctype html><meta name="viewport" content="width=device-width"><style>html{font-size:10px;--px:1px;--ui-border:#d9dde6}body{margin:0;background:#f4f5f8;font-family:Ubuntu,Arial,sans-serif}</style><div id="root"></div><div id="outer-layer"></div>' });
  });
  await page.goto('http://lumine.test/');
  await page.evaluate((value) => Object.assign(window, value), { viewer: 5, ...setup });
  await page.addScriptTag({ content: bundled });
  if (!setup.at) await page.getByRole('heading', { name: /What do you want to make/ }).waitFor();
  return page;
}

test('Lumine’s page starts projects', async (t) => {
  const browser = await chromium.launch({
    headless: true,
    ...(existsSync(HEADLESS_SHELL) ? { executablePath: HEADLESS_SHELL } : { channel: 'chrome' })
  });
  const now = Math.floor(Date.now() / 1000);
  const builds = [
    { id: 11, userId: 5, title: 'Space Bakery', thumbnailUrl: 'http://lumine.test/img/lumine-page.webp', updatedAt: now - 86400 },
    { id: 12, userId: 5, title: 'Quiz for my sister', updatedAt: now - 3 * 86400 }
  ];
  const idea = 'A game where my cat runs a noodle shop';
  try {
    await t.test('fits a computer, a tablet and a phone', async () => {
      const shots = process.env.LUMINE_PAGE_SHOTS;
      if (shots) mkdirSync(shots, { recursive: true });
      for (const width of [1280, 800, 375]) {
        const page = await open(browser, width, { builds });
        await page.getByRole('link', { name: /Space Bakery/ }).waitFor();
        // the app's picture, and a plain stand-in for a project without one
        await page.waitForFunction(() => document.querySelector('a[href="/build/11"] img')?.naturalWidth > 0);
        await page.getByRole('link', { name: /Quiz for my sister/ }).locator('svg').waitFor();
        const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        assert.equal(await page.locator('a[href="/build/12"] img').count(), 0);
        assert.ok(over <= 0, `${width}px scrolls sideways by ${over}`);
        if (shots) await page.screenshot({ path: path.join(shots, `${width}.png`), fullPage: true });
        await page.close();
      }
    });
    await t.test('sends the idea once, however fast it is pressed', async () => {
      const page = await open(browser, 1280);
      const button = page.getByRole('button', { name: 'Start my project' });
      await button.click();
      await page.getByText('A few words is enough!').waitFor();
      assert.equal(await page.evaluate(() => document.activeElement.id), 'lumine-idea');
      assert.equal(await page.evaluate(() => window.calls.length), 0);
      await page.getByRole('textbox').fill(idea);
      await button.dblclick();
      await page.getByText('arrived').waitFor();
      const { calls, arrived } = await page.evaluate(() => ({ calls: window.calls, arrived: window.arrived }));
      assert.equal(calls.length, 1);
      assert.equal(arrived.path, '/build/77');
      assert.equal(arrived.state.initialPrompt, idea);
      assert.equal(await page.evaluate(() => sessionStorage.getItem('luminePageIdea')), null);
      await page.close();
    });
    await t.test('helps someone with no idea', async () => {
      const page = await open(browser, 375);
      assert.equal(await page.getByText('Keep going').count(), 0);
      await page.getByRole('button', { name: 'Help me think of one' }).click();
      await page.getByText('arrived').waitFor();
      assert.match(await page.evaluate(() => window.arrived.state.initialPrompt), /Help me think/);
      await page.close();
    });
    await t.test('asks a visitor to sign in and keeps their words', async () => {
      const page = await open(browser, 1280, { viewer: 0 });
      await page.getByRole('textbox').fill(idea);
      await page.getByRole('button', { name: 'Start my project' }).click();
      assert.deepEqual(await page.evaluate(() => window.calls), [['signin']]);
      assert.equal(await page.evaluate(() => sessionStorage.getItem('luminePageIdea')), idea);
      await page.close();
    });
    await t.test('keeps the idea when starting fails, and says why', async () => {
      const page = await open(browser, 1280, { fail: { status: 500 } });
      await page.getByRole('textbox').fill(idea);
      await page.getByRole('button', { name: 'Start my project' }).click();
      await page.getByRole('alert').waitFor();
      assert.equal(await page.getByRole('textbox').inputValue(), idea);
      assert.equal(await page.getByRole('button', { name: 'Start my project' }).isDisabled(), false);
      await page.close();
    });
    await t.test('a member who can’t build is told so', async () => {
      const page = await open(browser, 1280, { banned: { build: true } });
      await page.getByText('Your account can’t start projects right now.').waitFor();
      assert.equal(await page.getByRole('button').count(), 0);
      await page.close();
    });
    await t.test('Lumine’s @name and name show Lumine’s own card, and both lead to the page', async () => {
      const shots = process.env.LUMINE_PAGE_SHOTS;
      const page = await open(browser, 700, { at: '/post' });
      const card = page.locator('[data-portal="user-popup"] a');
      await page.getByRole('link', { name: 'Lumine', exact: true }).hover();
      await card.waitFor();
      await page.mouse.move(690, 800);
      await card.waitFor({ state: 'detached' });
      await page.getByRole('link', { name: '@lumine' }).hover();
      await card.waitFor();
      assert.match(await card.innerText(), /builder robot/);
      if (shots) await page.screenshot({ path: path.join(shots, 'card.png') });
      await card.click();
      await page.getByRole('heading', { name: /What do you want to make/ }).waitFor();
      assert.equal(await card.count(), 0);
      // no member profile was asked for
      assert.deepEqual(await page.evaluate(() => window.calls), []);
      await page.close();
      const again = await open(browser, 700, { at: '/post' });
      await again.getByRole('link', { name: '@lumine' }).click();
      await again.getByRole('heading', { name: /What do you want to make/ }).waitFor();
      await again.close();
    });
  } finally {
    await browser.close();
  }
});
