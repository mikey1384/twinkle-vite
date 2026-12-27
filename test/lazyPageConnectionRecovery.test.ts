import test from 'node:test';
import assert from 'node:assert/strict';

// 12-25 (a signed-out visitor's iPhone): one of the 95 files behind a video
// page failed to download, and failed again after Reload. Safari keeps a failed
// shared file for the page's life and never names it in the import error.

const PAGE = 'https://www.twin-kle.com';
const SHARED = `${PAGE}/assets/base-DTzaVxil.js`;
const SAFARI_ERROR = () =>
  new TypeError('Importing a module script failed.');
const helpers = await import('../src/helpers/lazyImportHelpers');

function installPage({
  touched = false,
  scrollY = 0,
  appScrollTop = 0,
  fileOk = true
} = {}) {
  helpers.resetLazyImportRecoveryStateForTests();
  const store = new Map<string, string>();
  const replaced: string[] = [];
  const downloads: string[] = [];
  const doc = Object.assign(new EventTarget(), {
    visibilityState: 'visible',
    body: null,
    documentElement: { outerHTML: '' },
    getElementById: (id: string) =>
      id === 'App' ? { scrollTop: appScrollTop } : null,
    querySelector: () => null,
    querySelectorAll: () => []
  });
  const win = Object.assign(new EventTarget(), {
    scrollY,
    location: {
      href: `${PAGE}/videos/27544`,
      origin: PAGE,
      pathname: '/videos/27544',
      replace: (url: string) => replaced.push(url),
      reload: () => replaced.push('reload')
    },
    sessionStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key)
    },
    // only the "reload never happened" timer: run it at once
    setTimeout: (run: () => void) => setTimeout(run, 0),
    clearTimeout
  });
  const activation = { hasBeenActive: touched };
  Object.assign(globalThis, { window: win, document: doc });
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { onLine: true, userActivation: activation }
  });
  (globalThis as any).fetch = async (url: string, init: RequestInit) => {
    // the stale-chunk probe: the file is still deployed
    if (init?.cache !== 'reload') {
      return new Response('', {
        headers: { 'content-type': 'application/javascript' }
      });
    }
    downloads.push(url);
    return new Response('x', { status: fileOk ? 200 : 503 });
  };
  return { replaced, downloads, activation };
}

function failPreload(href = SHARED, rel = 'modulepreload') {
  helpers.noteFailedPreload({ target: { tagName: 'LINK', rel, href } });
}

function loadPage(importer: () => Promise<unknown>) {
  return helpers.importWithRecovery(importer, undefined, { isPage: true });
}

const alwaysFails = async () => {
  failPreload();
  throw SAFARI_ERROR();
};

test('a page asks again in place before anyone sees an error', async () => {
  const page = installPage();
  let calls = 0;
  const loaded = await loadPage(async () => {
    calls += 1;
    if (calls < 3) throw SAFARI_ERROR();
    return { default: 'page' };
  });
  assert.deepEqual(loaded, { default: 'page' });
  assert.equal(calls, 3);
  assert.deepEqual(page.replaced, []);
});

test('a just-opened page downloads the failed file again, then reloads once', async () => {
  const page = installPage();
  await assert.rejects(loadPage(alwaysFails));
  assert.ok(page.downloads.includes(SHARED));
  assert.equal(page.replaced.length, 1);
  assert.match(page.replaced[0], /_twinkleLazyImportReload=\d+/);
  // the reloaded page fails too: no loop
  window.location.href = page.replaced[0];
  await assert.rejects(loadPage(alwaysFails));
  assert.equal(page.replaced.length, 1);
});

for (const [name, state] of [
  ['touched', { touched: true }],
  ['scrolled', { scrollY: 300 }],
  ['scrolled desktop', { appScrollTop: 300 }],
  ['still disconnected', { fileOk: false }]
] as const) {
  test(`a ${name} page never reloads by itself and names the failed file`, async () => {
    const page = installPage(state);
    await assert.rejects(loadPage(alwaysFails), (error: any) => {
      assert.equal(error.name, 'LazyLoadConnectionError');
      assert.equal(error.chunkUrl, SHARED);
      return true;
    });
    assert.deepEqual(page.replaced, []);
  });
}

test('a tap on the reloading screen does not cancel the reload', async () => {
  const page = installPage();
  const download = globalThis.fetch;
  (globalThis as any).fetch = async (url: string, init: RequestInit) => {
    if (init?.cache === 'reload') page.activation.hasBeenActive = true;
    return download(url, init);
  };
  await assert.rejects(loadPage(alwaysFails));
  assert.equal(page.replaced.length, 1);
});

test('parts of a page that fail together share one recovery', async () => {
  const page = installPage();
  const order: string[] = [];
  const replace = window.location.replace;
  window.location.replace = (url: string) => {
    order.push('reload');
    replace(url);
  };
  const part = () => loadPage(alwaysFails).catch(() => order.push('error'));
  await Promise.all([part(), part(), part()]);
  assert.equal(page.replaced.length, 1);
  assert.deepEqual(order, ['reload', 'error', 'error', 'error']);
});

test('a cached export mismatch never gets a second reload as a dropped connection', async () => {
  const page = installPage();
  window.sessionStorage.setItem(
    'twinkleLazyImportReloadCounts',
    JSON.stringify({ '/videos/27544': 1 })
  );
  await assert.rejects(
    loadPage(async () => {
      throw new SyntaxError(
        "The requested module './base-DTzaVxil.js' does not provide an export named 'a'"
      );
    })
  );
  assert.deepEqual(page.replaced, []);
});

test('a file that fails while the others download is repaired before the reload', async () => {
  const page = installPage();
  const download = globalThis.fetch;
  const late = `${PAGE}/assets/late.js`;
  (globalThis as any).fetch = async (url: string, init: RequestInit) => {
    if (init?.cache === 'reload' && url === SHARED) failPreload(late);
    return download(url, init);
  };
  await assert.rejects(loadPage(alwaysFails));
  assert.ok(page.downloads.includes(late));
  assert.equal(page.replaced.length, 1);
});

test('a report names only the file that is still broken', async () => {
  const page = installPage();
  const download = globalThis.fetch;
  (globalThis as any).fetch = async (url: string, init: RequestInit) =>
    init?.cache === 'reload' && url === SHARED
      ? new Response('', { status: 503 })
      : download(url, init);
  await assert.rejects(
    loadPage(async () => {
      failPreload(`${PAGE}/assets/one.js`);
      failPreload(SHARED);
      failPreload(`${PAGE}/assets/two.js`);
      throw SAFARI_ERROR();
    }),
    (error: any) => error.chunkUrl === SHARED
  );
  assert.deepEqual(page.replaced, []);
  assert.equal(helpers.describeFailedPreloads(), '/assets/base-DTzaVxil.js');
  assert.equal(
    page.downloads.length,
    2,
    'files are not all tried a second time when one stays broken'
  );
});

test('when only the page file stays broken, the repaired shared file is not blamed', async () => {
  const page = installPage();
  const chunk = `${PAGE}/assets/Page-ABC.js`;
  const download = globalThis.fetch;
  (globalThis as any).fetch = async (url: string, init: RequestInit) =>
    init?.cache === 'reload' && url === chunk
      ? new Response('', { status: 503 })
      : download(url, init);
  await assert.rejects(
    loadPage(async () => {
      failPreload();
      throw new TypeError(
        `Failed to fetch dynamically imported module: ${chunk}`
      );
    }),
    (error: any) => error.chunkUrl === chunk
  );
  assert.deepEqual(page.replaced, []);
  assert.equal(helpers.describeFailedPreloads(), '');
});

test('a second repair pass that fails stops the reload', async () => {
  const page = installPage();
  const download = globalThis.fetch;
  const late = `${PAGE}/assets/late.js`;
  (globalThis as any).fetch = async (url: string, init: RequestInit) => {
    if (init?.cache === 'reload' && url === late) {
      return new Response('', { status: 503 });
    }
    if (init?.cache === 'reload' && url === SHARED) failPreload(late);
    return download(url, init);
  };
  await assert.rejects(loadPage(alwaysFails));
  assert.deepEqual(page.replaced, []);
});

test('a file already downloaded again is not downloaded twice', async () => {
  const page = installPage({ touched: true });
  failPreload(`${PAGE}/assets/one.js`);
  await helpers.reloadForLazyImportRecovery();
  failPreload(`${PAGE}/assets/two.js`);
  await helpers.reloadForLazyImportRecovery();
  assert.deepEqual(page.downloads, [
    `${PAGE}/assets/one.js`,
    `${PAGE}/assets/two.js`
  ]);
});

test('a failed stylesheet is never retried in place', async () => {
  installPage({ touched: true });
  let calls = 0;
  await assert.rejects(
    loadPage(async () => {
      calls += 1;
      throw new Error('Unable to preload CSS for /assets/index-DqiQ_pWg.css');
    })
  );
  assert.equal(calls, 1);
});

test('Reload downloads every failed file, not only the last eight', async () => {
  const page = installPage({ touched: true });
  for (let index = 0; index < 95; index += 1) {
    failPreload(`${PAGE}/assets/shared-${index}.js`);
  }
  await helpers.reloadForLazyImportRecovery();
  assert.equal(page.downloads.length, 95);
  assert.equal(page.replaced.length, 1);
});

test('only our own failed files are remembered, and a report lists five', () => {
  installPage();
  failPreload('https://other.test/assets/foreign.js');
  failPreload(SHARED, 'icon');
  helpers.noteFailedPreload({ target: { tagName: 'IMG', href: SHARED } });
  helpers.noteFailedPreload({ target: null });
  assert.equal(helpers.describeFailedPreloads(), '');
  for (let index = 0; index < 7; index += 1) {
    failPreload(`${PAGE}/assets/shared-${index}.js`);
  }
  assert.equal(
    helpers.describeFailedPreloads(),
    '/assets/shared-6.js, /assets/shared-5.js, /assets/shared-4.js, /assets/shared-3.js, /assets/shared-2.js and 2 more'
  );
});

test('a cut-off file Chrome does not name: every file behind the page is downloaded again', async () => {
  const page = installPage();
  (document as any).querySelectorAll = (selector: string) =>
    selector === 'link[rel="modulepreload"]'
      ? [{ href: SHARED }, { href: 'https://example.com/assets/other-abc.js' }]
      : [];
  const cutOff = async () => {
    throw new SyntaxError('Unexpected end of input');
  };
  await assert.rejects(loadPage(cutOff));
  assert.deepEqual(page.downloads, [SHARED]);
  assert.equal(page.replaced.length, 1);
});

test('a cut-off file the browser names is the only one downloaded again', async () => {
  const page = installPage();
  (document as any).querySelectorAll = (selector: string) =>
    selector === 'link[rel="modulepreload"]' ? [{ href: SHARED }] : [];
  const named = `${PAGE}/assets/index-Bh0pTJd-.js`;
  await assert.rejects(
    loadPage(async () => {
      throw Object.assign(new SyntaxError('Unexpected end of script'), {
        sourceURL: named
      });
    })
  );
  assert.deepEqual(page.downloads, [named]);
});
