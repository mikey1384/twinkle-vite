import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const { chromium } = createRequire(import.meta.url)('playwright');
// SHOTS=<folder> also keeps pictures of what each check saw.
const SHOTS = process.env.SHOTS;
const styles = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');
const DEVICES = { desktop: [1280, 800], phone: [375, 812], smallPhone: [320, 568], shortWide: [2560, 700] };
let browser;
let code;

// The real My avatar window in a real browser. Only the page and the server
// around it are pretended.
before(async () => {
  const { outputFiles } = await build({
    stdin: {
      contents: `import React from 'react';
        import { createRoot } from 'react-dom/client';
        import { library } from '@fortawesome/fontawesome-svg-core';
        import { faCheck, faHammer, faLock, faTimes } from '@fortawesome/pro-solid-svg-icons';
        import MyAvatarModal from '~/components/Avatar/MyAvatarModal';
        import { DEFAULT_AVATAR } from '~/components/Avatar/catalog';
        import { setLook } from '~/components/Avatar/looks';
        import { XP_FRAMES } from '~/components/Avatar/frames';
        library.add(faCheck, faHammer, faLock, faTimes);
        window.start = (old, xp) => {
          const design = { ...DEFAULT_AVATAR };
          if (old) for (const key of ['headwear', 'headwearColor', 'earrings', 'scarf', 'scarfColor']) delete design[key];
          // Like the API: the highest frame this XP has earned
          const earned = XP_FRAMES.filter((frame) => xp >= frame.xp).pop()?.key ?? null;
          const state = { design, picture: null, frameChoice: 'auto', frame: earned, framesShown: true, twinkleXP: xp, wardrobe: [], ...(old ? {} : { shows: 'photo', hover: 'off', frameStyle: 'match' }) };
          window.sent = [];
          window.testRequests = {
            loadMyAvatar: async () => state,
            saveMyAvatar: async ({ design }) => { window.sent.push(design); return { ...state, design }; },
            saveAvatarFrame: async ({ choice }) => { window.sent.push(choice); await new Promise((done) => setTimeout(done, 80)); return { ...state, frameChoice: choice, frame: choice === 'off' ? null : earned }; },
            saveAvatarShown: async (change) => { window.sent.push(change); return { shows: 'photo', hover: 'off', frameStyle: 'match', ...change }; }
          };
          setLook(7, { picture: null, frame: null });
          createRoot(document.getElementById('app')).render(<MyAvatarModal userId={7} profilePicUrl="/photo.png" onHide={() => {}} />);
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
                /^(~\/contexts|~\/helpers|~\/constants\/defaultValues|~\/components\/ErrorBoundary|~\/components\/Satchel\/SatchelModal|\.\/ActivityBadge)$/
            },
            ({ path: name }) => ({ path: name, namespace: 'pretend' })
          );
          b.onLoad({ filter: /.*/, namespace: 'pretend' }, () => ({
            contents: `import React from 'react';
              const state = { user: { state: { userObj: {} } }, state: { chatStatus: {} }, myState: { userId: 7 }, requestHelpers: new Proxy({}, { get: (_, name) => window.testRequests[name] || (async () => ({ looks: {} })) }) };
              export const useAppContext = (pick) => pick(state);
              export const useChatContext = (pick) => pick(state);
              export const useKeyContext = (pick) => pick(state);
              export const isMobile = () => innerWidth < 768;
              export const isTablet = () => false;
              export const isPhone = isMobile;
              export const ZERO_TWINKLE_ID = -1, CIEL_TWINKLE_ID = -2;
              export const DEFAULT_PROFILE_THEME = 'logoBlue';
              export const cloudFrontURL = 'http://pictures.test';
              export default ({ children }) => React.createElement(React.Fragment, null, children);`,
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

async function open(device, { old = false, xp = 2e8 } = {}) {
  const [width, height] = DEVICES[device];
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: /phone/i.test(device),
    isMobile: /phone/i.test(device),
    deviceScaleFactor: SHOTS ? 2 : 1
  });
  await page.route('http://**/*', (route) => {
    const { hostname, pathname } = new URL(route.request().url());
    if (hostname === 'twinkle.test' && pathname === '/')
      return route.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>${styles}</style><div id="app"></div><div id="modal"></div><div id="outer-layer"></div>`
      });
    const file = path.join(root, 'public', pathname);
    return fs.existsSync(file)
      ? route.fulfill({ path: file })
      : route.fulfill({ path: path.join(root, 'public/img/default-avatar-4.png') });
  });
  await page.goto('http://twinkle.test/');
  await page.addScriptTag({ content: code });
  await page.evaluate(([o, x]) => window.start(o, x), [old, xp]);
  await page.getByRole('img', { name: 'Your avatar' }).waitFor();
  await page.waitForTimeout(400);
  return page;
}

const keep = (page, name) =>
  SHOTS && page.screenshot({ path: path.join(SHOTS, `${name}.png`) });

// Really on screen: not scrolled away, cut off, or under something else
const inView = (locator) =>
  locator.evaluate((element) => {
    const { left, top, width, height } = element.getBoundingClientRect();
    return [0.1, 0.9].every((part) => {
      const hit = document.elementFromPoint(
        left + width / 2,
        top + height * part
      );
      return !!hit && (element.contains(hit) || hit.contains(element));
    });
  });

async function press(page, locator, name, least = page.viewportSize().width < 768 ? 44 : 36) {
  assert.ok(await inView(locator), `${name} is on screen without scrolling`);
  const { width, height } = await locator.boundingBox();
  assert.ok(width >= least && height >= least, `${name} is ${width}x${height}`);
  await locator.click();
  await page.waitForTimeout(150);
}

for (const device of ['desktop', 'phone']) {
  const part = (page, name) => page.getByRole('tab', { name, exact: true });
  const choice = (page, name) => page.getByRole('button', { name, exact: true });

  test(`${device}: every part is on screen at once, beside the avatar`, async () => {
    const page = await open(device);
    await keep(page, `${device}-open`);
    const names = ['Skin', 'Eyes', 'Mouth', 'Hair', 'Beard', 'Glasses', 'On head', 'Ears', 'Scarf', 'Outfit', 'Backdrop', 'My look', 'How others see me'];
    for (const name of names) {
      assert.ok(await inView(part(page, name)), name);
      const { width, height } = await part(page, name).boundingBox();
      assert.ok(width >= 44 && height >= 44, `${name} is ${width}x${height}`);
      assert.ok(await part(page, name).evaluate((button) => button.scrollWidth <= button.clientWidth + 1), `${name} fits`);
    }
    for (const name of ['Save avatar', 'Close']) assert.ok(await inView(page.getByRole('button', { name, exact: true }).last()), name);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nothing sideways');
    await page.close();
  });

  test(`${device}: glasses, a cap, hair color and the hover setting take two presses and no scrolling`, async () => {
    let page = await open(device);
    await press(page, part(page, 'Glasses'), 'Glasses');
    await press(page, choice(page, 'Round'), 'Round glasses');
    await keep(page, `${device}-glasses`);
    await press(page, part(page, 'On head'), 'On head');
    await press(page, choice(page, 'Cap'), 'Cap');
    await keep(page, `${device}-head`);
    await press(page, part(page, 'Hair'), 'Hair');
    await press(page, choice(page, 'Brown'), 'Brown hair');
    // Halfway down the long list the avatar and the parts are still there.
    await choice(page, 'Hijab').scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    assert.ok(await inView(page.getByRole('img', { name: 'Your avatar' })), 'the avatar stays in view');
    await keep(page, `${device}-hair-scrolled`);
    await press(page, part(page, 'Outfit'), 'Outfit, from down the list');
    assert.ok(await inView(page.locator('#my-avatar-choices legend').first()), 'a long part opens at its top');
    await press(page, part(page, 'Ears'), 'Ears');
    await press(page, choice(page, 'Studs'), 'Studs');
    await press(page, choice(page, 'Hearing aid'), 'Hearing aid');
    await keep(page, `${device}-ears`);
    await press(page, part(page, 'Scarf'), 'Scarf');
    await press(page, choice(page, 'Scarf'), 'a scarf');
    await keep(page, `${device}-scarf`);
    await press(page, choice(page, 'Save avatar'), 'Save', 36);
    const [saved] = await page.evaluate(() => window.sent);
    assert.deepEqual(
      [saved.glasses, saved.headwear, saved.extra, saved.hairColor, saved.earrings, saved.hearingAid, saved.scarf],
      ['round', 'cap', 'none', 'brown', 'studs', true, 'scarf']
    );
    await page.close();

    page = await open(device);
    await part(page, 'Hair').click();
    await choice(page, 'Hijab').scrollIntoViewIfNeeded();
    await press(page, part(page, 'How others see me'), 'How others see me');
    assert.ok(await inView(page.getByText('My picture shows')), 'the other page opens at its top');
    const hover = page.getByRole('group', { name: 'When someone hovers over my photo' });
    const effect = (name) => hover.getByRole('button', { name, exact: true });
    await keep(page, `${device}-others`);
    assert.equal(await effect('Off').getAttribute('aria-pressed'), 'true', 'off at first');
    if (device === 'phone') {
      assert.ok(await inView(effect('Quick peek')));
      await effect('Quick peek').tap();
    } else await press(page, effect('Quick peek'), 'Quick peek');
    assert.equal(await effect('Quick peek').getAttribute('aria-pressed'), 'true');
    await page.getByText('Your avatar shows for a moment, then your photo comes back.').waitFor();
    // It plays on their own picture, by tap too, and ends by itself.
    const changes = page.getByRole('group', { name: 'How it changes' });
    assert.equal(await changes.getByRole('button', { name: 'Fade' }).getAttribute('aria-pressed'), 'true');
    await effect('Quick peek').locator('img[data-shown="true"]').waitFor();
    await effect('Quick peek').locator('img[data-shown="false"]').waitFor({ state: 'attached', timeout: 3000 });
    const pixels = changes.getByRole('button', { name: 'Pixels', exact: true });
    if (device === 'phone') await pixels.tap();
    else await pixels.click();
    assert.equal(await pixels.getAttribute('aria-pressed'), 'true');
    await pixels.locator('img[data-settled="true"]').waitFor();
    await keep(page, `${device}-transitions`);
    await choice(page, 'Pixel').scrollIntoViewIfNeeded();
    await choice(page, 'Pixel').click();
    await page.waitForTimeout(200);
    assert.equal(await choice(page, 'Pixel').getAttribute('aria-pressed'), 'true');
    await keep(page, `${device}-frame-style`);
    assert.deepEqual((await page.evaluate(() => window.sent)).map(({ hover, hoverTransition, frameStyle }) => [hover, hoverTransition, frameStyle]), [['peek', undefined, undefined], [undefined, 'pixels', undefined], [undefined, undefined, 'pixel']]);
    await page.close();
  });
}

test('a crafted piece and a free one take each other off, and free ones come first', async () => {
  const page = await open('desktop');
  await page.getByRole('tab', { name: 'On head' }).click();
  const pieces = page.locator('#my-avatar-choices button[aria-pressed]:has(canvas)');
  const names = (await pieces.allInnerTexts()).map((name) => name.trim());
  assert.deepEqual(names.slice(0, 4), ['None', 'Cap', 'Hair bow', 'Hair clip']);
  assert.ok(names.slice(4).every((name) => /Craft/.test(name)), names.join());
  await page.getByRole('button', { name: 'Cap', exact: true }).click();
  const on = () => page.locator('#my-avatar-choices button[aria-pressed="true"]:has(canvas)').allInnerTexts();
  assert.match((await on()).join(), /^\s*Cap\s*$/);
  await page.getByRole('button', { name: /Gem crown/ }).click();
  assert.match((await on()).join(), /^\s*Gem crown/);
  assert.ok(await page.getByRole('button', { name: 'Save avatar' }).isDisabled(), 'it has to be crafted first');
  await page.getByRole('button', { name: 'Hair bow', exact: true }).click();
  assert.match((await on()).join(), /^\s*Hair bow\s*$/);
  assert.ok(await page.getByRole('button', { name: 'Save avatar' }).isEnabled());
  // Nothing free fits a hijab, and it says so.
  await page.getByRole('tab', { name: 'Hair' }).click();
  await page.getByRole('button', { name: 'Hijab', exact: true }).click();
  await page.getByRole('tab', { name: 'On head' }).click();
  assert.ok(await page.getByRole('button', { name: /Cap, not with this look/ }).isDisabled());
  await keep(page, 'desktop-no-fit');
  await page.close();
});

test('a locked color on something out of sight never stops a save', async () => {
  const page = await open('desktop', { xp: 0 });
  await page.getByRole('tab', { name: 'Scarf' }).click();
  await page.getByRole('button', { name: 'Scarf', exact: true }).click();
  await page.getByRole('button', { name: /^Navy/ }).click();
  assert.ok(await page.getByRole('button', { name: 'Save avatar' }).isDisabled());
  await page.getByRole('tab', { name: 'Hair' }).click();
  await page.getByRole('button', { name: 'Hijab', exact: true }).click();
  assert.ok(await page.getByRole('button', { name: 'Save avatar' }).isEnabled());
  await page.close();
});

test('the parts work by keyboard', async () => {
  const page = await open('desktop');
  await page.getByRole('tab', { name: 'Skin' }).focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Eyes');
  assert.equal(await page.getByRole('tab', { name: 'Eyes' }).getAttribute('aria-selected'), 'true');
  await page.keyboard.press('End');
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Backdrop');
  await page.close();
});

test('an API without the new pieces is never offered them', async () => {
  const page = await open('desktop', { old: true });
  assert.equal(await page.getByRole('tab', { name: 'Scarf' }).count(), 0);
  await page.getByRole('tab', { name: 'On head' }).click();
  assert.equal(await page.getByRole('button', { name: 'Cap', exact: true }).count(), 0);
  await page.getByRole('tab', { name: 'Ears' }).click();
  assert.equal(await page.getByRole('button', { name: 'Studs' }).count(), 0);
  assert.equal(await page.getByRole('button', { name: 'Hearing aid' }).count(), 1);
  await page.getByRole('tab', { name: 'How others see me' }).click();
  await page.getByRole('switch', { name: /XP frame/ }).waitFor();
  for (const name of ['My picture shows', 'When someone hovers over my photo', 'Frame style'])
    assert.equal(await page.getByRole('group', { name }).count(), 0, name);
  await page.close();
});

test('the part names fit their buttons on the narrowest phone', async () => {
  const page = await open('smallPhone');
  for (const name of ['Glasses', 'On head', 'Outfit', 'Backdrop'])
    assert.ok(await page.getByRole('tab', { name, exact: true }).evaluate((button) => button.scrollWidth <= button.clientWidth + 1), `${name} fits`);
  await keep(page, 'small-phone-open');
  await page.close();
});

test('on a wide but short window the last choices can be scrolled into view', async () => {
  const page = await open('shortWide');
  for (const name of ['Outfit', 'Hair']) {
    await page.getByRole('tab', { name, exact: true }).click();
    const last = page.getByRole('tabpanel').last().getByRole('button').last();
    await last.evaluate((button) => button.scrollIntoView({ block: 'end' }));
    assert.ok(await inView(last), `${name}: the last choice is in view`);
  }
  await keep(page, 'short-wide-end');
  await page.close();
});

test('every frame fits inside the box that shows how others see me', async () => {
  for (const device of ['desktop', 'phone'])
    for (const xp of [35e3, 70e3, 100e3, 500e3, 1e6, 15e5, 1e7, 1e8]) {
      const page = await open(device, { xp });
      await page.getByRole('tab', { name: 'How others see me' }).click();
      const words = page.getByText('What everyone sees.');
      const frame = page.locator('span[data-on="true"] img:visible').first();
      await frame.evaluate((img) => img.decode());
      const [box, text, drawn] = await Promise.all([words.locator('..').boundingBox(), words.boundingBox(), frame.boundingBox()]);
      const over = [box.x - drawn.x, box.y - drawn.y, drawn.x + drawn.width - text.x, drawn.y + drawn.height - box.y - box.height].map((gap) => Math.round(gap));
      assert.ok(over.every((gap) => gap <= 0), `${device} ${xp} reaches over by ${over}`);
      await page.close();
    }
});

test('the frame colors are a ladder to look at: yours and the next are marked, and only the switch can be pressed', async () => {
  for (const device of ['desktop', 'phone'])
    for (const [xp, yours, next, key] of [
      [0, null, 'Black', null],
      [70_000, 'Rose', 'Purple', 'rose'],
      [1_499_999, 'Vanta Black', 'Red', 'vantaBlack'],
      [2e8, 'Platinum', null, 'platinum']
    ]) {
      const page = await open(device, { xp });
      await page.getByRole('tab', { name: 'How others see me' }).click();
      const ladder = page.getByRole('list', { name: 'Frame colors' });
      const rungs = ladder.getByRole('listitem');
      assert.deepEqual(await rungs.locator('strong').allInnerTexts(), ['Black', 'Rose', 'Purple', 'Navy', 'Vanta Black', 'Red', 'Gold', 'Platinum']);
      assert.equal(await ladder.locator('button').count(), 0);
      for (const [mark, name] of [['Yours', yours], ['Next', next]])
        assert.deepEqual(await rungs.filter({ hasText: mark }).locator('strong').allInnerTexts(), name ? [name] : [], `${xp} ${mark}`);
      assert.equal(await page.getByText('Always my best frame').count(), 0);
      // The picture above wears the very frame the words name.
      await page.getByText(yours ? `Your frame color: ${yours}` : 'No frame color yet').waitFor();
      const worn = await page.locator('span[data-on="true"] img:visible').evaluateAll((all) => [...new Set(all.map((img) => img.getAttribute('src').match(/xp-frames\/([a-zA-Z]+)/)[1]))]);
      assert.deepEqual(worn, key ? [key] : [], `${xp} on the picture`);
      await ladder.scrollIntoViewIfNeeded();
      await keep(page, `${device}-ladder-${xp}`);
      const frame = page.getByRole('switch', { name: /XP frame/ });
      await frame.click();
      await frame.and(page.locator('[aria-checked="false"]')).waitFor();
      await frame.press('Space');
      await frame.and(page.locator('[aria-checked="true"]')).waitFor();
      assert.ok(await frame.evaluate((el) => el === document.activeElement), 'the keyboard stays on the switch');
      assert.deepEqual(await page.evaluate(() => window.sent), ['off', 'auto']);
      await page.close();
    }
});
