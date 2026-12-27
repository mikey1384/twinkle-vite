import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const { chromium } = createRequire(import.meta.url)('playwright');
let browser;
let code;

// The real comment preview from the home feed, and a real AI picture that has
// its own border. Only the page around them is pretended.
before(async () => {
  const contextHooks = fs
    .readFileSync(path.join(root, 'src/contexts/index.ts'), 'utf8')
    .match(/\buse\w+Context\b/g);
  const { outputFiles } = await build({
    stdin: {
      contents: `import React from 'react';
        import { createRoot } from 'react-dom/client';
        import { MemoryRouter } from 'react-router-dom';
        import { HomeFeedCommentPreview } from '~/containers/Home/Stories/FeedCard/Body';
        import AiFrame from '~/components/Avatar/AiFrame';
        import { lumineChatAvatarClass } from '~/components/Build/ProjectChannel/styles';
        import { setLook } from '~/components/Avatar/looks';
        const uploader = { id: 7, username: 'pixelfox', profilePicUrl: '/p.png', profileTheme: 'logoBlue' };
        const look = { picture: null, shows: 'photo', hover: 'off', frameStyle: 'match' };
        window.look = (frame) => {
          setLook(7, { ...look, frame });
          setLook(148, { ...look, frame }); // Lumine wears a frame when Zero does
        };
        window.draw = () => createRoot(document.getElementById('app')).render(<MemoryRouter>
          <HomeFeedCommentPreview contentType="subject" onNavigate={() => {}} comments={[{ id: 1, content: 'hello', userId: 7, uploader }]} />
          <AiFrame ai="Lumine"><img id="lumine" className={lumineChatAvatarClass} src="/p.png" alt="" /></AiFrame>
        </MemoryRouter>);`,
      resolveDir: root,
      loader: 'tsx'
    },
    bundle: true,
    write: false,
    format: 'iife',
    logLevel: 'error',
    loader: Object.fromEntries(
      ['.png', '.webp', '.gif', '.jpg', '.svg', '.mp3', '.wav'].map((kind) => [
        kind,
        'empty'
      ])
    ),
    alias: {
      '~': path.join(root, 'src'),
      'react-sanitized-html': path.join(
        root,
        'src/shims/react-sanitized-html.tsx'
      )
    },
    define: {
      'process.env.NODE_ENV': '"production"',
      'process.env': '{}',
      __APP_VERSION__: '"0"',
      'import.meta.env': '{"VITE_ZERO_TWINKLE_ID":"148"}',
      global: 'globalThis'
    },
    plugins: [
      {
        name: 'pretend-page',
        setup(b) {
          b.onResolve({ filter: /^~\/contexts$|\?url$/ }, ({ path: name }) => ({
            path: name,
            namespace: 'pretend'
          }));
          // Every context is the same made-up, signed-in page.
          b.onLoad({ filter: /.*/, namespace: 'pretend' }, () => ({
            contents: `const state = { user: { state: { userObj: {} }, actions: {} }, state: { chatStatus: {} }, actions: {}, theme: {}, myState: { userId: 1 }, requestHelpers: {}, helpers: {} };
              const pick = (f) => f(state);
${contextHooks.map((name) => `exports.${name} = pick;`).join('\n')}`
          }));
        }
      }
    ]
  });
  code = outputFiles[0].text;
  browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
  });
});
after(() => browser?.close());

const css = fs
  .readFileSync(path.join(root, 'src/styles.css'), 'utf8')
  .replace(/@import[^;]+;/g, '');

async function open(cachedFrame) {
  const page = await browser.newPage({ viewport: { width: 390, height: 900 } });
  await page.route('**/*', (route) =>
    route.request().url() === 'http://site.test/'
      ? route.fulfill({
          contentType: 'text/html',
          body: `<!doctype html><style>${css}</style><div id="App"><div id="app"></div></div>`
        })
      : route.abort()
  );
  await page.goto('http://site.test/');
  page.errors = [];
  page.on('pageerror', (error) => page.errors.push(String(error)));
  await page.addScriptTag({ content: code });
  if (cachedFrame) await page.evaluate((key) => window.look(key), cachedFrame);
  await page.evaluate(() => window.draw());
  await page.locator('.home-feed-card__comment-preview-avatar').waitFor();
  return page;
}

const measure = (page) =>
  page.evaluate(() => {
    const holder = document.querySelector(
      '.home-feed-card__comment-preview-avatar'
    );
    const lumine = document.querySelector('#lumine');
    const box = (e) => {
      const { x, y, width, height } = e.getBoundingClientRect();
      return [x, y, width, height];
    };
    const { borderTopColor, boxShadow } = getComputedStyle(holder);
    return {
      ring: boxShadow !== 'none' && borderTopColor === 'rgb(255, 255, 255)',
      noRing: boxShadow === 'none' && borderTopColor === 'rgba(0, 0, 0, 0)',
      lumineLine: getComputedStyle(lumine).borderTopWidth,
      boxes: [
        holder,
        holder.firstElementChild,
        holder.nextElementSibling,
        lumine
      ].map(box)
    };
  });

test('the old ring goes when a frame arrives, comes back without one, and nothing moves', async () => {
  const page = await open();
  const plain = await measure(page);
  assert.ok(plain.ring);
  assert.equal(plain.lumineLine, '1px');
  await page.evaluate(() => window.look('red'));
  await page.waitForFunction(
    () => document.querySelectorAll('[data-framed]').length === 2
  );
  const framed = await measure(page);
  assert.ok(framed.noRing, 'the ring is still there');
  assert.equal(framed.lumineLine, '0px');
  assert.deepEqual(framed.boxes, plain.boxes);
  await page.evaluate(() => window.look(null));
  await page.waitForFunction(() => !document.querySelector('[data-framed]'));
  assert.deepEqual(await measure(page), plain);
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('a frame the page already knows is there from the start, with no ring first', async () => {
  const page = await open('red');
  const framed = await measure(page);
  assert.ok(framed.noRing);
  assert.equal(framed.lumineLine, '0px');
  assert.deepEqual(page.errors, []);
  await page.close();
});
