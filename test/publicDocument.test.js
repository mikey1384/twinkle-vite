import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { serveDocument, decorate } from '../scripts/publicDocument.js';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const req = {
  headers: { host: 'www.twin-kle.com', cookie: 'private' },
  method: 'GET',
  url: '/app/42'
};
const data = {
  kind: 'app',
  id: 42,
  status: 'ok',
  title: '$& <script>"',
  summary: '</p><img src=x> & $1'
};
const result =
  (body, status = 200) =>
  async () => ({ status, json: async () => body });
test('anonymous projection preserves scripts and strips query and credentials', async () => {
  for (const url of [
    '/app/42/?utm_source=private',
    '/app/42?kind=subjects&docid=43&host=other'
  ]) {
    const r = await serveDocument(
      { ...req, url },
      html,
      async (target, options) => {
        assert.equal(
          target,
          'https://api.twinkle.network/public-document/app/42'
        );
        assert.equal(options.headers, undefined);
        return result(data)();
      }
    );
    assert.equal(r.status, 200);
    assert.match(
      r.html,
      /rel="canonical" href="https:\/\/www\.twin-kle\.com\/app\/42"/
    );
    assert.match(r.html, /\$&amp; &lt;script&gt;&quot;/);
    assert.ok(!r.html.includes('<img src=x>'));
    assert.deepEqual(
      r.html.match(/<script[^>]*>/g),
      html.match(/<script[^>]*>/g)
    );
    assert.match(r.headers['Cache-Control'], /no-store/);
  }
  assert.throws(() => decorate(html + html, req.url, data));
});
test('bypass preview sessions, nested pages, unknown keys and wrong host without a lookup', async () => {
  let calls = 0;
  for (const url of [
    '/app/42?utm_source=x&token=private',
    '/subjects/42?preview=1',
    '/app/42?runtimeSource=draft',
    '/app/042',
    '/app/42/land',
    '/app/42?sort=1'
  ]) {
    const r = await serveDocument({ ...req, url }, html, () => calls++);
    assert.equal(r.html, html);
    if (!url.includes('sort'))
      assert.equal(r.headers['X-Robots-Tag'], 'noindex');
  }
  await serveDocument(
    { ...req, headers: { host: 'lumine.network' } },
    html,
    () => calls++
  );
  assert.equal(calls, 0);
});
test('hidden, omitted and transient results preserve React with distinct search signals', async () => {
  for (const [read, status] of [
    [result({ status: 'hidden' }, 404), 404],
    [result({ status: 'existing' }), 200],
    [result({ ...data, id: 41 }), 503],
    [result({ ...data, kind: 'subjects' }), 503],
    [
      async () => {
        throw Error('offline');
      },
      503
    ]
  ]) {
    const r = await serveDocument(req, html, read);
    assert.equal(r.status, status);
    assert.equal(r.html, html);
    assert.equal(
      r.headers['X-Robots-Tag'],
      status === 404 ? 'noindex' : undefined
    );
    assert.equal(r.headers['Retry-After'], status === 503 ? '60' : undefined);
  }
});

test('the deployed function resolves the rewrite destination and never borrows a previous deployment shell', async (t) => {
  const original = process.env.VERCEL_URL;
  const host = 'test-docs.vercel.app';
  process.env.VERCEL_URL = host;
  t.after(() => {
    if (original === undefined) delete process.env.VERCEL_URL;
    else process.env.VERCEL_URL = original;
  });
  const handler = (await import('../api/public-document.js')).default;
  const calls = [];
  let offline = true;
  t.mock.method(globalThis, 'fetch', async (url) => {
    calls.push(url);
    if (offline) throw Error('offline');
    if (url === 'https://' + host + '/twinkle.html')
      return new Response(html + '<!-- https://' + host + '/assets/ -->');
    assert.equal(url, 'https://api.twinkle.network/public-document/app/42');
    return Response.json(data);
  });
  async function run(url, method = 'GET') {
    const response = {};
    await handler(
      { ...req, url, method },
      {
        writeHead(status, headers) {
          Object.assign(response, { status, headers });
        },
        end(body) {
          response.body = body;
        }
      }
    );
    return response;
  }
  const internal = '/app/42?kind=app&docid=42&host=www.twin-kle.com';
  assert.equal(
    (await run(internal)).headers.Location,
    internal + '&_twinkleStatic=1'
  );
  offline = false;
  assert.match((await run(internal)).body, /rel="canonical"/);
  assert.equal(
    (await run(internal + '&preview=1')).headers['X-Robots-Tag'],
    'noindex'
  );
  assert.equal((await run('/app/42?docid=43', 'HEAD')).body, undefined);
  assert.equal(
    (await run('/api/public-document?_docKind=app&_docId=4x')).status,
    404
  );
  // Missing IDs keep the signed-out React shell without consulting the API,
  // even if the caller supplies an ID through the query string.
  const { rewrites } = JSON.parse(
    readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')
  );
  const missingId = rewrites.find((rule) => rule.source === '/app{/}?');
  assert.equal(missingId.destination, '/api/public-document');
  assert.ok(
    rewrites.indexOf(missingId) <
      rewrites.findIndex((rule) => rule.destination === '/twinkle.html')
  );
  const hostRule = new RegExp(
    missingId.has.find((h) => h.type === 'host').value
  );
  assert.ok(hostRule.test(req.headers.host));
  assert.ok(!hostRule.test('www.lumine.network'));
  for (const path of [
    '/app',
    '/app/',
    '/app/?docid=42&host=www.twin-kle.com'
  ]) {
    for (const method of ['GET', 'HEAD']) {
      const response = await run(path, method);
      assert.equal(response.status, 404);
      assert.equal(response.headers['X-Robots-Tag'], 'noindex');
      assert.match(response.headers['Cache-Control'], /no-store/);
      if (method === 'HEAD') assert.equal(response.body, undefined);
      else assert.ok(response.body.includes(html));
    }
  }
  assert.equal(calls.length, 4);
});
