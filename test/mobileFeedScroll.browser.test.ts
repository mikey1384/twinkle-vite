import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));

async function launchBrowser() {
  if (process.env.CHROME_BIN) {
    return chromium.launch({ executablePath: process.env.CHROME_BIN });
  }
  return chromium
    .launch()
    .catch(() => chromium.launch({ channel: 'chrome' }));
}

const { chromium } = createRequire(import.meta.url)(
  process.env.PLAYWRIGHT_MODULE || `${homedir()}/.npm-packages/lib/node_modules/playwright`
);

const fixture = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import MediaFrame from '~/components/MediaFrame';
import { useCardWindow } from '~/containers/Home/Stories/hooks/useCardWindow';

const root = createRoot(document.querySelector('#fixture'));
window.render = (child) => flushSync(() => root.render(child));
window.frame = (fit, src) => window.render(
  <MediaFrame fit={fit} src={src} alt="photo" maxHeight="320px" mobileMaxHeight="192px" />
);
function Card({ cacheKey, alwaysShow }) {
  const { visibilityRef, panelRef, placeholderHeight, contentShown } =
    useCardWindow({ cacheKey, alwaysShow, measureBeforeHide: true });
  return <div ref={visibilityRef}>
    {contentShown ? <div id="panel" key="panel" ref={panelRef} style={{padding: 10, boxSizing:'border-box'}}>
      <div style={{height: 'var(--body, 380px)'}} />
    </div> : <div id="placeholder" style={{ height: placeholderHeight }} />}
  </div>;
}
window.card = (key = 'content-panel:picture:42', alwaysShow = false) => window.render(<Card cacheKey={key} alwaysShow={alwaysShow} />);
`;

test('MediaFrame reserves cached proportions and card windows preserve reading position', async () => {
  const script = buildSync({
    stdin: { contents: fixture, resolveDir: repoRoot, loader: 'tsx' },
    bundle: true, write: false,
    define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' }
  }).outputFiles[0].text;
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 700 } });
    page.setDefaultTimeout(5000);
    await page.setContent(`<style>
      * { margin: 0; overflow-anchor: none }
      html { font-size: 8px }
      #fixture { width: 302px; height: 120px }
    </style><div id="App"><div id="fixture"></div><div id="after" style="height:5000px"></div></div>`);
    await page.addScriptTag({ content: script });
    let requests = 0;
    await page.route('https://fixture.test/**', (route: any) => {
      if (++requests > 1) return;
      return route.fulfill({
        contentType: 'image/svg+xml', headers: { 'cache-control': 'no-store' },
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="300"/>'
      });
    });
    const src = 'https://fixture.test/landscape.svg';
    await page.evaluate(`frame('natural', '${src}')`);
    await page.waitForSelector('[data-loaded=true]');
    const height = () => page.locator('[data-media-frame]').evaluate((el: HTMLElement) => el.offsetHeight);
    assert.equal(await height(), 152);
    // Keep the remounted DOM image pending even when Chromium reuses its
    // decoded resource in memory. React still sees the same source key.
    await page.evaluate(`render(null);
      const descriptor = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
      Object.defineProperty(HTMLImageElement.prototype, 'src', {
        ...descriptor, set(url) { descriptor.set.call(this, url + '?pending'); }
      });
    `);
    await page.evaluate(`frame('natural', '${src}')`);
    await page.waitForFunction(() => !(document.querySelector('.media-frame__image') as HTMLImageElement).complete);
    assert.equal(await height(), 152);
    assert.equal(await page.locator('.media-frame__image').getAttribute('loading'), 'eager');
    assert.equal(await page.locator('.media-frame__backdrop').count(), 1);
    await page.evaluate(`frame('clamp', '${src}')`);
    await page.locator('#fixture').evaluate((el: HTMLElement) => { el.style.width = '502px'; });
    assert.equal(await height(), 192);
    await page.setViewportSize({ width: 900, height: 700 });
    assert.equal(await height(), 252);
    await page.evaluate(`frame('fill', '${src}')`);
    assert.equal(await height(), 120);
    await page.evaluate(`frame('natural', '${src}?new')`);
    assert.equal(await page.locator('.media-frame__image').getAttribute('loading'), 'lazy');
    assert.equal(await page.locator('.media-frame__backdrop').count(), 0);

    await page.evaluate(`
      CSS.supports = () => false;
      document.querySelector('#fixture').style.height = 'auto';
      window.roots = [];
      window.IntersectionObserver = class extends IntersectionObserver {
        constructor(cb, opts) {
          super(cb, opts);
          roots.push([opts.root?.id || null, opts.rootMargin]);
        }
      };
      card();
    `);
    await page.waitForSelector('#panel');
    await page.evaluate('scrollTo(0, 1500)');
    await page.waitForSelector('#placeholder');
    assert.equal(await page.evaluate('document.querySelector("#placeholder").offsetHeight'), 400);
    await page.evaluate(`
      window.dispatchEvent(new Event('touchstart'));
      document.body.style.setProperty('--body', '180px');
      scrollTo(0, 1100);
    `);
    await page.waitForSelector('#panel');
    await page.waitForTimeout(550);
    // Hydration changing cacheKey mid-gesture must not drop an active floor early.
    await page.evaluate("card('hydrated-mid-touch')");
    await page.evaluate('Promise.resolve()');
    assert.equal(await page.evaluate('document.querySelector("#panel").style.minHeight'), '400px');
    assert.equal(await page.evaluate('scrollY'), 1100);
    await page.evaluate("window.dispatchEvent(new Event('touchend'))");
    await page.waitForFunction(() => window.scrollY === 900);
    await page.evaluate('document.body.style.setProperty("--body", "280px")');
    await page.waitForFunction(() => window.scrollY === 1000);
    await page.evaluate(`document.body.style.setProperty('--body', '330px'); card('hydrated')`);
    await page.waitForFunction(() => window.scrollY === 1050);
    // Return to a populated cache key on the very same panel.
    assert.equal(await page.evaluate(`(() => {
      const panel = document.querySelector('#panel');
      card();
      return panel === document.querySelector('#panel') && !panel.style.minHeight;
    })()`), true);
    await page.evaluate('scrollTo(0, 1800)');
    await page.waitForSelector('#placeholder');
    await page.evaluate(`
      window.standIn = document.querySelector('#placeholder');
      document.querySelector('#fixture').style.width = '420px';
      document.body.style.setProperty('--body', '230px');
    `);
    await page.waitForFunction('standIn.offsetWidth === 420');
    await page.evaluate('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))');
    assert.equal(await page.evaluate('standIn.isConnected && standIn.offsetHeight'), 350);
    // A brand-new unmeasured cacheKey while off-screen must NOT inherit the old key's height.
    assert.equal(await page.evaluate(`(() => {
      card('fresh-digest-key');
      return !!document.querySelector('#panel');
    })()`), true);
    await page.waitForSelector('#placeholder');
    assert.equal(await page.evaluate('document.querySelector("#placeholder").offsetHeight'), 250);
    // Rotating while off-screen keeps the measured estimate without remounting,
    // and drops the stale floor when the card later enters the render window.
    await page.evaluate(`
      window.standIn = document.querySelector('#placeholder');
      document.querySelector('#fixture').style.width = '460px';
    `);
    await page.waitForFunction('standIn.offsetWidth === 460');
    await page.evaluate('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))');
    assert.equal(await page.evaluate('standIn.isConnected && standIn.offsetHeight'), 250);
    await page.evaluate(`
      document.body.style.setProperty('--body', '130px');
      scrollTo(0, 950);
    `);
    await page.waitForSelector('#panel');
    assert.equal(await page.evaluate('document.querySelector("#panel").style.minHeight'), '');
    await page.waitForFunction('scrollY === 850');
    await page.evaluate(`
      document.querySelector('#App').style.cssText = 'height:700px;overflow-y:auto';
      document.querySelector('#fixture').style.width = '350px';
    `);
    await page.waitForFunction("roots.some(([id]) => id === 'App')");
    assert.deepEqual(await page.evaluate('[roots[0], roots.at(-1)]'), [
      [null, '800px 0px 400px 0px'], ['App', '800px 0px 400px 0px']
    ]);
    await page.evaluate(`
      render(null);
      document.body.style.setProperty('--body', '230px');
      window.observerCount = roots.length;
      card('showcase', true);
      document.querySelector('#App').scrollTop = 1800;
    `);
    await page.waitForSelector('#panel');
    await page.evaluate('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))');
    await page.evaluate(`
      window.dispatchEvent(new Event('touchstart'));
      document.body.style.setProperty('--body', '330px');
    `);
    await page.waitForFunction('document.querySelector("#panel").offsetHeight === 350');
    await page.waitForTimeout(1100);
    assert.equal(await page.evaluate('document.querySelector("#App").scrollTop'), 1800);
    assert.equal(await page.evaluate('roots.length === observerCount && !!document.querySelector("#panel")'), true);
    await page.evaluate("window.dispatchEvent(new Event('touchend'))");
    await page.waitForFunction('document.querySelector("#App").scrollTop === 1900');
    // Simulate complete images without load events, then force eviction.
    // A hit on the oldest source must refresh its recency.
    const cached = await page.evaluate(`(() => {
      render(null);
      let complete = true;
      Object.defineProperties(HTMLImageElement.prototype, {
        src: { set() {} },
        complete: { get: () => complete },
        naturalWidth: { get: () => 400 },
        naturalHeight: { get: () => 200 }
      });
      function inspect(i) {
        frame('clamp', 'memory-' + i);
        const ratio = document.querySelector('.media-frame__image').style.aspectRatio;
        if (!ratio) return null;
        const [width, height = 1] = ratio.split('/').map(Number);
        return width / height;
      }
      const first = inspect(0);
      for (let i = 1; i < 600; i++) inspect(i);
      inspect(0);
      inspect(600);
      render(null);
      complete = false;
      return [first, inspect(0), inspect(1)];
    })()`);
    assert.deepEqual(cached, [2, 2, null]);
  } finally {
    await browser.close();
  }
});

test('restore ownership ends on cancellation, teardown, timeout and setup failure', async () => {
  const script = buildSync({
    stdin: {
      resolveDir: repoRoot,
      loader: 'tsx',
      contents: `
        import React from 'react';
        import { createRoot } from 'react-dom/client';
        import { flushSync } from 'react-dom';
        import { MemoryRouter } from 'react-router-dom';
        import { useScrollAnchorRestoration, seedSavedScrollAnchor } from '~/helpers/hooks/useScrollAnchorRestoration';
        import { scrollAnchorRestoreIsActive, cancelScrollAnchorRestores } from '~/helpers/scrollAnchorRestorationCoordinator';

        function List({ anchorKey }) {
          const containerRef = React.useRef(null);
          useScrollAnchorRestoration({
            anchorKey, containerRef, itemsReady: true, initialScroll: { type: 'preserve' }
          });
          return <div ref={containerRef} data-scroll-anchor-id="item" />;
        }
        const root = createRoot(document.body, {
          onUncaughtError(error) { window.setupError = error.message; }
        });
        window.active = scrollAnchorRestoreIsActive;
        window.cancelRestore = cancelScrollAnchorRestores;
        window.mount = (key) => {
          seedSavedScrollAnchor({ anchorKey: key, primaryId: 'item', offset: 0, scrollTop: 0 });
          flushSync(() => root.render(<MemoryRouter><List anchorKey={key} /></MemoryRouter>));
        };
        window.clearList = () => flushSync(() => root.render(null));
      `
    },
    bundle: true, write: false,
    define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' }
  }).outputFiles[0].text;
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(5000);
    await page.addScriptTag({ content: script });
    for (const action of ['cancelRestore()', 'clearList()', 'timeout']) {
      assert.equal(await page.evaluate(`mount('${action}'); active()`), true);
      if (action === 'timeout') await page.waitForFunction('!active()');
      else await page.evaluate(action);
      assert.equal(await page.evaluate('active()'), false);
      await page.evaluate('clearList()');
    }
    await page.evaluate(`
      window.MutationObserver = class extends MutationObserver {
        observe() { throw new Error('observer setup failed'); }
      };
      mount('throw');
    `);
    await page.waitForFunction("window.setupError === 'observer setup failed'");
    assert.equal(await page.evaluate('active()'), false);
  } finally {
    await browser.close();
  }
});
