import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// 11-09 (Blackstar): a request-helper chunk failed to download while her
// phone had the site in the background, the failure was kept, and every later
// upload showed the raw "Failed to fetch dynamically imported module: <url>".

const PAGE = 'https://www.twin-kle.com';
const CHUNK = `${PAGE}/assets/content-CA8FY4Cc.js`;

function chunkError(url = CHUNK) {
  return new TypeError(`Failed to fetch dynamically imported module: ${url}`);
}

function installBrowserStubs({ chunkStatus = 200, html = '' } = {}) {
  helpers.resetLazyImportRecoveryStateForTests();
  const store = new Map<string, string>();
  const replaced: string[] = [];
  const doc = Object.assign(new EventTarget(), {
    visibilityState: 'visible',
    body: null,
    documentElement: { outerHTML: html },
    getElementById: () => null
  });
  const win = Object.assign(new EventTarget(), {
    location: {
      href: `${PAGE}/chat/reflections`,
      origin: PAGE,
      pathname: '/chat/reflections',
      replace: (url: string) => replaced.push(url),
      reload: () => replaced.push('reload')
    },
    sessionStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key)
    },
    setTimeout,
    clearTimeout
  });
  Object.assign(globalThis, { window: win, document: doc });
  // the stale probe (HEAD on the chunk)
  (globalThis as any).fetch = async () =>
    new Response('', {
      status: chunkStatus,
      headers: { 'content-type': 'application/javascript' }
    });
  return {
    replaced,
    setVisibility(next: 'visible' | 'hidden') {
      doc.visibilityState = next;
      doc.dispatchEvent(new Event('visibilitychange'));
    }
  };
}

// stands in for the browser's import of a fresh copy of the failed chunk
function freshCopies(results: unknown[]) {
  const requested: string[] = [];
  return {
    requested,
    options: {
      isUsable: (loaded: any) => typeof loaded?.default === 'function',
      load: async (url: string) => {
        requested.push(url);
        const next = results.shift();
        if (next === 'fail' || next === undefined) throw chunkError(url);
        return next;
      }
    }
  };
}

const factory = () => ({});
const helpers = await import('../src/helpers/lazyImportHelpers');
const { setClientTraceSink } = await import('../src/helpers/clientTraceBus');

test('a request helper retries with a fresh copy and loads without a reload', async () => {
  const browser = installBrowserStubs();
  const fresh = freshCopies(['fail', { default: factory }]);
  let calls = 0;
  const loaded = await helpers.importWithRecovery(async () => {
    calls += 1;
    throw chunkError();
  }, fresh.options);
  assert.deepEqual(loaded, { default: factory });
  assert.equal(calls, 1, 'the kept failure is not asked for again');
  assert.equal(fresh.requested.length, 2);
  for (const url of fresh.requested) {
    assert.match(
      url,
      /^https:\/\/www\.twin-kle\.com\/assets\/content-CA8FY4Cc\.js\?twinkleRetry=\w+$/
    );
  }
  assert.notEqual(fresh.requested[0], fresh.requested[1]);
  assert.deepEqual(browser.replaced, []);
});

test('fresh-copy URLs are never reused, even on a later call', async () => {
  installBrowserStubs();
  const fresh = freshCopies([]);
  const fail = async () => {
    throw chunkError();
  };
  await assert.rejects(helpers.importWithRecovery(fail, fresh.options));
  await assert.rejects(helpers.importWithRecovery(fail, fresh.options));
  assert.equal(fresh.requested.length, 6);
  assert.equal(new Set(fresh.requested).size, 6);
});

test('a fresh copy that is not what the importer returns is never used', async () => {
  const browser = installBrowserStubs();
  // e.g. an importer that reshapes the module: import(...).then(m => m.i)
  const fresh = freshCopies([{ i: factory }]);
  let calls = 0;
  await assert.rejects(
    helpers.importWithRecovery(async () => {
      calls += 1;
      throw chunkError();
    }, fresh.options),
    (error: any) => error.name === 'LazyLoadConnectionError'
  );
  assert.equal(fresh.requested.length, 1, 'no second fresh copy');
  assert.equal(calls, 1, 'the kept failure is not asked for again');
  assert.deepEqual(browser.replaced, []);
});

test('page components never load a fresh copy and never reload for a dropped connection', async () => {
  const browser = installBrowserStubs();
  let calls = 0;
  await assert.rejects(
    helpers.importWithRecovery(async () => {
      calls += 1;
      throw chunkError();
    }),
    (error: any) => {
      assert.equal(error.name, 'LazyLoadConnectionError');
      assert.doesNotMatch(error.message, /https?:|assets\/|dynamically/);
      assert.match(error.message, /connection dropped/);
      assert.equal(helpers.isLazyImportLoadError(error), true);
      assert.equal(error.cause?.message.includes(CHUNK), true);
      return true;
    }
  );
  // retrying the importer would only get the kept failure back (review r2)
  assert.equal(calls, 1);
  assert.deepEqual(browser.replaced, [], 'typed work is never dropped');
});

test('a retry waits while the page is in the background', async () => {
  const browser = installBrowserStubs();
  const fresh = freshCopies([{ default: factory }]);
  let settled = false;
  const loading = helpers
    .importWithRecovery(async () => {
      browser.setVisibility('hidden');
      throw chunkError();
    }, fresh.options)
    .then((value) => {
      settled = true;
      return value;
    });
  await new Promise((resolve) => setTimeout(resolve, 1500));
  assert.deepEqual(fresh.requested, [], 'no retry while hidden');
  assert.equal(settled, false);
  browser.setVisibility('visible');
  assert.deepEqual(await loading, { default: factory });
  assert.equal(fresh.requested.length, 1);
});

test('a chunk a newer deploy removed still reloads (capped)', async () => {
  const browser = installBrowserStubs({ chunkStatus: 404 });
  helpers
    .importWithRecovery(async () => {
      throw chunkError();
    })
    .catch(() => {});
  await new Promise((resolve) => setTimeout(resolve, 300));
  assert.equal(browser.replaced.length, 1);
  assert.match(browser.replaced[0], /_twinkleLazyImportReload=\d+/);
});

test('a reload that never happens (Stay on "Leave site?") fails in plain words', async () => {
  const browser = installBrowserStubs({ chunkStatus: 404 });
  const started = Date.now();
  await assert.rejects(
    helpers.importWithRecovery(async () => {
      throw chunkError();
    }),
    (error: any) => error.name === 'LazyLoadConnectionError'
  );
  assert.equal(browser.replaced.length, 1, 'the reload was asked for');
  assert.ok(Date.now() - started >= 14_000, 'after the overlay gives up');
});

test('the raw recover call never reloads for a dropped connection', async () => {
  const browser = installBrowserStubs();
  // Header/index.tsx passes request failures straight in
  assert.equal(await helpers.recoverFromLazyImportLoadError(chunkError()), false);
  assert.equal(
    await helpers.recoverFromLazyImportLoadError(
      new helpers.LazyLoadConnectionError(chunkError())
    ),
    false
  );
  assert.deepEqual(browser.replaced, []);
});

test('the stale check accepts the deployment asset origin', () => {
  const source = readFileSync(
    new URL('../src/helpers/lazyImportHelpers.ts', import.meta.url),
    'utf8'
  );
  assert.match(source, /if \(!isOwnAssetOrigin\(url\.origin\)\) return false;/);
  assert.match(source, /new URL\(import\.meta\.url\)\.origin/);
  assert.doesNotMatch(source, /url\.origin !== window\.location\.origin/);
});

test('request helpers check the fresh copy and never keep a failure', () => {
  const source = readFileSync(
    new URL('../src/contexts/requestHelpers/index.ts', import.meta.url),
    'utf8'
  );
  assert.match(
    source,
    /importWithRecovery\(helperModuleLoaders\[moduleName\], \{\s*isUsable: isRequestHelperModule\s*\}\)/m
  );
  assert.match(source, /return typeof factory === 'function';/);
  assert.match(
    source,
    /loading\.catch\(\(\) => \{\s*if \(loadedModules\[moduleName\] === loading\) \{\s*delete loadedModules\[moduleName\];/m
  );
});

test('a cached export mismatch on a relative JS chunk reloads once even with a healthy deployed file', async () => {
  const browser = installBrowserStubs();
  const chunk = './react-spring_web.modern-BPkQjtQ_.js';
  for (const [specifier, wording] of [[chunk, 'does not provide an export named'], [CHUNK, "doesn't provide an export named:"]]) {
    const error = new SyntaxError(`The requested module '${specifier}' ${wording} 'u'`);
    assert.equal(helpers.isLazyImportLoadError(error), true);
  }
  const error = new SyntaxError(`The requested module '${chunk}' does not provide an export named 'u'`);
  browser.setVisibility('hidden');
  assert.equal(await helpers.recoverFromLazyImportLoadError(error), false);
  browser.setVisibility('visible');
  assert.equal(await helpers.recoverFromLazyImportLoadError(error), true);
  assert.equal(await helpers.recoverFromLazyImportLoadError(error), false);
  window.sessionStorage.removeItem('twinkleLazyImportReloadAt');
  assert.equal(await helpers.recoverFromLazyImportLoadError(error), false);
  assert.equal(browser.replaced.length, 1);
  assert.match(browser.replaced[0], /_twinkleLazyImportReload=/);
  const reloaded = installBrowserStubs();
  window.location.href = browser.replaced[0];
  assert.equal(await helpers.recoverFromLazyImportLoadError(error), false);
  assert.deepEqual(reloaded.replaced, []);
  for (const message of ["Importing binding name 'u' is not found.", "import 'u' not found"]) {
    assert.equal(helpers.isLazyImportLoadError(Object.assign(new SyntaxError(message), { sourceURL: CHUNK })), true);
    assert.equal(helpers.isLazyImportLoadError(new SyntaxError(message)), false);
  }
  assert.equal(helpers.isLazyImportLoadError(new TypeError(error.message)), false);
  for (const specifier of ['react-spring', './module.ts', 'https://other.test/file.js']) {
    assert.equal(helpers.isLazyImportLoadError(new SyntaxError(error.message.replace(chunk, specifier))), false);
  }
});

test('app syntax errors pass through unchanged and never enter export recovery', async () => {
  const browser = installBrowserStubs();
  for (const message of [
    "Unexpected token '}'",
    "Export 'u' is not defined in module",
    "Invalid fixture: The requested module './chunk-BPkQjtQ_.js' does not provide an export named 'u'",
    "The requested module './chunk-BPkQjtQ_.js' does not provide an export named 'u' in this test fixture"
  ]) {
    const error = Object.assign(new SyntaxError(message), { sourceURL: CHUNK });
    assert.equal(helpers.isLazyImportLoadError(error), false);
    await assert.rejects(helpers.importWithRecovery(async () => {
      throw error;
    }), cause => cause === error);
    assert.equal(await helpers.recoverFromLazyImportLoadError(error), false);
  }
  assert.deepEqual(browser.replaced, []);
});

// 12-23: Safari cached a cut-off chunk under its immutable URL, so every tap
// on Reload fetched a new index.html and then the same broken file.

// Records the order of everything a recovery reload does.
function installRecoveryLog(
  browser: ReturnType<typeof installBrowserStubs>,
  respond?: (url: string, init: RequestInit) => Promise<unknown>
) {
  const steps: string[] = [];
  const requests: { url: string; init: RequestInit }[] = [];
  const reloads: { reason: string; data: any }[] = [];
  const replace = window.location.replace;
  window.location.replace = (url: string | URL) => {
    steps.push('replace');
    replace(String(url));
  };
  setClientTraceSink({
    record() {},
    recordMember() {},
    reload(reason, data) {
      steps.push('note');
      reloads.push({ reason, data });
    }
  });
  (globalThis as any).fetch = async (url: string, init: RequestInit) => {
    requests.push({ url, init });
    steps.push('fetch');
    if (respond) return respond(url, init);
    return {
      ok: true,
      arrayBuffer: async () => {
        await new Promise((resolve) => setTimeout(resolve, 5));
        steps.push('body');
        return new ArrayBuffer(1);
      }
    };
  };
  return { steps, requests, reloads, replaced: browser.replaced };
}

function assertRevalidates(request: { url: string; init: RequestInit }) {
  assert.equal(request.init.cache, 'reload');
  assert.equal(request.init.mode, 'cors');
  assert.equal(request.init.credentials, 'same-origin');
}

async function withOnline(onLine: boolean, run: () => Promise<void>) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { onLine }
  });
  try {
    await run();
  } finally {
    if (original) Object.defineProperty(globalThis, 'navigator', original);
    else delete (globalThis as any).navigator;
  }
}

const ENTRY = `${PAGE}/assets/index-Entry123.js`;
const BUILT_HTML = `<script src="/js/load-image.all.min.js"></script><script type="module" crossorigin src="${ENTRY}"></script>`;

test('Reload downloads the failed chunk past the cache before it navigates', async (t) => {
  t.after(() => setClientTraceSink(null));
  const browser = installBrowserStubs();
  await assert.rejects(
    helpers.importWithRecovery(async () => {
      throw chunkError();
    })
  );
  window.location.href = `${PAGE}/chat/reflections?_twinkleLazyImportReload=5&keep=1`;
  const log = installRecoveryLog(browser);
  await helpers.reloadForLazyImportRecovery();
  assert.deepEqual(log.steps, ['fetch', 'body', 'note', 'replace']);
  assert.equal(log.requests[0].url, CHUNK);
  assertRevalidates(log.requests[0]);
  const next = new URL(log.replaced[0]);
  assert.ok(Number(next.searchParams.get('_twinkleLazyImportRecovery')) > 0);
  assert.equal(next.searchParams.has('_twinkleLazyImportReload'), false);
  assert.equal(next.searchParams.get('keep'), '1');
  assert.deepEqual(log.reloads, [
    {
      reason: 'lazy-chunk-recovery-button',
      data: {
        revalidated: true,
        attempted: 1,
        refreshed: 1,
        chunks: ['/assets/content-CA8FY4Cc.js']
      }
    }
  ]);
});

test('only the last eight failed files are downloaded again', async (t) => {
  t.after(() => setClientTraceSink(null));
  const browser = installBrowserStubs();
  for (let index = 0; index < 10; index += 1) {
    await helpers.recoverFromLazyImportLoadError(
      chunkError(`${PAGE}/assets/chunk-${index}.js`)
    );
  }
  await helpers.recoverFromLazyImportLoadError(
    chunkError('https://other.test/assets/foreign.js')
  );
  const log = installRecoveryLog(browser);
  await helpers.reloadForLazyImportRecovery();
  assert.deepEqual(
    log.requests.map(({ url }) => url).sort(),
    [2, 3, 4, 5, 6, 7, 8, 9].map((index) => `${PAGE}/assets/chunk-${index}.js`)
  );
  assert.equal(log.reloads[0].data.chunks.length, 4);
});

test('Reload refreshes the entry scripts when no chunk is known', async (t) => {
  t.after(() => setClientTraceSink(null));
  const log = installRecoveryLog(installBrowserStubs({ html: BUILT_HTML }));
  await helpers.reloadForLazyImportRecovery();
  assert.deepEqual(
    log.requests.map(({ url }) => url),
    [ENTRY]
  );
  assertRevalidates(log.requests[0]);
  assert.equal(log.replaced.length, 1);
});

test('Reload never waits for a download while offline', async (t) => {
  t.after(() => setClientTraceSink(null));
  const log = installRecoveryLog(installBrowserStubs({ html: BUILT_HTML }));
  await withOnline(false, () => helpers.reloadForLazyImportRecovery());
  assert.deepEqual(log.steps, ['note', 'replace']);
  assert.deepEqual(log.reloads[0].data, {
    revalidated: false,
    attempted: 0,
    refreshed: 0
  });
});

test('Reload still happens when the download fails', async (t) => {
  t.after(() => setClientTraceSink(null));
  const log = installRecoveryLog(
    installBrowserStubs({ html: BUILT_HTML }),
    async () => {
      throw new TypeError('Load failed');
    }
  );
  await helpers.reloadForLazyImportRecovery();
  assert.deepEqual(log.steps, ['fetch', 'note', 'replace']);
  assert.equal(log.reloads[0].data.revalidated, false);
  assert.equal(log.reloads[0].data.attempted, 1);
});

test('a hung download holds Reload for 2.5 seconds at most', async (t) => {
  t.after(() => setClientTraceSink(null));
  const log = installRecoveryLog(
    installBrowserStubs({ html: BUILT_HTML }),
    // ignores the abort signal
    () => new Promise(() => {})
  );
  const originalSet = globalThis.setTimeout;
  const originalClear = globalThis.clearTimeout;
  const pending = new Set<unknown>();
  t.after(() => {
    globalThis.setTimeout = originalSet;
    globalThis.clearTimeout = originalClear;
  });
  (globalThis as any).setTimeout = (run: () => void, ms: number) => {
    const timer = originalSet(run, ms);
    pending.add(timer);
    return timer;
  };
  (globalThis as any).clearTimeout = (timer: any) => {
    pending.delete(timer);
    originalClear(timer);
  };
  const started = Date.now();
  await helpers.reloadForLazyImportRecovery();
  const elapsed = Date.now() - started;
  assert.ok(elapsed >= 2_400 && elapsed < 4_000, `${elapsed} ms`);
  assert.equal(log.requests[0].init.signal?.aborted, true);
  assert.equal(log.reloads[0].data.timedOut, true);
  assert.equal(log.reloads[0].data.refreshed, 0);
  assert.equal(log.replaced.length, 1);
  assert.equal(pending.size, 0, 'every timer was cleared');

  // and a quick one clears its timer as well
  const quick = installRecoveryLog(
    installBrowserStubs({ html: BUILT_HTML }),
    async () => new Response('ok')
  );
  await helpers.reloadForLazyImportRecovery();
  assert.equal(quick.reloads[0].data.refreshed, 1);
  assert.equal(pending.size, 0);
});

test('two taps on Reload share one recovery', async (t) => {
  t.after(() => setClientTraceSink(null));
  const log = installRecoveryLog(installBrowserStubs({ html: BUILT_HTML }));
  await Promise.all([
    helpers.reloadForLazyImportRecovery(),
    helpers.reloadForLazyImportRecovery()
  ]);
  assert.deepEqual(log.steps, ['fetch', 'body', 'note', 'replace']);
});

test('the automatic reload also replaces a broken cached file first', async (t) => {
  t.after(() => setClientTraceSink(null));
  const truncated = Object.assign(
    new SyntaxError('Unexpected end of script'),
    { sourceURL: CHUNK }
  );
  const mismatch = new SyntaxError(
    "The requested module './content-CA8FY4Cc.js' does not provide an export named 'u'"
  );
  for (const [reason, error] of [
    ['truncated', truncated],
    ['export', mismatch]
  ] as const) {
    const browser = installBrowserStubs({ html: BUILT_HTML });
    window.location.href = `${PAGE}/chat/reflections?_twinkleLazyImportRecovery=5`;
    const log = installRecoveryLog(browser);
    assert.equal(await helpers.recoverFromLazyImportLoadError(error), true);
    assert.deepEqual(log.steps, ['fetch', 'body', 'note', 'replace'], reason);
    assert.equal(log.requests[0].url, CHUNK);
    assertRevalidates(log.requests[0]);
    const next = new URL(log.replaced[0]);
    assert.ok(Number(next.searchParams.get('_twinkleLazyImportReload')) > 0);
    assert.equal(next.searchParams.has('_twinkleLazyImportRecovery'), false);
    assert.equal(log.reloads[0].reason, 'lazy-chunk-recovery');
    assert.equal(log.reloads[0].data.reason, reason);
    assert.equal(log.reloads[0].data.revalidated, true);
    assert.deepEqual(log.reloads[0].data.chunks, [
      '/assets/content-CA8FY4Cc.js'
    ]);
  }
});

function truncatedError() {
  return Object.assign(new SyntaxError('Unexpected end of script'), {
    sourceURL: CHUNK
  });
}

function exportError() {
  return new SyntaxError(
    "The requested module './content-CA8FY4Cc.js' does not provide an export named 'u'"
  );
}

function deferredResponse() {
  let resolve: (response: Response) => void = () => {};
  const promise = new Promise<Response>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

function nextTask() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function readReloadGuards() {
  return {
    at: window.sessionStorage.getItem('twinkleLazyImportReloadAt'),
    counts: window.sessionStorage.getItem('twinkleLazyImportReloadCounts')
  };
}

const NO_RELOAD_GUARDS = { at: null, counts: null };

// Just enough DOM for the reload overlay to be shown and removed.
function installOverlayDom() {
  const shown = new Map<string, any>();
  Object.assign(document, {
    body: { appendChild: (node: any) => shown.set(node.id, node) },
    createElement: () => {
      const node: any = {
        id: '',
        style: {},
        setAttribute() {},
        append() {},
        remove: () => shown.delete(node.id)
      };
      return node;
    },
    getElementById: (id: string) => shown.get(id) ?? null
  });
  // the overlay's own 15 s timer must not hold the test process open
  (window as any).setTimeout = (run: () => void, ms: number) =>
    setTimeout(run, ms).unref();
  return { isShown: () => shown.has('twinkle-lazy-import-reload-overlay') };
}

function assertOnlyManualNavigation(replaced: string[]) {
  assert.equal(replaced.length, 1);
  const { searchParams } = new URL(replaced[0]);
  assert.equal(searchParams.has('_twinkleLazyImportRecovery'), true);
  assert.equal(searchParams.has('_twinkleLazyImportReload'), false);
}

for (const manualFinishesFirst of [false, true]) {
  const timing = manualFinishesFirst ? 'already navigating' : 'under way';

  test(`a stale probe that ends with Reload ${timing} never preempts it`, async (t) => {
    t.after(() => setClientTraceSink(null));
    const probe = deferredResponse();
    const download = deferredResponse();
    const log = installRecoveryLog(installBrowserStubs(), (_, init) =>
      init.method === 'HEAD' ? probe.promise : download.promise
    );
    const automatic = helpers.recoverFromLazyImportLoadError(chunkError());
    assert.equal(log.requests[0].init.method, 'HEAD');
    const manual = helpers.reloadForLazyImportRecovery();
    if (manualFinishesFirst) {
      download.resolve(new Response('ok'));
      await manual;
    }
    probe.resolve(new Response('', { status: 404 }));
    assert.equal(await automatic, false);
    assert.equal(log.replaced.length, manualFinishesFirst ? 1 : 0);
    download.resolve(new Response('ok'));
    await manual;
    assertOnlyManualNavigation(log.replaced);
    assert.deepEqual(readReloadGuards(), NO_RELOAD_GUARDS);
  });

  test(`an automatic download that ends with Reload ${timing} never preempts it`, async (t) => {
    t.after(() => setClientTraceSink(null));
    const downloads = [deferredResponse(), deferredResponse()];
    let started = 0;
    const browser = installBrowserStubs();
    const overlay = installOverlayDom();
    const log = installRecoveryLog(browser, () => downloads[started++].promise);
    const automatic = helpers.recoverFromLazyImportLoadError(truncatedError());
    await nextTask();
    assert.equal(started, 1, 'the automatic download is pending');
    const manual = helpers.reloadForLazyImportRecovery();
    assert.equal(started, 2);
    if (manualFinishesFirst) {
      downloads[1].resolve(new Response('ok'));
      await manual;
    }
    downloads[0].resolve(new Response('ok'));
    assert.equal(await automatic, false);
    assert.equal(overlay.isShown(), true, 'the manual reload keeps it');
    assert.equal(log.replaced.length, manualFinishesFirst ? 1 : 0);
    downloads[1].resolve(new Response('ok'));
    await manual;
    assertOnlyManualNavigation(log.replaced);
    assert.deepEqual(readReloadGuards(), NO_RELOAD_GUARDS);
  });
}

test('a timed game that starts during the download holds the automatic reload and keeps its budget', async (t) => {
  t.after(() => setClientTraceSink(null));
  for (const makeError of [truncatedError, exportError]) {
    const browser = installBrowserStubs({ html: BUILT_HTML });
    const overlay = installOverlayDom();
    let live = false;
    (document as any).querySelectorAll = (selector: string) =>
      live && selector.includes('data-active-gameplay') ? [{}] : [];
    let gameStarts = true;
    const log = installRecoveryLog(browser, async () => {
      assert.equal(overlay.isShown(), true);
      live = gameStarts;
      return new Response('ok');
    });
    assert.equal(
      await helpers.recoverFromLazyImportLoadError(makeError()),
      false
    );
    assert.deepEqual(log.steps, ['fetch']);
    assert.equal(overlay.isShown(), false);
    assert.deepEqual(readReloadGuards(), NO_RELOAD_GUARDS);

    // the game ends: the next failure recovers at once
    live = false;
    gameStarts = false;
    assert.equal(
      await helpers.recoverFromLazyImportLoadError(makeError()),
      true
    );
    assert.deepEqual(log.steps, ['fetch', 'fetch', 'note', 'replace']);
    assert.match(log.replaced[0], /_twinkleLazyImportReload=\d+/);
    const guards = readReloadGuards();
    assert.ok(Number(guards.at) > 0);
    assert.deepEqual(JSON.parse(guards.counts || ''), {
      '/chat/reflections': 1
    });
  }
});

test('two automatic recoveries at once navigate only once', async (t) => {
  t.after(() => setClientTraceSink(null));
  const log = installRecoveryLog(installBrowserStubs());
  assert.deepEqual(
    await Promise.all([
      helpers.recoverFromLazyImportLoadError(truncatedError()),
      helpers.recoverFromLazyImportLoadError(exportError())
    ]),
    [true, false]
  );
  assert.deepEqual(log.steps, ['fetch', 'body', 'note', 'replace']);
  assert.deepEqual(JSON.parse(readReloadGuards().counts || ''), {
    '/chat/reflections': 1
  });
});

test('the connection error keeps its cause and names the chunk', async (t) => {
  t.after(() => setClientTraceSink(null));
  installBrowserStubs();
  const named = chunkError();
  await assert.rejects(
    helpers.importWithRecovery(async () => {
      throw named;
    }),
    (error: any) => error.cause === named && error.chunkUrl === CHUNK
  );

  // Safari names no file: it is read from the importer's built source
  const browser = installBrowserStubs({ html: BUILT_HTML });
  const unnamed = new TypeError('Importing a module script failed.');
  const importer = async () => {
    throw unnamed;
  };
  const originalToString = Function.prototype.toString;
  Function.prototype.toString = function (this: unknown) {
    return this === importer
      ? '()=>p(()=>import("./Home-abc123.js"),["assets/Home-abc123.js","assets/Home-abc123.css"])'
      : originalToString.call(this as any);
  };
  t.after(() => {
    Function.prototype.toString = originalToString;
  });
  // the deployed index.html has the same entry: not a new deploy
  (globalThis as any).fetch = async () =>
    new Response(BUILT_HTML, { headers: { 'content-type': 'text/html' } });
  await assert.rejects(
    helpers.importWithRecovery(importer),
    (error: any) =>
      error.cause === unnamed &&
      error.chunkUrl === `${PAGE}/assets/Home-abc123.js`
  );
  const log = installRecoveryLog(browser);
  await helpers.reloadForLazyImportRecovery();
  assert.deepEqual(
    log.requests.map(({ url }) => url).sort(),
    [`${PAGE}/assets/Home-abc123.css`, `${PAGE}/assets/Home-abc123.js`]
  );
});
