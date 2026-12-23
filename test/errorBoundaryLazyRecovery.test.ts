import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { transformSync } from 'esbuild';
import * as lazyChunkErrors from '../src/helpers/lazyChunkErrors';
import * as lazyImportHelpers from '../src/helpers/lazyImportHelpers';

// Runs the real ErrorBoundary.componentDidCatch with the real lazy-chunk
// helpers; only its UI, tracing and network dependencies are stand-ins.

const CHUNK = 'https://twinkle-vite-abc.vercel.app/assets/Home-abc123.js';
const MARKER = '[lazy-chunk-unrecoverable]';
const nodeRequire = createRequire(import.meta.url);

const traces: { type: string; data: any }[] = [];
const reports: { url: string; body: any }[] = [];
const axios: any = {
  __esModule: true,
  post: async (url: string, body: any) => {
    reports.push({ url, body });
    return { data: { success: true } };
  }
};
axios.default = axios;
const nothing = { __esModule: true, default: () => null };

const dependencies: Record<string, unknown> = {
  react: nodeRequire('react'),
  axios,
  '~/components/Texts/UsernameText': nothing,
  '~/components/UpdateRecoveryNotice': nothing,
  '~/constants/defaultValues': { clientVersion: 'test' },
  '@emotion/css': { css: () => '' },
  '~/constants/URL': { __esModule: true, default: 'https://api.test' },
  '~/helpers/lazyImportHelpers': lazyImportHelpers,
  '~/helpers/lazyChunkErrors': lazyChunkErrors,
  '~/helpers/reportDomMutationEvent': nothing,
  '~/helpers/analytics': { trackEvent() {} },
  '~/helpers/analyticsActivity': { isAnalyticsForegroundActive: () => false },
  '~/helpers/userDataHelpers': { getStoredItem: () => '' },
  '~/constants/css': { Color: {} },
  '~/helpers/clientTraceBus': {
    recordClientTrace: (type: string, data: any) => traces.push({ type, data }),
    reloadPageWithTrace() {}
  }
};

const ErrorBoundary = loadErrorBoundary();

function loadErrorBoundary() {
  const { code } = transformSync(
    readFileSync(
      new URL('../src/components/ErrorBoundary.tsx', import.meta.url),
      'utf8'
    ),
    {
      loader: 'tsx',
      format: 'cjs',
      jsx: 'transform',
      define: {
        'import.meta.env.SSR': 'false',
        'import.meta.env.DEV': 'false'
      },
      // so `import('axios')` goes through the stand-ins too
      supported: { 'dynamic-import': false }
    }
  );
  const module = { exports: {} as any };
  new Function('require', 'module', 'exports', code)(
    (name: string) => {
      if (Object.hasOwn(dependencies, name)) return dependencies[name];
      throw new Error(`Unexpected dependency: ${name}`);
    },
    module,
    module.exports
  );
  return module.exports.default;
}

function truncatedError() {
  return new SyntaxError('Unexpected end of script');
}

async function catchError(
  error: unknown,
  {
    param = '',
    onLine = true,
    hostname = 'www.twin-kle.com'
  }: { param?: string; onLine?: boolean; hostname?: string } = {}
) {
  traces.length = 0;
  reports.length = 0;
  const href = `https://${hostname}/home${param ? `?${param}=${Date.now()}` : ''}`;
  const previousWindow = (globalThis as any).window;
  const previousNavigator = Object.getOwnPropertyDescriptor(
    globalThis,
    'navigator'
  );
  (globalThis as any).window = { location: { href, hostname } };
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { onLine, userAgent: 'test' }
  });
  try {
    const boundary = new ErrorBoundary({ componentPath: 'App/Home' });
    let state: any = null;
    boundary.setState = (next: any) => {
      state = next;
    };
    await boundary.componentDidCatch(error, { componentStack: '' });
    // the report is sent without being awaited
    await new Promise((resolve) => setTimeout(resolve, 5));
    return { state, trace: traces[0], reports: [...reports] };
  } finally {
    (globalThis as any).window = previousWindow;
    if (previousNavigator) {
      Object.defineProperty(globalThis, 'navigator', previousNavigator);
    } else {
      delete (globalThis as any).navigator;
    }
  }
}

test('the trace names the real cause and the chunk behind a connection error', async () => {
  const { state, trace, reports } = await catchError(
    new lazyImportHelpers.LazyLoadConnectionError(
      truncatedError(),
      `${CHUNK}?x=1`
    )
  );
  assert.equal(trace.type, 'boundary-error');
  assert.equal(trace.data.at, 'App/Home');
  assert.equal(trace.data.lazy, true);
  assert.equal(trace.data.truncated, true);
  assert.equal(trace.data.causeName, 'SyntaxError');
  assert.equal(trace.data.causeMsg, 'Unexpected end of script');
  assert.equal(trace.data.chunk, '/assets/Home-abc123.js');
  assert.equal(state.lastErrorDidNotFinishLoading, true);
  assert.deepEqual(reports, [], 'a first failure is not reported');
});

test("the chunk falls back to the cause's own message and sourceURL", async () => {
  const fromMessage = await catchError(
    new lazyImportHelpers.LazyLoadConnectionError(
      new TypeError(`Failed to fetch dynamically imported module: ${CHUNK}`)
    )
  );
  assert.equal(fromMessage.trace.data.chunk, '/assets/Home-abc123.js');
  assert.equal('truncated' in fromMessage.trace.data, false);
  const fromSource = await catchError(
    new lazyImportHelpers.LazyLoadConnectionError(
      Object.assign(truncatedError(), { sourceURL: CHUNK })
    )
  );
  assert.equal(fromSource.trace.data.chunk, '/assets/Home-abc123.js');
});

test('a chunk still failing after either recovery reload is reported', async () => {
  const dropped = new TypeError('Importing a module script failed.');
  for (const param of [
    '_twinkleLazyImportReload',
    '_twinkleLazyImportRecovery'
  ]) {
    for (const cause of [truncatedError(), dropped]) {
      const { reports } = await catchError(
        new lazyImportHelpers.LazyLoadConnectionError(cause, CHUNK),
        { param }
      );
      assert.equal(reports.length, 1, `${param} ${cause.message}`);
      const { message } = reports[0].body;
      assert.ok(message.startsWith(MARKER));
      assert.ok(message.includes('Chunk: /assets/Home-abc123.js'));
      assert.ok(message.includes(`Cause: ${cause.name}: ${cause.message}`));
    }
    const bare = await catchError(
      Object.assign(truncatedError(), { sourceURL: CHUNK }),
      { param }
    );
    assert.equal(bare.reports.length, 1);
    assert.ok(bare.reports[0].body.message.startsWith(MARKER));
    assert.ok(
      bare.reports[0].body.message.includes('Chunk: /assets/Home-abc123.js')
    );
  }
});

test('no report while offline, in local development or without a recovery reload', async () => {
  const param = '_twinkleLazyImportRecovery';
  const error = () =>
    new lazyImportHelpers.LazyLoadConnectionError(truncatedError(), CHUNK);
  for (const options of [
    {},
    { param, onLine: false },
    { param, hostname: 'localhost' }
  ]) {
    const { reports } = await catchError(error(), options);
    assert.deepEqual(reports, [], JSON.stringify(options));
  }
});

test('an ordinary error is reported exactly as before', async () => {
  const error = new Error('boom');
  const { state, trace, reports } = await catchError(error);
  assert.deepEqual(trace.data, { at: 'App/Home', msg: 'boom' });
  assert.equal(reports.length, 1);
  assert.equal(
    reports[0].body.message,
    `Message: boom\n\nStack: ${error.stack}`
  );
  assert.equal(state.lastErrorDidNotFinishLoading, false);
});

// The error is recent-reload eligible, so a misclassified one would also skip
// or change its report.
async function assertOrdinaryRenderError(error: Error, traceExtras = {}) {
  const { state, trace, reports } = await catchError(error, {
    param: '_twinkleLazyImportReload'
  });
  assert.deepEqual(trace.data, {
    at: 'App/Home',
    msg: error.message,
    ...traceExtras
  });
  assert.equal(state.hasError, true);
  assert.equal(state.lastErrorIsLazyImportLoadError, false);
  assert.equal(state.lastErrorDidNotFinishLoading, false);
  assert.equal(reports.length, 1);
  assert.equal(
    reports[0].body.message,
    `Message: ${error.message}\n\nStack: ${error.stack}`
  );
}

test('a render error located in a built file is not a chunk failure', async () => {
  const url = 'https://www.twin-kle.com/assets/App-abc.js';
  // Safari, then Firefox
  for (const location of [{ sourceURL: url }, { fileName: url }]) {
    await assertOrdinaryRenderError(
      Object.assign(new TypeError('x is undefined'), location)
    );
  }
});

test('a render error caused by a cut-off script error is not a truncated chunk', async () => {
  await assertOrdinaryRenderError(
    Object.assign(new Error('Could not run the snippet'), {
      cause: new SyntaxError('Unexpected end of input')
    }),
    { causeName: 'SyntaxError', causeMsg: 'Unexpected end of input' }
  );
});

test('an unreadable cause never breaks the boundary or its report', async () => {
  const causes = [
    Object.create(null),
    {
      toString() {
        throw new Error('no string');
      }
    },
    // enough to describe, but its other fields throw
    Object.defineProperties(
      { name: 'Odd', message: 'odd cause' },
      Object.fromEntries(
        ['stack', 'request', 'sourceURL', 'fileName'].map((field) => [
          field,
          {
            get() {
              throw new Error(`no ${field}`);
            }
          }
        ])
      )
    )
  ];
  for (const cause of causes) {
    const lazy = await catchError(
      new lazyImportHelpers.LazyLoadConnectionError(cause),
      { param: '_twinkleLazyImportReload' }
    );
    assert.equal(lazy.state.lastErrorDidNotFinishLoading, true);
    assert.equal('chunk' in lazy.trace.data, false);
    assert.equal(lazy.reports.length, 1);
    assert.ok(lazy.reports[0].body.message.startsWith(MARKER));

    const ordinary = await catchError(
      Object.assign(new Error('boom'), { cause })
    );
    assert.equal(ordinary.state.hasError, true);
    assert.equal(ordinary.state.lastErrorDidNotFinishLoading, false);
    assert.equal(ordinary.reports.length, 1);
  }
});
