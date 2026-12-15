import assert from 'node:assert/strict';
import test from 'node:test';
import { startMagazineLanding } from '../src/helpers/twinkleWorld';
import { USER_ACTIVITY_INPUT_EVENT } from '../src/helpers/userActivity';

function visit(
  story = 'alzebra',
  pathname = '/app/2813',
  storage = new Map<string, string>(),
  source = 'qr'
) {
  const receipt =
    '1.' +
    story +
    '.' +
    source +
    '.1797000000.' +
    'a'.repeat(22) +
    '.' +
    'b'.repeat(43);
  const handlers = new Map<string, (event: unknown) => void>();
  const calls: unknown[][] = [];
  let token = '';
  const win: any = {
    document: { visibilityState: 'visible' },
    location: { pathname, search: '', hash: '#tw-world=' + receipt },
    history: {
      replaceState(_s: unknown, _t: string, url: string) {
        assert.equal(url, pathname);
        win.location.hash = '';
      }
    },
    navigator: {},
    sessionStorage: {
      getItem: (key: string) => storage.get(key),
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key)
    },
    addEventListener(type: string, cb: (event: unknown) => void) {
      handlers.set(type, cb);
    },
    removeEventListener(type: string) {
      handlers.delete(type);
    }
  };
  const start = () =>
    startMagazineLanding(
      win,
      () => token,
      async (...args) => {
        calls.push(args);
      }
    );
  const emit = (type: string, trusted: boolean, buildId?: number) =>
    handlers.get(type)?.({ type, isTrusted: trusted, detail: { buildId } });
  return {
    start,
    win,
    emit,
    receipt,
    calls,
    storage,
    login: () => {
      token = 'fixture-token';
    }
  };
}

test('edition placement comes only from the receipt and a second language counts as a distinct link', () => {
  const storage = new Map<string, string>();
  for (const source of ['pdf.en', 'pdf.ko', 'qr.en', 'qr.ko', 'pdf']) {
    const v = visit('build', '/build', storage, source);
    v.start();
    v.emit('pointerdown', true);
    assert.deepEqual(v.calls, [[v.receipt]]);
  }
  const invalid = visit('build', '/build', storage, 'pdf.fr');
  invalid.start();
  invalid.emit('pointerdown', true);
  assert.deepEqual(invalid.calls, []);
});

test('view-only, hidden and synthetic input do not count; active Alzebra input counts once and survives guest sign-in', () => {
  const v = visit();
  const sync = v.start();
  assert.equal(v.win.location.hash, '');
  v.emit('pointerdown', false);
  v.win.document.visibilityState = 'hidden';
  v.emit('pointerdown', true);
  v.win.document.visibilityState = 'visible';
  v.emit(USER_ACTIVITY_INPUT_EVENT, false, 99);
  assert.deepEqual(v.calls, []);
  v.emit(USER_ACTIVITY_INPUT_EVENT, false, 2813);
  v.emit('pointerdown', true);
  assert.deepEqual(v.calls, [[v.receipt]]);
  v.login();
  sync?.();
  sync?.();
  assert.deepEqual(v.calls, [[v.receipt], [v.receipt, 'fixture-token']]);
  assert.equal(v.storage.size, 0);
});

test('refreshing after a Build sign-in uses only the interacted receipt, with no new landing', () => {
  const first = visit('build', '/build');
  first.start();
  first.emit('click', true);
  const second = visit('build', '/build', first.storage);
  second.win.location.hash = '';
  second.login();
  second.start()?.();
  assert.deepEqual(second.calls, [[first.receipt, 'fixture-token']]);
  const third = visit('build', '/build', first.storage);
  third.win.location.hash = '';
  third.login();
  third.start()?.();
  assert.deepEqual(third.calls, []);
});

test('mismatched routes, other pages and automation are ignored, storage failure still permits signed-in input', () => {
  for (const kind of ['wrong-path', 'automation', 'navigated', 'storage']) {
    const v = visit('build', kind === 'wrong-path' ? '/app/2813' : '/build');
    if (kind === 'automation') v.win.navigator.webdriver = true;
    if (kind === 'storage') v.win.sessionStorage = null;
    v.login();
    const sync = v.start();
    if (kind === 'navigated') v.win.location.pathname = '/';
    v.emit('keydown', true);
    sync?.();
    assert.deepEqual(
      v.calls,
      kind === 'storage' ? [[v.receipt], [v.receipt, 'fixture-token']] : []
    );
  }
});

function webSession() {
  const v = visit('build', '/build');
  const { win } = v;
  win.location.hash = '';
  win.location.pathname = '/magazine/1';
  const requests: {
    source: unknown;
    resolve: (receipt: string) => void;
    reject: () => void;
  }[] = [];
  const token = (sub: number) =>
    'test.' + btoa(JSON.stringify({ sub })) + '.test';
  let activeToken = '';
  const tracker = startMagazineLanding(
    win,
    () => activeToken,
    async (...args) => {
      v.calls.push(args);
    },
    (source) =>
      new Promise<string>((resolve, reject) => {
        requests.push({ source, resolve, reject });
      })
  )!;
  const go = (key: string, path = '/build', owner: number | null = null) => {
    win.location.pathname = path;
    win.history.state = { key };
    tracker.route(key, owner);
  };
  const launch = (
    key: string,
    target = '/build',
    edition = 'en',
    issue = 1,
    options = {}
  ) => {
    win.location.pathname = target;
    win.history.state = { key };
    tracker.launch(
      { isTrusted: true, button: 0, ...options } as MouseEvent,
      issue,
      target,
      edition
    );
  };
  const receipt = (story = 'build', language = 'en') =>
    '1.' +
    story +
    '.web.' +
    language +
    '.1797000000.' +
    'a'.repeat(22) +
    '.' +
    'b'.repeat(43);
  return {
    ...v,
    tracker,
    launch,
    go,
    requests,
    receipt,
    token,
    setAccount: (owner: number | null) => {
      activeToken = owner ? token(owner) : '';
    }
  };
}

test('same-tab launches are stateless until accepted route, interaction and matching receipt, then upgrade once', async () => {
  const v = webSession();
  v.launch('a');
  v.launch('a');
  v.emit('click', true);
  v.go('a');
  v.go('a');
  assert.deepEqual(
    v.requests.map((r) => r.source),
    [{ issue: 1, story: 'build', edition: 'en' }]
  );
  v.requests[0].resolve(v.receipt());
  await Promise.resolve();
  v.emit('click', false);
  v.emit(USER_ACTIVITY_INPUT_EVENT, false, 2813);
  assert.deepEqual(v.calls, []);
  v.emit('keydown', true);
  v.emit('click', true);
  assert.deepEqual(v.calls, [[v.receipt()]]);
  assert.equal(v.storage.size, 0);
  v.setAccount(44);
  v.go('a', '/build', 44);
  v.tracker(44);
  v.setAccount(45);
  v.tracker(45);
  assert.deepEqual(v.calls, [[v.receipt()], [v.receipt(), v.token(44)]]);
});

test('delayed signing accepts a trusted Alzebra bridge input and discards superseded or switched launches', async () => {
  const v = webSession();
  v.setAccount(45);
  v.go('r', '/magazine/1', 45);
  v.launch('a');
  v.go('a', '/build', 45);
  v.emit('wheel', true);
  v.go('r', '/magazine/1', 45);
  v.launch('b', '/app/2813', 'ko');
  v.go('b', '/app/2813', 45);
  v.emit(USER_ACTIVITY_INPUT_EVENT, false, 123);
  v.emit(USER_ACTIVITY_INPUT_EVENT, false, 2813);
  assert.deepEqual(v.calls, []);
  const right = v.receipt('alzebra', 'ko');
  v.requests[1].resolve(right);
  v.requests[0].resolve(v.receipt());
  await Promise.resolve();
  assert.deepEqual(v.calls, [[right, v.token(45)]]);
  v.launch('c');
  v.go('c', '/build', 45);
  v.emit('pointerdown', true);
  v.setAccount(46);
  v.requests[2].resolve(v.receipt());
  await Promise.resolve();
  v.go('c', '/build', 46);
  v.tracker(46);
  assert.equal(v.calls.length, 1);
});

test('stale entries, rejected signing, malformed receipts, unrelated tabs and route exits never carry forward', async () => {
  for (const scenario of [
    'back',
    'hidden',
    'left',
    'failed',
    'wrong',
    'foreign',
    'malformed',
    'beforeLogin',
    'changed',
    'guestExit'
  ]) {
    const v = webSession();
    v.launch('a');
    v.go('a');
    v.emit('touchstart', true);
    if (scenario === 'back') v.emit('popstate', true);
    if (scenario === 'hidden') v.emit('pagehide', true);
    if (scenario === 'left') {
      v.go('x', '/');
      v.go('a');
    }
    if (scenario === 'beforeLogin') v.setAccount(51);
    if (scenario === 'changed') {
      v.setAccount(51);
      v.go('a', '/build', 51);
      v.setAccount(52);
      v.go('a', '/build', 52);
    }
    if (scenario === 'failed') v.requests[0].reject();
    else
      v.requests[0].resolve(
        scenario === 'wrong'
          ? v.receipt('build', 'ko')
          : scenario === 'foreign'
            ? v.receipt('alzebra')
            : scenario === 'malformed'
              ? 'bad'
              : v.receipt()
      );
    await Promise.resolve();
    await Promise.resolve();
    v.go('another', '/build');
    v.emit('pointerdown', true);
    v.setAccount(52);
    v.tracker(52);
    assert.deepEqual(
      v.calls,
      scenario === 'guestExit' ? [[v.receipt()]] : [],
      scenario
    );
  }
});

test('only direct trusted reader activation can request a web receipt', () => {
  const v = webSession();
  v.launch('a', '/build', 'en', 2);
  v.launch('b', '/build', 'fr');
  v.launch('c', '/app/2813?redirect=x');
  v.launch('d', '/build', 'ko', 1, { metaKey: true });
  v.launch('e', '/build', 'en', 1, { isTrusted: false });
  v.launch('f', '/build', 'en', 1, { button: 1 });
  v.win.document.visibilityState = 'hidden';
  v.launch('g');
  assert.equal(v.requests.length, 0);
  const replay = visit('build', '/build', new Map(), 'web.ko');
  replay.start();
  replay.emit('click', true);
  assert.deepEqual(replay.calls, []);
});

test('a cached credential is untrusted until the session confirms it, a later 401 can only fall back to guest', async () => {
  const v = visit();
  let token = 'expired';
  const calls: unknown[][] = [];
  const start = () =>
    startMagazineLanding(
      v.win,
      () => token,
      async (...args) => {
        calls.push(args);
        return { status: args[1] ? 401 : 204 };
      }
    )!;
  const tracker = start();
  v.emit('keydown', true);
  assert.deepEqual(calls, [[v.receipt]]);
  token = 'fixture.' + btoa(JSON.stringify({ sub: 71 })) + '.test';
  tracker.route('loaded', 71);
  tracker(71);
  assert.deepEqual(calls[1], [v.receipt, token]);
  await Promise.resolve();
  assert.deepEqual(calls[2], [v.receipt]);
  token = 'fixture.' + btoa(JSON.stringify({ sub: 72 })) + '.test';
  tracker(72);
  assert.equal(calls.length, 3);
});

test('a vanished token on first confirmed login consumes the visit before another account or reload', async () => {
  const web = webSession();
  web.launch('a');
  web.go('a');
  web.requests[0].resolve(web.receipt());
  await Promise.resolve();
  web.emit('click', true);
  web.tracker(44);
  web.setAccount(45);
  web.tracker(45);
  assert.deepEqual(web.calls, [[web.receipt()]]);

  const qr = visit();
  const sync = qr.start();
  qr.emit('click', true);
  assert.equal(qr.storage.size, 1);
  sync?.(44);
  assert.equal(qr.storage.size, 0);
  const reload = visit('build', '/build', qr.storage);
  reload.win.location.hash = '';
  reload.login();
  reload.start()?.();
  assert.deepEqual(reload.calls, []);
});
