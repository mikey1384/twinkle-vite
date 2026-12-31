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
  import EmojiText from '~/components/Emoji/EmojiText';
  import { attachEmojiField, loadEmojiFont, insertAtCaret } from '~/helpers/emojiField';
  window.insertAtCaret = insertAtCaret;
  window.togglePreview = () => {
    const root = createRoot(document.body.appendChild(document.createElement('aside')));
    window.setInteractive = (interactive) => root.render(<TwinkleEmojiImage token=":move-square-yay:" interactive={interactive} />);
    window.setInteractive(false);
  };
  window.showField = async (text) => {
    await loadEmojiFont();
    const field = document.body.appendChild(document.createElement('textarea'));
    attachEmojiField(field, true);
    field.value = text;
  };
  window.picked = [];
  window.show = (tokens, mode) => createRoot(document.getElementById('root')).render(
    <MemoryRouter>
      <div id="posts">{tokens.map((token) => <TwinkleEmojiImage key={token} token={token} size="6em" interactive named />)}</div>
      {mode === 'preview' ? <div id="preview">
        <EmojiText>{':move-square-yay::move-square-roar:'}</EmojiText>
        <blockquote><EmojiText>{':move-lumine-thanks:'}</EmojiText></blockquote>
      </div> : mode && <div id="panel"><EmojiPanel mode={mode} onPick={(text) => window.picked.push(text)} /></div>}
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
    if (existsSync(file)) return route.fulfill({ body: readFileSync(file), contentType: pathname.endsWith('.ttf') ? 'font/ttf' : 'image/webp' });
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

test('the reply and quote animate independently without intercepting the feed click', async () => {
  const { page, problems } = await open(375, { mode: 'preview' });
  const emoji = page.locator('#preview [role=img]');
  await page.waitForFunction(() => document.querySelectorAll('#preview [data-moving="1"]').length === 3);
  assert.equal(await page.locator('#preview button').count(), 0);
  const transforms = (time) => emoji.evaluateAll((boxes, ms) => boxes.map((box) => {
    const body = box.firstElementChild;
    const [animation] = body.getAnimations();
    animation.pause();
    animation.currentTime = ms;
    return getComputedStyle(body).transform;
  }), time);
  await emoji.first().hover();
  assert.equal(await emoji.first().getAttribute('data-moving'), '1');
  const first = await transforms(0);
  const second = await transforms(710);
  first.forEach((value, index) => assert.notEqual(value, second[index]));
  await page.locator('#preview').evaluate((node) => { node.style.marginTop = '1500px'; });
  await page.waitForFunction(() => document.querySelectorAll('#preview [data-moving="0"]').length === 3);
  await page.locator('#preview').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelectorAll('#preview [data-moving="1"]').length === 3);
  assert.deepEqual(problems, []);
  await page.close();
});

test('draft animation survives typing and keeps the saved tokens', async () => {
  const { page, problems } = await open(390);
  const text = ':move-square-yay::move-square-roar:';
  await page.evaluate((value) => window.showField(value), text);
  const field = page.locator('textarea');
  await page.waitForFunction(() => document.querySelector('[data-emoji-layer]')?.getAnimations({ subtree: true }).length >= 2);
  await page.waitForTimeout(250);
  await field.press('End');
  await field.press('x');
  assert.equal(await page.evaluate(() => document.querySelector('textarea').value), text + 'x');
  await page.waitForFunction(() => document.querySelector('[data-emoji-layer]')?.getAnimations({ subtree: true }).length >= 2);
  assert.ok(await page.locator('[data-emoji-layer]').evaluate((node) =>
    node.getAnimations({ subtree: true }).every((a) => a.effect.getTiming().delay <= -200)));
  await page.evaluate(() => {
    const node = document.querySelector('textarea');
    node.blur();
    window.insertAtCaret(node, 'a', { start: 0, end: 0 });
  });
  await page.waitForFunction(() => document.querySelector('[data-emoji-layer]')?.getAnimations({ subtree: true }).length >= 2);
  assert.ok(await page.locator('[data-emoji-layer]').evaluate((node) =>
    node.getAnimations({ subtree: true }).every((a) => a.effect.getTiming().delay <= -200)));
  assert.deepEqual(problems, []);
  await page.close();
});

test('expanding a preview keeps observing the new emoji box', async () => {
  const { page, problems } = await open(375);
  await page.evaluate(() => window.togglePreview());
  await page.waitForSelector('aside [data-moving="1"]');
  await page.evaluate(() => window.setInteractive(true));
  await page.waitForSelector('aside button [data-moving="1"]');
  await page.locator('aside').evaluate((node) => { node.style.marginTop = '1500px'; });
  await page.waitForSelector('aside button [data-moving="0"]', { state: 'attached', timeout: 3000 });
  await page.locator('aside').scrollIntoViewIfNeeded();
  await page.waitForSelector('aside button [data-moving="1"]', { timeout: 3000 });
  assert.deepEqual(problems, []);
  await page.close();
});
