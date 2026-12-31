import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import * as limits from '../src/helpers/childLimitResponse';

const open = { phase: 'open', reason: null, closesAt: null, opensAt: null };
const disconnected = {
  connected: false,
  state: open,
  limits: [],
  settings: [],
  decides: false,
  chat: ''
};
const parent = { linkId: 7, parentName: 'Parent', answer: '', on: true };
const stopped = {
  connected: true,
  decides: false,
  chat: 'off',
  state: { phase: 'stopped', reason: 'pause', closesAt: 500, opensAt: null },
  limits: [],
  settings: [{ ...parent, kind: 'pause', value: 'on' }]
};

test('incomplete replies cannot enter the app or the limits modal', () => {
  for (const reply of [
    undefined,
    null,
    '',
    '<html>offline</html>',
    { connected: false },
    { ...disconnected, chat: 'off' },
    { ...disconnected, settings: stopped.settings },
    { ...disconnected, state: { ...open, closesAt: 500 } },
    { connected: false, state: stopped.state },
    { ...stopped, state: undefined },
    { ...stopped, state: {} },
    { ...stopped, state: { ...open, phase: 'unknown' } },
    { ...stopped, limits: [null] },
    { ...stopped, limits: [parent] },
    { ...stopped, settings: undefined },
    { ...stopped, settings: {} },
    { ...stopped, settings: [null] }
  ]) {
    assert.throws(() => limits.readChildTime(reply));
    assert.throws(() => limits.readChildLimits(reply));
  }
});

test('website rules pass through intact and only time polling accepts the standalone app exemption', () => {
  const compact = { connected: false, state: open };
  assert.equal(limits.readChildTime(compact), null);
  assert.throws(() => limits.readChildLimits(compact));
  for (const phase of ['soon', 'finishing']) {
    const reply = {
      connected: true,
      decides: true,
      chat: 'friends',
      settings: [],
      state: { phase, reason: 'time', closesAt: 300, opensAt: 600 },
      limits: [
        {
          ...parent,
          answer: 'yes',
          limit: { dailyMinutes: 60, bedtimeStart: null, bedtimeEnd: null }
        }
      ]
    };
    assert.equal(limits.readChildTime(reply), reply);
    assert.equal(limits.readChildLimits(reply), reply);
  }
});

// Drive the actual effect with a controlled clock and request sequence.
function polling(replies: unknown[]) {
  let latest: any = null;
  let tick!: () => void;
  let cleanup!: () => void;
  const hooks = {
    useState: () => [
      null,
      (next: unknown) => {
        latest = next;
      }
    ],
    useEffect: (mount: () => () => void) => {
      cleanup = mount();
    }
  };
  const target = new EventTarget();
  const source = readFileSync(
    new URL('../src/containers/App/ChildLimit/useChildLimit.ts', import.meta.url),
    'utf8'
  );
  const script = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  });
  const api: any = {};
  const modules: Record<string, unknown> = {
    react: hooks,
    '~/helpers/childLimitResponse': limits,
    '~/contexts': { useAppContext: () => async () => replies.shift() }
  };
  runInNewContext(script.outputText, {
    exports: api,
    require: (name: string) => modules[name],
    document: target,
    window: Object.assign(new EventTarget(), {
      setInterval: (cb: () => void) => {
        tick = cb;
      },
      clearInterval() {}
    })
  });
  return {
    mount: (id: number) => api.useChildLimit(id),
    unmount: () => cleanup(),
    tick: () => tick(),
    async snapshot() {
      await new Promise((resolve) => setImmediate(resolve));
      return latest?.now ?? null;
    }
  };
}

test('missing state retries on first load and preserves a stop until a valid refresh', async () => {
  const replies = [{ connected: false }, stopped, { connected: false }, disconnected, stopped];
  const poll = polling(replies);
  poll.mount(42);
  assert.equal(await poll.snapshot(), null);
  for (const expected of [stopped, stopped, disconnected, disconnected]) {
    poll.tick();
    assert.equal(await poll.snapshot(), expected);
  }
  assert.equal(replies.length, 1, 'polling stops once disconnection is confirmed');
  poll.unmount();
  poll.mount(43);
  poll.unmount();
  assert.equal(await poll.snapshot(), null, 'a late reply cannot restore a signed-out account');
});

const restricted = {
  ...disconnected,
  connected: true,
  chat: 'off',
  settings: [{ ...parent, kind: 'chat', value: 'off' }]
};
const unrestricted = { ...restricted, chat: '', settings: [] };
const missingChat = { ...restricted };
Reflect.deleteProperty(missingChat, 'chat');

for (const [label, invalid] of [
  ['disconnected stop', { ...disconnected, state: stopped.state }],
  ['missing settings on disconnection', { ...disconnected, settings: undefined }],
  ['missing chat rule', missingChat]
] as const) {
  test(`${label} keeps chat off and retries until an explicit unrestricted reply`, async () => {
    const poll = polling([restricted, invalid, unrestricted]);
    poll.mount(42);
    assert.equal(await poll.snapshot(), restricted);
    poll.tick();
    assert.equal(await poll.snapshot(), restricted);
    poll.tick();
    assert.equal(await poll.snapshot(), unrestricted);
    poll.unmount();
    assert.throws(() => limits.readChildLimits(invalid));
  });
}
