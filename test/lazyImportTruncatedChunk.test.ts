import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  describeErrorCause,
  extractLazyAssetPathname,
  hasRecentLazyImportReload,
  isTruncatedScriptError,
  LAZY_CHUNK_UNRECOVERABLE_MARKER,
  LAZY_IMPORT_MANUAL_RECOVERY_PARAM,
  wasOpenedByLazyImportReload
} from '../src/helpers/lazyChunkErrors';

function syntaxError(message: string) {
  const error = new Error(message);
  error.name = 'SyntaxError';
  return error;
}

test('a lazy chunk cut off mid-download is recognized in each browser wording', () => {
  assert.equal(
    isTruncatedScriptError(syntaxError('Unexpected end of script')),
    true
  );
  assert.equal(
    isTruncatedScriptError(syntaxError('Unexpected end of input')),
    true
  );
  assert.equal(
    isTruncatedScriptError(
      syntaxError('expected expression, got end of script')
    ),
    true
  );
  assert.equal(isTruncatedScriptError('Unexpected end of script'), true);
  // not a truncated chunk
  assert.equal(
    isTruncatedScriptError(syntaxError('Unexpected end of JSON input')),
    false
  );
  assert.equal(
    isTruncatedScriptError(syntaxError('JSON Parse error: Unexpected EOF')),
    false
  );
  const typeError = new TypeError('Unexpected end of input');
  assert.equal(isTruncatedScriptError(typeError), false);
});

test('the reload param stops a loop even without sessionStorage', () => {
  const now = 1_800_000_000_000;
  const base = 'https://www.twin-kle.com/app/2813?viewSource=x';
  assert.equal(hasRecentLazyImportReload(base, now), false);
  assert.equal(
    hasRecentLazyImportReload(
      `${base}&_twinkleLazyImportReload=${now - 4_000}`,
      now
    ),
    true
  );
  assert.equal(
    hasRecentLazyImportReload(
      `${base}&_twinkleLazyImportReload=${now - 120_000}`,
      now
    ),
    false
  );
  assert.equal(hasRecentLazyImportReload('not a url', now), false);
  // a future timestamp (another device's clock) does not block recovery
  assert.equal(
    hasRecentLazyImportReload(
      `${base}&_twinkleLazyImportReload=${now + 30_000}`,
      now
    ),
    false
  );
  assert.equal(
    wasOpenedByLazyImportReload(
      `${base}&_twinkleLazyImportReload=${now - 5_000}`,
      now
    ),
    true
  );
  // an old bookmarked param is not a recent recovery reload
  assert.equal(
    wasOpenedByLazyImportReload(`${base}&_twinkleLazyImportReload=1`, now),
    false
  );
  assert.equal(wasOpenedByLazyImportReload(base, now), false);
});

test("the member's own Reload counts as a recovery reload, but not as the automatic one", () => {
  assert.equal(LAZY_IMPORT_MANUAL_RECOVERY_PARAM, '_twinkleLazyImportRecovery');
  const now = 1_800_000_000_000;
  const page = (params: Record<string, number>) => {
    const url = new URL('https://www.twin-kle.com/app/2813?viewSource=x');
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, String(value));
    }
    return url.toString();
  };
  const auto = '_twinkleLazyImportReload';
  const manual = '_twinkleLazyImportRecovery';
  const fresh = now - 5_000;
  const stale = now - 11 * 60_000;
  const future = now + 30_000;
  for (const param of [auto, manual]) {
    assert.equal(wasOpenedByLazyImportReload(page({ [param]: fresh }), now), true);
    assert.equal(wasOpenedByLazyImportReload(page({ [param]: stale }), now), false);
    assert.equal(wasOpenedByLazyImportReload(page({ [param]: future }), now), false);
  }
  // a stale or future value on one param never hides a fresh one on the other
  for (const old of [stale, future]) {
    assert.equal(
      wasOpenedByLazyImportReload(page({ [auto]: old, [manual]: fresh }), now),
      true
    );
    assert.equal(
      wasOpenedByLazyImportReload(page({ [auto]: fresh, [manual]: old }), now),
      true
    );
  }
  assert.equal(hasRecentLazyImportReload(page({ [manual]: fresh }), now), false);
  assert.equal(hasRecentLazyImportReload(page({ [auto]: fresh }), now), true);
});

test('a built file is named by its /assets/ path only', () => {
  for (const url of [
    'https://twinkle-vite-abc.vercel.app/assets/Home-abc.js?foo=1#top',
    '/assets/Home-abc.js',
    'assets/Home-abc.js',
    './Home-abc.js',
    ' ./Home-abc.js?twinkleRetry=1 '
  ]) {
    assert.equal(extractLazyAssetPathname(url), '/assets/Home-abc.js', url);
  }
  assert.equal(extractLazyAssetPathname('./Home-abc.css'), '/assets/Home-abc.css');
  for (const value of [
    null,
    undefined,
    7,
    '',
    'https://www.twin-kle.com/users/mikey',
    'https://www.twin-kle.com/src/index.js',
    '/assets/photo.png',
    '/assets/.js/',
    '/assets/../secret.js',
    '/assets/../assets/Home-abc.js',
    '/assets/%2e%2e/secret.js',
    '/assets/..%2fsecret.js',
    `/assets/${'a'.repeat(200)}.js`
  ]) {
    assert.equal(extractLazyAssetPathname(value), null, String(value));
  }
});

test('a cause that cannot be read or made a string never throws', () => {
  const empty = { causeName: '', causeMsg: '' };
  const unprintable = {
    toString() {
      throw new Error('no string');
    }
  };
  const throwingGetters = Object.defineProperties(
    {},
    {
      name: {
        get() {
          throw new Error('no name');
        }
      },
      message: {
        get() {
          throw new Error('no message');
        }
      },
      toString: {
        get() {
          throw new Error('no string');
        }
      }
    }
  );
  for (const cause of [Object.create(null), unprintable, throwingGetters]) {
    assert.deepEqual(describeErrorCause(cause), empty);
    assert.equal(isTruncatedScriptError(cause), false);
  }
  // what can be read is still described
  assert.deepEqual(
    describeErrorCause(Object.assign(Object.create(null), { name: 'Odd' })),
    { causeName: 'Odd', causeMsg: '' }
  );
  assert.deepEqual(describeErrorCause(new TypeError('Load failed')), {
    causeName: 'TypeError',
    causeMsg: 'Load failed'
  });
  assert.deepEqual(describeErrorCause('plain'), {
    causeName: '',
    causeMsg: 'plain'
  });
});

const helpers = readFileSync(
  new URL('../src/helpers/lazyImportHelpers.ts', import.meta.url),
  'utf8'
);
const boundary = readFileSync(
  new URL('../src/components/ErrorBoundary.tsx', import.meta.url),
  'utf8'
);

test('a truncated chunk reloads at once, capped, never twice in a minute', () => {
  assert.match(
    helpers,
    /confirmedStaleOnly: canRetry && !truncated/
  );
  assert.match(
    helpers,
    /if \(isTruncatedScriptError\(error\)\) \{\s*if \(confirmedStaleOnly\) return null;\s*reason = 'truncated';/m
  );
  // every reload kind, truncated included, is held off by the URL param
  assert.match(
    helpers,
    /if \(hasRecentLazyImportReload\(window\.location\.href\)\) return false;/
  );
  assert.match(helpers, /LAZY_IMPORT_MAX_RELOADS_PER_PATH = 2/);
  assert.match(
    helpers,
    /export function isLazyImportLoadError[\s\S]*?isTruncatedScriptError\(error\) \|\|/m
  );
});

test('still failing after its reload, the boundary reports past the suppression', () => {
  assert.equal(LAZY_CHUNK_UNRECOVERABLE_MARKER, '[lazy-chunk-unrecoverable]');
  assert.match(
    boundary,
    /\(truncatedChunk \|\| isLazyLoadConnectionError\(error\)\) &&\s*!isLocalDevelopmentRuntime\(\) &&\s*isBrowserOnline\(\) &&\s*wasOpenedByLazyImportReload\(window\.location\.href\)[\s\S]*?\$\{LAZY_CHUNK_UNRECOVERABLE_MARKER\}/m
  );
  assert.match(boundary, /title="Didn't Finish Loading"/);
  // a chunk the connection kept from loading gets the same notice, not
  // "Update Available"
  assert.match(
    boundary,
    /lastErrorDidNotFinishLoading:\s*truncatedChunk \|\| isLazyLoadConnectionError\(error\)/m
  );
});

test('a new deploy is read from entry scripts, not runtime preload links', async () => {
  const { extractEntryScriptPaths } = await import(
    '../src/helpers/lazyChunkErrors'
  );
  const origin = 'https://twinkle-vite-lpsrq0dor-twinkle-747b4379.vercel.app';
  const deployed = `<head><script defer src="/js/load-image.all.min.js"></script>
<script type="module" crossorigin src="${origin}/assets/index--O4sFU0u.js"></script>
<link rel="modulepreload" crossorigin href="${origin}/assets/index-BRarbbeP.js"></head>`;
  // the running page: same entry, plus preload links Vite added at runtime
  const running = deployed.replace(
    '</head>',
    `<link rel="modulepreload" href="${origin}/assets/content-CA8FY4Cc.js"></head>`
  );
  assert.deepEqual(extractEntryScriptPaths(deployed), [
    '/assets/index--O4sFU0u.js'
  ]);
  assert.deepEqual(
    extractEntryScriptPaths(running),
    extractEntryScriptPaths(deployed)
  );
  // a redeploy: new entry hash on a new deployment origin
  const next = deployed
    .replace(origin, 'https://twinkle-vite-abc-twinkle.vercel.app')
    .replace('index--O4sFU0u.js', 'index-Kji1Dzzc.js');
  assert.notDeepEqual(
    extractEntryScriptPaths(next),
    extractEntryScriptPaths(running)
  );
});
