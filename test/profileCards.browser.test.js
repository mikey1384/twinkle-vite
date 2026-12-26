import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const { chromium } = createRequire(import.meta.url)('playwright');
const PRETEND =
  /^(~\/contexts|~\/helpers|~\/components\/ErrorBoundary|~\/components\/Texts\/RichText|\.\/Top30Modal|\.\/ActivityBadge|axios)$/;
let browser;
let code;

// The real profile link and profile card. Only the page around them is pretended.
before(async () => {
  const { outputFiles } = await build({
    stdin: {
      contents: `import React from 'react';
        import { createRoot } from 'react-dom/client';
        import { MemoryRouter } from 'react-router-dom';
        import FullLink from '~/components/Texts/RichText/Markdown/EmbeddedComponent/InternalComponent/UserComponent/DefaultComponent';
        import ProfileEmbedCard from '~/components/ProfileEmbedCard';
        import { setLook } from '~/components/Avatar/looks';
        window.arrive = (frame) => setLook(7, { picture: null, frame, shows: 'photo', hover: 'off', frameStyle: 'match' });
        window.draw = ({ kind, chat, width }) => {
          const profile = { id: 7, username: 'pixelfox', realName: 'Made up', profilePicUrl: '/p.png', twinkleXP: 12500000, rank: 9, profileFirstRow: 'foxes', profileSecondRow: 'reading' };
          createRoot(document.getElementById('app')).render(<MemoryRouter><div id="box" style={{ width }}>
            {kind === 'link' ? <FullLink isChat={chat} src="/users/pixelfox" profile={profile} profileId={7} /> : <ProfileEmbedCard isChat={chat} profile={profile} />}
          </div><p id="below">below</p></MemoryRouter>);
        };`,
      resolveDir: root,
      loader: 'tsx'
    },
    bundle: true,
    write: false,
    format: 'iife',
    logLevel: 'error',
    loader: { '.png': 'dataurl', '.webp': 'dataurl', '.gif': 'dataurl' },
    alias: { '~': path.join(root, 'src') },
    define: {
      'process.env.NODE_ENV': '"production"',
      'import.meta.env': '{}',
      global: 'globalThis'
    },
    plugins: [
      {
        name: 'pretend-page',
        setup(b) {
          b.onResolve({ filter: PRETEND }, ({ path: name }) => ({
            path: name,
            namespace: 'pretend'
          }));
          b.onLoad({ filter: /.*/, namespace: 'pretend' }, () => ({
            resolveDir: root,
            loader: 'jsx',
            contents: `import React from 'react';
              const state = { user: { state: { userObj: {} }, actions: {} }, state: { chatStatus: {} }, actions: {}, theme: {}, myState: { userId: 1 }, requestHelpers: {}, helpers: {} };
              const pick = (f) => f(state);
              export const isMobile = () => false, isPhone = isMobile, isTablet = isMobile, getAge = () => 0, throttle = (f) => f;
              export { ${['App', 'Chat', 'Key', 'Content', 'Noti', 'View', 'Home', 'Input', 'Explore', 'Profile', 'Mission', 'Management', 'Interactive'].map((name) => `pick as use${name}Context`).join(', ')} };
              const Plain = ({ children, style }) => <div style={style}>{children}</div>;
              Plain.get = () => new Promise(() => {});
              export default Plain;`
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

for (const kind of ['link', 'card'])
  for (const [place, chat, width] of [
    ['a post', false, 600],
    ['a phone post', false, 340],
    ['chat', true, 440],
    ['phone chat', true, 240]
  ])
    test(`${kind} in ${place}: nothing moves when the XP frame arrives late`, async () => {
      const page = await browser.newPage({
        viewport: { width: width < 400 ? 390 : 1280, height: 900 }
      });
      await page.route('http://site.test/**', (route) =>
        new URL(route.request().url()).pathname === '/'
          ? route.fulfill({
              contentType: 'text/html',
              body: `<!doctype html><style>${css}</style><div id="App"><div id="app"></div></div>`
            })
          : route.abort()
      );
      await page.goto('http://site.test/');
      await page.addScriptTag({ content: code });
      await page.evaluate((props) => window.draw(props), { kind, chat, width });
      const photo = page.getByAltText('Thumbnail').first();
      await photo.waitFor({ state: 'attached' });
      const measure = async () => ({
        card: await page.locator('#box').boundingBox(),
        photo: await photo.boundingBox(),
        name: await page.getByText('pixelfox').first().boundingBox(),
        below: await page.locator('#below').boundingBox()
      });
      const early = await measure();
      assert.ok(early.photo.width > 40, 'the photo is drawn');
      assert.equal(await page.locator('img[src*="xp-frames"]').count(), 0);
      for (const frame of ['rose', 'platinum']) {
        await page.evaluate((key) => window.arrive(key), frame);
        await page.locator(`img[src*="xp-frames/${frame}"]`).first().waitFor({ state: 'attached' });
        assert.deepEqual(await measure(), early, `${frame} moved something`);
      }
      await page.close();
    });
