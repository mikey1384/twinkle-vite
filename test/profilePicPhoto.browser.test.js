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
    define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' },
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
              export { frameArtFor } from './src/components/Avatar/looks.ts';
              export const useLook = () => window.testLook;
              export default () => null;`,
            loader: 'js',
            resolveDir: root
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
      await page.locator('img[src*="avatar-frames/platinum-small.webp"]:visible').count(),
      1,
      'the XP frame stays, painted around a photo'
    );
    await page.close();
  }
});

test('a quick peek ends by itself, plays again on the next visit, and a passing mouse sets nothing off', async () => {
  const page = await open(
    { picture: AVATAR, frame: null, shows: 'photo', hover: 'peek' },
    { profilePicUrl: PHOTO }
  );
  const picture = page.locator('img[alt="Thumbnail"]');
  const avatar = page.locator('img[data-shown="true"]');
  const gone = page.locator('img[data-shown="false"]');
  await picture.hover();
  await page.waitForTimeout(60);
  await page.mouse.move(700, 500);
  await page.waitForTimeout(400);
  assert.equal(await page.locator('img[data-shown]').count(), 0, 'just passing');
  for (let visit = 0; visit < 2; visit++) {
    await picture.hover();
    await avatar.waitFor();
    const from = Date.now();
    await gone.waitFor({ state: 'attached' });
    const lasted = Date.now() - from;
    assert.ok(lasted > 900 && lasted < 1700, `${lasted} ms`);
    await page.waitForTimeout(1500);
    assert.equal(await avatar.count(), 0, 'once per visit');
    await page.mouse.move(700, 500);
  }
  await page.close();
});

test('the photo’s frame stays until the avatar’s frame has loaded', async () => {
  const page = await open(
    { picture: AVATAR, frame: 'gold', shows: 'photo', hover: 'stay', frameStyle: 'match' },
    { profilePicUrl: PHOTO }
  );
  let deliver;
  const held = new Promise((resolve) => (deliver = resolve));
  await page.route('**/avatar-frames/gold*.png', async (route) => {
    await held;
    await route.fulfill({ contentType: 'image/png', body: PIXEL });
  });
  const frames = () =>
    page.locator('span[data-on]').evaluateAll((all) => all.map((frame) => getComputedStyle(frame).opacity));
  await page.locator('img[alt="Thumbnail"]').hover();
  await page.locator('[data-shown="true"]').waitFor();
  await page.waitForTimeout(500);
  assert.deepEqual(await frames(), ['1', '0'], 'the old frame waits');
  deliver();
  await page.waitForTimeout(700);
  assert.deepEqual(await frames(), ['0', '1'], 'then they change over');
  await page.close();
});

test('the first hover already moves', async () => {
  for (const hoverTransition of ['fade', 'flip']) {
    const page = await open(
      { picture: AVATAR, frame: null, shows: 'photo', hover: 'stay', hoverTransition },
      { profilePicUrl: PHOTO }
    );
    await page.evaluate(async () => {
      window.moved = 0;
      document.addEventListener('transitionrun', () => window.moved++);
      const kept = new Image();
      kept.src = 'http://pictures.test/thumbs/avatars/abc.png';
      await kept.decode().catch(() => {});
    });
    await page.locator('img[alt="Thumbnail"]').hover();
    await page.locator('[data-shown="true"]').waitFor();
    await page.waitForTimeout(100);
    assert.ok(await page.evaluate(() => window.moved > 0), hoverTransition);
    await page.close();
  }
});

test('every transition ends clean, also when turned back halfway or with less motion', async () => {
  for (const reducedMotion of ['no-preference', 'reduce'])
    for (const hoverTransition of ['fade', 'flip', 'pixels', 'melt', undefined]) {
      const name = `${hoverTransition} ${reducedMotion}`;
      const page = await open(
        { picture: AVATAR, frame: 'platinum', shows: 'photo', hover: 'stay', hoverTransition, frameStyle: 'match' },
        { profilePicUrl: PHOTO }
      );
      await page.emulateMedia({ reducedMotion });
      const photo = page.locator('img[alt="Thumbnail"]');
      const { x, y, width } = await photo.boundingBox();
      const on = () => page.mouse.move(x + width / 2, y + width / 2);
      const off = () => page.mouse.move(700, 500);
      const frames = () =>
        page.locator('span[data-on]').evaluateAll((all) => all.map((frame) => getComputedStyle(frame).opacity));
      for (let turn = 0; turn < 4; turn++) {
        await on();
        await page.waitForTimeout(270);
        await off();
        await page.waitForTimeout(60);
      }
      await page.waitForTimeout(700);
      assert.equal(await page.locator('[data-shown="true"], canvas').count(), 0, `${name}: back to the photo`);
      assert.deepEqual(await frames(), ['1', '0'], `${name}: the photo's frame`);
      await on();
      await page.locator('[data-shown="true"]').waitFor();
      if (hoverTransition === 'pixels')
        assert.equal(await page.locator('canvas').count(), reducedMotion === 'reduce' ? 0 : 1, name);
      await page.waitForTimeout(700);
      assert.equal(await page.locator('canvas').count(), 0, `${name}: nothing left running`);
      assert.deepEqual(await frames(), ['0', '1'], `${name}: the avatar's frame`);
      await page.close();
    }
});

test('an effect this page doesn’t know, or a missing one, does nothing', async () => {
  for (const hover of [undefined, 'off', 'spin', true]) {
    const page = await open(
      { picture: AVATAR, frame: null, shows: 'photo', hover },
      { profilePicUrl: PHOTO }
    );
    await page.locator('img[alt="Thumbnail"]').hover();
    await page.waitForTimeout(500);
    assert.equal(await page.locator('img[data-shown]').count(), 0, `${hover}`);
    await page.close();
  }
});

test('the owner’s choice decides: their avatar, or the avatar on hover', async () => {
  const props = { profilePicUrl: PHOTO };
  const chosen = await open(
    { picture: AVATAR, frame: null, shows: 'avatar', hover: 'stay' },
    props
  );
  await settled(chosen, 'avatars/abc');
  await chosen.locator('img[alt="Thumbnail"]').hover();
  await chosen.waitForTimeout(300);
  assert.equal(await chosen.locator('img[src*="photo.jpg"]').count(), 0);
  await chosen.close();

  const hover = await open(
    { picture: AVATAR, frame: null, shows: 'photo', hover: 'stay' },
    props
  );
  assert.equal(await hover.locator('img[data-shown]').count(), 0);
  await hover.locator('img[alt="Thumbnail"]').hover();
  await hover.locator('img[data-shown="true"][src*="avatars/abc"]').waitFor();
  await hover.mouse.move(700, 500);
  await hover.locator('img[data-shown="false"]').waitFor({ state: 'attached' });
  assert.match(await shown(hover), /photo\.jpg/);
  await hover.close();
});

test('a broken avatar picture gives way to the photo', async () => {
  const page = await open(
    { picture: AVATAR, frame: null, shows: 'avatar' },
    { profilePicUrl: PHOTO },
    ['avatars/abc']
  );
  await settled(page, 'photo.jpg');
  await page.close();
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

test('the XP frame is painted around a photo and pixel around an avatar, unless its owner chose', async () => {
  const look = { picture: AVATAR, frame: 'gold' };
  const photo = { profilePicUrl: PHOTO };
  for (const [change, props, broken, file] of [
    [{}, photo, [], 'gold-small.webp'],
    [{}, {}, [], 'gold-small.png'],
    [{}, photo, ['photo.jpg'], 'gold-small.png'],
    [{ shows: 'avatar' }, photo, [], 'gold-small.png'],
    [{ frameStyle: 'pixel' }, photo, [], 'gold-small.png'],
    [{ frameStyle: 'painted' }, {}, [], 'gold-small.webp']
  ]) {
    const page = await open({ ...look, ...change }, props, broken);
    await page.locator(`img[src$="avatar-frames/${file}"]:visible`).waitFor({ timeout: 5000 });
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
