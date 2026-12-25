import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const { chromium } = createRequire(import.meta.url)('playwright');
const AVATAR = '/thumbs/avatars/abc.png';
const PHOTO = '/profile/7/photo.jpg';
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);
let browser;
let code;

// The real ProfilePic in a real browser. Only the page around it is pretended.
before(async () => {
  const { outputFiles } = await build({
    stdin: {
      contents: `import React from 'react';
        import { createRoot } from 'react-dom/client';
        import ProfilePic from '~/components/ProfilePic';
        const root = createRoot(document.getElementById('app'));
        window.draw = (look, props) => {
          window.testLook = look;
          root.render(<ProfilePic key={Math.random()} userId={7} size={100} {...props} />);
        };`,
      resolveDir: root,
      loader: 'tsx'
    },
    bundle: true,
    write: false,
    alias: { '~': path.join(root, 'src') },
    define: { 'process.env.NODE_ENV': '"production"' },
    plugins: [
      {
        name: 'pretend-page',
        setup(b) {
          b.onResolve(
            {
              filter:
                /^(~\/contexts|~\/helpers|~\/constants\/defaultValues|~\/components\/Avatar\/looks|~\/components\/Icon|\.\/ActivityBadge)$/
            },
            ({ path: name }) => ({ path: name, namespace: 'pretend' })
          );
          b.onLoad({ filter: /.*/, namespace: 'pretend' }, () => ({
            contents: `const state = { user: { state: { userObj: {} } }, state: { chatStatus: {} }, myState: { userId: 1 } };
              export const useAppContext = (pick) => pick(state);
              export const useChatContext = (pick) => pick(state);
              export const useKeyContext = (pick) => pick(state);
              export const isMobile = () => false;
              export const isPhone = () => false;
              export const ZERO_TWINKLE_ID = -1, CIEL_TWINKLE_ID = -2;
              export const cloudFrontURL = 'http://pictures.test';
              export const useLook = () => window.testLook;
              export default () => null;`,
            loader: 'js'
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

// Draws one picture and answers what a member sees on it.
async function open(look, props, broken = []) {
  const page = await browser.newPage();
  await page.route('http://**/*', (route) => {
    const url = route.request().url();
    if (url === 'http://twinkle.test/')
      return route.fulfill({
        contentType: 'text/html',
        body: '<div id="app"></div>'
      });
    return broken.some((part) => url.includes(part))
      ? route.fulfill({ status: 404 })
      : route.fulfill({ contentType: 'image/png', body: PIXEL });
  });
  await page.goto('http://twinkle.test/');
  await page.addScriptTag({ content: code });
  await page.evaluate(([l, p]) => window.draw(l, p), [look, props]);
  await page.locator('img[alt="Thumbnail"]').waitFor();
  return page;
}
const shown = (page) =>
  page.locator('img[alt="Thumbnail"]').getAttribute('src');
const settled = (page, part) =>
  page
    .locator(`img[alt="Thumbnail"][src*="${part}"]`)
    .waitFor({ timeout: 5000 });

test('a photo shows only the photo, with a mouse on it too', async () => {
  for (const isProfilePage of [false, true]) {
    const page = await open(
      { picture: AVATAR, frame: 'platinum' },
      { profilePicUrl: PHOTO, isProfilePage, avatarSwapShown: true }
    );
    await page.locator('img[alt="Thumbnail"]').hover();
    await page.waitForTimeout(300);
    assert.match(await shown(page), /photo\.jpg/);
    assert.equal(await page.locator('img[src*="avatars/abc"]').count(), 0);
    assert.equal(await page.locator('button').count(), 0);
    assert.equal(
      await page.locator('img[src*="avatar-frames/platinum"]').count(),
      1,
      'the XP frame stays'
    );
    await page.close();
  }
});

test('with no photo the avatar is the picture, or the default one', async () => {
  for (const [look, expected] of [
    [{ picture: AVATAR, frame: null }, 'avatars/abc'],
    [{ picture: null, frame: null }, 'default-avatar-4'],
    [undefined, 'default-avatar-4']
  ]) {
    const page = await open(look, {});
    await settled(page, expected);
    await page.close();
  }
});

test('a broken photo gives way to the avatar, and a broken avatar to the default one', async () => {
  const look = { picture: AVATAR, frame: null };
  const page = await open(look, { profilePicUrl: PHOTO }, ['photo.jpg']);
  await settled(page, 'avatars/abc');
  await page.close();
  const both = await open(look, { profilePicUrl: PHOTO }, [
    'photo.jpg',
    'avatars/abc'
  ]);
  await settled(both, 'default-avatar-4');
  await both.close();
});
