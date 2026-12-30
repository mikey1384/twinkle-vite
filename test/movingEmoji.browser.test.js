import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import test, { after, before } from 'node:test';
import { build } from 'esbuild';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('/Users/mikey/.npm-packages/lib/node_modules/playwright');

// The keyboard's Moving tab and a moving emoji in a post, in a real browser.
const ROOT = path.resolve(import.meta.dirname, '..');
const STUBS = {
  '~/contexts': `
    const helpers = {
      loadEmojiKeyboard: async () => window.keyboard,
      loadEmojiMonsters: async ({ search }) => ({ monsters: window.keyboard.monsters.filter((m) => m.word.startsWith(search)), nextCursor: null })
    };
    export const useAppContext = (pick) => pick({ requestHelpers: helpers });
    export const useKeyContext = (pick) => pick({ myState: { userId: 1 } });`,
  '~/components/Loading': `export default () => null;`,
  '~/constants/defaultValues': `export const cloudFrontURL = ''; export const mobileMaxWidth = '768px';`,
  '~/containers/Arena/bosses': `export const BOSSES = {};`,
  '~/components/Satchel/itemArt': `export const getSatchelIconUri = () => '';`,
  '~/helpers/stringHelpers': `export const emoticons = {};`
};
const ENTRY = `
  import React from 'react';
  import { createRoot } from 'react-dom/client';
  import { MemoryRouter } from 'react-router-dom';
  import EmojiPanel from '~/components/Emoji/EmojiPanel';
  import TwinkleEmojiImage from '~/components/Emoji/TwinkleEmojiImage';
  window.picked = [];
  window.show = (tokens, mode) => createRoot(document.getElementById('root')).render(
    <MemoryRouter>
      <div id="posts">{tokens.map((token) => <TwinkleEmojiImage key={token} token={token} size="6em" moving interactive named />)}</div>
      {mode && <div id="panel"><EmojiPanel mode={mode} onPick={(text) => window.picked.push(text)} /></div>}
    </MemoryRouter>
  );`;
let browser, script;

before(async () => {
  const result = await build({
    stdin: { contents: ENTRY, resolveDir: ROOT, loader: 'tsx' }, bundle: true, write: false, format: 'iife', platform: 'browser',
    jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' },
    plugins: [{
      name: 'site', setup(b) {
        b.onResolve({ filter: /^~\// }, ({ path: id }) => {
          if (STUBS[id]) return { path: id, namespace: 'stub' };
          const base = path.join(ROOT, 'src', id.slice(2));
          const file = ['.ts', '.tsx', '/index.ts', '/index.tsx', ''].map((end) => base + end).find((name) => existsSync(name) && path.extname(name));
          return { path: file };
        });
        b.onLoad({ filter: /.*/, namespace: 'stub' }, ({ path: id }) => ({ contents: STUBS[id], loader: 'tsx', resolveDir: ROOT }));
      }
    }]
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch();
});
after(() => browser?.close());

async function open(width, { tokens = [], mode, reducedMotion, beatRedSquare = true, monsters } = {}) {
  const page = await browser.newPage({ viewport: { width, height: 860 }, reducedMotion: reducedMotion ? 'reduce' : 'no-preference' });
  const problems = [];
  page.on('pageerror', (error) => problems.push(String(error)));
  await page.route('**/*', (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><style>:root{--px:1px}body{margin:0;font:16px sans-serif}#panel{max-width:372px;height:420px;display:flex;flex-direction:column;overflow:hidden;border:1px solid #cbd5e1}</style><div id="root"></div>' });
    const file = path.join(ROOT, 'public', pathname);
    if (existsSync(file)) return route.fulfill({ body: readFileSync(file), contentType: 'image/webp' });
    problems.push(`missing ${pathname}`);
    return route.fulfill({ status: 404 });
  });
  await page.goto('http://site.test/');
  await page.addScriptTag({ content: script });
  await page.evaluate(([list, kind, keyboard]) => { window.keyboard = keyboard; window.show(list, kind); }, [tokens, mode, {
    monsters: monsters || [{ word: 'elegy', level: 5 }, { word: 'mosaic', level: 3 }], nextCursor: null, beatRedSquare, masteryRequired: 3, exams: [], crafted: [], materials: []
  }]);
  return { page, problems };
}

const visible = (page) => page.evaluate(() => [...document.querySelectorAll('#posts img')].filter((img) => getComputedStyle(img).opacity === '1').length);

test('every moving emoji has its pictures and shows exactly one at a time', async () => {
  const acts = ['hi', 'thanks', 'haha', 'wow', 'sorry', 'night'];
  const tokens = [
    ...['zero', 'ciel', 'lumine'].flatMap((who) => acts.map((act) => `:move-${who}-${act}:`)),
    ...['yay', 'haha', 'boo', 'ohno', 'dizzy', 'roar'].map((act) => `:move-square-${act}:`),
    ...['attack', 'sleep', 'wake'].map((act) => `:move-monster-elegy-5-${act}:`)
  ];
  const { page, problems } = await open(1280, { tokens });
  await page.waitForSelector('#posts [data-moving="1"]');
  assert.equal(await page.locator('#posts button').count(), tokens.length);
  for (let i = 0; i < 6; i += 1) {
    assert.equal(await visible(page), tokens.length);
    await page.waitForTimeout(170);
  }
  assert.deepEqual(problems, []);
  await page.close();
});

test('it plays three times, rests, and a tap plays it again', async () => {
  const { page } = await open(390, { tokens: [':move-zero-haha:'] });
  const running = () => page.evaluate(() => document.getAnimations().length);
  await page.waitForSelector('#posts [data-moving="1"]');
  assert.ok(await running() > 0);
  await page.waitForFunction(() => document.getAnimations().length === 0, null, { timeout: 6000 });
  assert.equal(await page.locator('#posts img').nth(1).evaluate((img) => getComputedStyle(img).opacity), '1');
  await page.locator('#posts button').click();
  assert.ok(await running() > 0);
  await page.close();
});

test('it stays still for members who ask for less motion', async () => {
  const { page } = await open(390, { tokens: [':move-ciel-hi:', ':move-square-yay:'], reducedMotion: true });
  await page.waitForSelector('#posts [data-moving="1"]');
  assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
  assert.equal(await visible(page), 2);
  await page.close();
});

for (const width of [320, 390, 1280]) {
  test(`the Moving tab at ${width}px`, async () => {
    const { page, problems } = await open(width, { mode: 'all' });
    await page.getByRole('tab', { name: 'Moving' }).click();
    await page.getByRole('button', { name: 'Lumine saying hi' }).click();
    await page.getByRole('button', { name: 'King Cube laughing' }).click();
    if (process.env.SHOTS) await page.locator('#panel').screenshot({ path: `${process.env.SHOTS}/tab-${width}.png` });
    await page.getByRole('button', { name: 'mosaic monster', exact: true }).click();
    await page.getByRole('button', { name: 'mosaic monster attacking' }).click();
    assert.deepEqual(await page.evaluate(() => window.picked), [':move-lumine-hi:', ':move-square-haha:', ':move-monster-mosaic-3-attack:']);
    assert.ok(await page.evaluate(() => document.querySelector('[role=tablist]').scrollWidth <= document.querySelector('[role=tablist]').clientWidth), 'all tabs fit');
    await page.getByRole('searchbox').fill('ele');
    await page.getByRole('button', { name: 'elegy monster waking up' }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Zero laughing' }).count(), 0);
    assert.deepEqual(problems, []);
    await page.close();
  });
}

test('locked moves say how to earn them, and reactions have no Moving tab', async () => {
  const { page } = await open(390, { mode: 'all', beatRedSquare: false, monsters: [] });
  await page.getByRole('tab', { name: 'Moving' }).click();
  await page.getByText('Beat a word in Word Battle and its monster moves here too.').waitFor();
  await page.getByRole('button', { name: /King Cube laughing, locked/ }).click();
  await page.getByText('King Cube laughing: beat Circle at the top of the Round Tower.').waitFor();
  assert.deepEqual(await page.evaluate(() => window.picked), []);
  await page.close();
  const reactions = await open(390, { mode: 'earned' });
  assert.equal(await reactions.page.getByRole('tab', { name: 'Moving' }).count(), 0);
  await reactions.page.close();
});
