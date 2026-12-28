import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const { chromium } = createRequire(import.meta.url)('playwright');
let browser;
let code;

// The real AvatarFrame and its real images, in a real browser.
before(async () => {
  const { outputFiles } = await build({
    stdin: {
      contents: `import React from 'react';
        import { createRoot } from 'react-dom/client';
        import { css } from '@emotion/css';
        import AvatarFrame, { ringFrameOnly, ringFrameOnShortWindow } from '~/components/Avatar/AvatarFrame';
        const root = createRoot(document.getElementById('app'));
        window.draw = (size, { ringOnly, shortWindow, ...props }) => root.render(
          <div className={shortWindow ? css(ringFrameOnShortWindow(shortWindow)) : ringOnly ? css(ringFrameOnly) : ''} style={{ position: 'relative', margin: 100, width: size, height: size, containerType: 'inline-size' }}>
            <AvatarFrame {...props} />
          </div>
        );`,
      resolveDir: root,
      loader: 'tsx'
    },
    bundle: true,
    write: false,
    alias: { '~': path.join(root, 'src') },
    define: { 'process.env.NODE_ENV': '"production"' }
  });
  code = outputFiles[0].text;
  browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
  });
});

after(() => browser?.close());

async function open(deviceScaleFactor = 2) {
  const page = await browser.newPage({ deviceScaleFactor });
  const files = [];
  const held = [];
  let hold = false;
  let failing = false;
  await page.route('http://site.test/**', async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/') {
      return route.fulfill({
        contentType: 'text/html',
        body: `<!doctype html><style>html{font-size:10px}</style><div id="app"></div>`
      });
    }
    files.push(path.basename(pathname));
    if (failing) return route.abort();
    if (hold) await new Promise((release) => held.push(release));
    return route.fulfill({ path: path.join(root, 'public', pathname) });
  });
  await page.goto('http://site.test/');
  await page.addScriptTag({ content: code });
  return {
    files,
    hold: () => (hold = true),
    fail: () => (failing = true),
    release: () => {
      hold = false;
      held.splice(0).forEach((go) => go());
    },
    draw: async (size, props) => {
      await page.evaluate(([s, p]) => window.draw(s, p), [size, props]);
      await page.waitForTimeout(250);
    },
    settle: () => page.waitForTimeout(400),
    scaling: (file) =>
      page.evaluate((name) => {
        const image = [...document.querySelectorAll('#app img')].find(
          (img) => img.src.endsWith('/' + name) && img.getClientRects().length
        );
        return image && getComputedStyle(image).imageRendering;
      }, file),
    count: (selector) => page.locator(selector).count(),
    // The drawings that can be seen, by file name.
    seen: () =>
      page.evaluate(() =>
        [...document.querySelectorAll('img')]
          .filter((img) => {
            const { display, visibility } = getComputedStyle(img);
            return display !== 'none' && visibility !== 'hidden' && img.naturalWidth;
          })
          .map((img) => img.currentSrc.split('/').pop())
      ),
    ringShown: () =>
      page.evaluate(
        () => getComputedStyle(document.querySelector('span')).display !== 'none'
      ),
    close: () => page.close()
  };
}

test('only the drawing on show is downloaded, at every size and in both styles', async () => {
  for (const [size, art, dpr, expected] of [
    [180, 'painted', 2, ['gold-640.webp']],
    [84, 'painted', 2, ['gold-320.webp']],
    [180, 'pixel', 2, ['gold.png']],
    [52, 'painted', 2, ['gold-small.webp']],
    [40, 'pixel', 2, ['gold-small.png']],
    [28, 'painted', 2, []],
    [28, 'pixel', 2, []]
  ]) {
    const page = await open(dpr);
    await page.draw(size, { frame: 'gold', art });
    assert.deepEqual(page.files, expected, `${art} at ${size}`);
    assert.deepEqual(await page.seen(), expected, `${art} at ${size}`);
    assert.equal(await page.ringShown(), expected.length === 0);
    await page.close();
  }
});

test('the simple frame stays the small drawing, sharp, at a large size', async () => {
  for (const [size, art, expected] of [
    [120, 'painted', ['gold-small-400.webp']],
    [120, 'pixel', ['gold-small.png']],
    [52, 'painted', ['gold-small.webp']]
  ]) {
    const page = await open();
    await page.draw(size, { frame: 'gold', art, simple: true });
    assert.deepEqual(page.files, expected, `${art} at ${size}`);
    assert.deepEqual(await page.seen(), expected, `${art} at ${size}`);
    await page.close();
  }
});

test('only the big pixel drawing is scaled with hard edges', async () => {
  const page = await open();
  await page.draw(120, { frame: 'gold', art: 'pixel' });
  assert.equal(await page.scaling('gold.png'), 'pixelated');
  await page.draw(120, { frame: 'gold', art: 'pixel', simple: true });
  assert.equal(await page.scaling('gold-small.png'), 'auto');
  await page.close();
});

test('a place too tight for a drawing wears the ring and downloads nothing', async () => {
  for (const size of [40, 120]) {
    const page = await open();
    await page.draw(size, { frame: 'gold', art: 'painted', ringOnly: true });
    assert.deepEqual(page.files, [], `at ${size}`);
    assert.equal(await page.ringShown(), true, `at ${size}`);
    await page.close();
  }
});

test('changing the style keeps the old frame until the new one is ready', async () => {
  const page = await open();
  await page.draw(180, { frame: 'gold', art: 'painted' });
  page.hold();
  await page.draw(180, { frame: 'gold', art: 'pixel' });
  assert.deepEqual(await page.seen(), ['gold-640.webp']);
  page.release();
  await page.settle();
  assert.deepEqual(await page.seen(), ['gold.png']);
  await page.draw(180, { frame: 'gold', art: 'painted' });
  assert.deepEqual(await page.seen(), ['gold-640.webp']);
  await page.close();
});

test('a new style that fails to load leaves the old frame in place', async () => {
  const page = await open();
  await page.draw(180, { frame: 'gold', art: 'painted' });
  page.fail();
  await page.draw(180, { frame: 'gold', art: 'pixel' });
  await page.settle();
  assert.deepEqual(await page.seen(), ['gold-640.webp']);
  await page.close();
});

test('a picture reused for another member shows only their tier', async () => {
  const page = await open();
  await page.draw(52, { frame: 'gold', art: 'painted' });
  await page.draw(52, { frame: 'black', art: 'pixel' });
  assert.deepEqual(await page.seen(), ['black-small.png']);
  assert.deepEqual(page.files, ['gold-small.webp', 'black-small.png']);
  await page.close();
});

test('a style changed before any drawing loaded leaves only the new one', async () => {
  const page = await open();
  await page.draw(28, { frame: 'gold', art: 'painted' });
  await page.draw(28, { frame: 'gold', art: 'pixel' });
  await page.draw(52, { frame: 'gold', art: 'pixel' });
  assert.deepEqual(page.files, ['gold-small.png']);
  assert.deepEqual(await page.seen(), ['gold-small.png']);
  await page.close();
});

test('a tier this page does not know shows no frame', async () => {
  const page = await open();
  await page.draw(180, { frame: 'mythril', art: 'painted' });
  assert.deepEqual(page.files, []);
  assert.equal(await page.count('#app img, #app span'), 0);
  await page.draw(180, { frame: 'gold', art: 'pixel' });
  assert.deepEqual(page.files, ['gold.png']);
  await page.close();
});

test('a window too short for a drawing gets the ring, also where the site is enlarged', async () => {
  const page = await browser.newPage();
  await page.route('http://site.test/**', (route) => {
    const { pathname } = new URL(route.request().url());
    return pathname === '/'
      ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><style>html{font-size:10px}</style><div id="app"></div>' })
      : route.fulfill({ path: path.join(root, 'public', pathname) });
  });
  await page.goto('http://site.test/');
  await page.addScriptTag({ content: code });
  await page.evaluate(() => window.draw(100, { frame: 'gold', art: 'painted', simple: true, shortWindow: { phone: 620, computer: 740 } }));
  for (const [width, height, ring] of [
    [375, 620, true], [375, 621, false], [767, 740, false], [768, 740, true],
    [1512, 740, true], [1512, 741, false], [1513, 740, true], [1920, 939, true], [1920, 940, false],
    [2560, 1110, true], [2560, 1111, false]
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(50);
    const drawn = await page.locator('#app img:visible').count();
    assert.equal(drawn, ring ? 0 : 1, `${width}x${height}`);
    const rings = await page.locator('#app span').evaluateAll((spans) => spans.filter((span) => span.style.boxShadow && getComputedStyle(span).display !== 'none').length);
    assert.equal(rings, ring ? 1 : 0, `ring at ${width}x${height}`);
  }
  await page.close();
});
