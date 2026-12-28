// 2.7.67 Gate 2 regressions: pin-window reconnect/jump/pagination behavior,
// viewer-keyed Word Battle rankings and campaign analytics, the rankings
// modal's 360px fit, and neutral campaign copy during a Karma V2 rollback.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as chatPins from '../src/helpers/chatPins';
import * as authTokenIdentity from '../src/helpers/authTokenIdentity';
import * as wordBattleRankings from '../src/helpers/wordBattleRankings';
import * as payout from '../src/helpers/lumineCampaignPayout';
import type { ShareAnalyticsReport } from '../src/containers/Home/Store/KarmaStatus/shareAnalytics';
import usernameText from './helpers/usernameText.cjs';

usernameText.stubUsernameText();
const { default: ShareAnalyticsView } = await import(
  '../src/containers/Home/Store/KarmaStatus/ShareAnalyticsView'
);

const require = createRequire(import.meta.url);
const { compile, driver, nodes, deferred, settle } = require('./helpers/chatDialogHarness.cjs');
const root = process.cwd();
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');

// Adds a memoizing useCallback to the shared hook driver (slot-backed via
// useRef, so dependencies behave as in React).
function hooksFor(d: any) {
  return {
    ...d.hooks,
    useCallback(fn: any, deps: any[]) {
      const ref = d.hooks.useRef(null);
      if (
        !ref.current ||
        deps.some((value: any, i: number) => !Object.is(value, ref.current.deps[i]))
      ) {
        ref.current = { fn, deps };
      }
      return ref.current.fn;
    }
  };
}

function token(userId: number) {
  const payload = Buffer.from(JSON.stringify({ sub: userId })).toString('base64url');
  return `h.${payload}.s`;
}

// ---------------------------------------------------------------------------
// Pins · pure helpers
// ---------------------------------------------------------------------------

function rows(from: number, to: number) {
  const result = [];
  for (let id = to; id >= from; id--) result.push({ id, content: `m${id}` });
  return result;
}

function pageServer(total: number, missing: Set<number>) {
  const requests: any[] = [];
  return {
    requests,
    loadPage: async (input: { cursor: number; direction: 'older' }) => {
      requests.push(input);
      const older = rows(1, total).filter((row) => row.id < input.cursor && !missing.has(row.id));
      return { messages: older.slice(0, 20), hasOlder: older.length > 20, hasNewer: true };
    }
  };
}

test('403 and 404 are definitive pin-window denials; transient failures are not', () => {
  assert.equal(chatPins.isDefinitivePinHistoryDenial({ status: 403 }), true);
  assert.equal(chatPins.isDefinitivePinHistoryDenial({ status: 404 }), true);
  for (const failure of [{ status: 500 }, { status: 0 }, new Error('Chat changed'), null, undefined]) {
    assert.equal(chatPins.isDefinitivePinHistoryDenial(failure), false);
  }
});

test('deep history is fully revalidated in one reconnect (560-message window)', async () => {
  const history = { jumpKey: 3, messageId: 300, messages: rows(1, 560), hasOlder: false, hasNewer: true };
  const server = pageServer(560, new Set([3]));
  const next = await chatPins.reloadPinHistoryWindow({ history, loadPage: server.loadPage });
  assert.ok(next);
  const ids = next.messages.map((m) => m.id);
  assert.ok(!ids.includes(3), 'a row deleted near the oldest edge is removed');
  assert.equal(ids.length, 559);
  assert.equal(ids[ids.length - 1], 1);
  assert.equal(next.hasOlder, false);
  assert.ok(server.requests.length > 25, 'continues past the old 25-page cap');
});

test('rows the refresh could not verify are dropped, never kept', async () => {
  const history = { jumpKey: 3, messageId: 300, messages: rows(1, 560), hasOlder: false, hasNewer: true };
  const server = pageServer(560, new Set([3, 400]));
  const next = await chatPins.reloadPinHistoryWindow({ history, loadPage: server.loadPage, maxPages: 2 });
  assert.ok(next);
  const ids = next.messages.map((m) => m.id);
  assert.equal(ids[0], 560);
  assert.equal(ids[ids.length - 1], 521, 'window ends at the verified edge');
  assert.ok(!ids.includes(3));
  assert.equal(next.hasOlder, true, 'the reader can page back from verified ground');
});

test('a whole-window refresh restarts when the chat changes while a later page is pending', async () => {
  const missing = new Set<number>();
  let history: any = { jumpKey: 3, messageId: 100, messages: rows(60, 110), hasOlder: true, hasNewer: true };
  let revision = 0;
  let firstPassPageTwo = true;
  const server = pageServer(400, missing);
  const next = await chatPins.reloadPinHistoryWindowAtRevision({
    getHistory: () => history,
    readRevision: () => revision,
    loadPage: async (input) => {
      if (input.cursor === 91 && firstPassPageTwo) {
        firstPassPageTwo = false;
        // Message 105 (already returned on page one) is deleted now.
        missing.add(105);
        revision++;
        history = { ...history, messages: history.messages.filter((m: any) => m.id !== 105) };
      }
      return server.loadPage(input);
    }
  });
  assert.ok(next);
  assert.ok(!next.messages.some((m) => m.id === 105), 'page one’s stale row is not reinstalled');
  assert.equal(server.requests.filter((r) => r.cursor === 111).length, 2, 'the full window was re-read');
});

test('a jump that already reaches the newest messages goes to the live list', () => {
  assert.equal(chatPins.pinJumpDestination({ hasNewer: false }), 'live');
  assert.equal(chatPins.pinJumpDestination({ hasNewer: true }), 'history');
});

// ---------------------------------------------------------------------------
// Pins · usePins behavior (hook driver)
// ---------------------------------------------------------------------------

function mountPins(loadChatPinContext: (input: any) => Promise<any>) {
  const d = driver();
  const handlers = new Map<string, (event?: any) => void>();
  const toasts: string[] = [];
  const helpers = {
    loadChatPins: async () => ({
      channelId: 5, subchannelId: 0, topicId: 0, revision: 1, canManage: true,
      pins: [], pinnedMessageIds: [], total: 0, nextCursor: null
    }),
    updateChatPin: async () => ({}),
    loadChatPinContext,
    loadChatMessage: async () => ({})
  };
  const mod = compile(
    'src/containers/Chat/Pins/usePins.ts',
    {
      react: d.hooks,
      '~/contexts': {
        useAppContext: (select: any) => select({ requestHelpers: helpers }),
        useKeyContext: (select: any) => select({ myState: { userId: 1 } })
      },
      '~/contexts/Toast': { useToast: () => (t: { message: string }) => toasts.push(t.message) },
      '~/constants/sockets/api': {
        socket: {
          on: (event: string, fn: any) => handlers.set(event, fn),
          off: (event: string) => handlers.delete(event)
        }
      },
      '~/helpers/chatPins': chatPins
    },
    { document: { visibilityState: 'visible', addEventListener() {}, removeEventListener() {} } }
  );
  const scope = { channelId: 5, subchannelId: 0, topicId: 0 };
  let controller: any;
  const render = () => {
    d.render(() => {
      controller = mod.default(scope);
      return null;
    });
    return controller;
  };
  render();
  return {
    get c() {
      return controller;
    },
    render,
    async flush() {
      for (let i = 0; i < 8; i++) {
        await settle();
        render();
      }
    },
    emit: (event: string, payload?: any) => handlers.get(event)!(payload),
    toasts,
    dispose: () => d.dispose()
  };
}

// A /chat/pins/context endpoint over ids 1..400. A jump read (no cursor)
// returns `jumpWindow`; cursor reads page older/newer like the API.
function contextServer({ jumpWindow, missing = new Set<number>() }: { jumpWindow: any; missing?: Set<number> }) {
  const state = { failWith: null as any, gate: null as null | { cursor: number; wait: Promise<void>; onHit?: () => void } };
  const calls: any[] = [];
  return {
    state,
    calls,
    missing,
    load: async (input: any) => {
      calls.push(input);
      if (state.failWith) throw state.failWith;
      if (!input.cursor) return typeof jumpWindow === 'function' ? jumpWindow(input) : jumpWindow;
      if (state.gate && state.gate.cursor === input.cursor) {
        const gate = state.gate;
        state.gate = null;
        gate.onHit?.();
        await gate.wait;
      }
      const all = rows(1, 400).filter((row) => !missing.has(row.id));
      if (input.direction === 'older') {
        const older = all.filter((row) => row.id < input.cursor);
        return { messages: older.slice(0, 20), hasOlder: older.length > 20, hasNewer: true };
      }
      const newer = all.filter((row) => row.id > input.cursor).reverse();
      return { messages: newer.slice(0, 20).reverse(), hasOlder: true, hasNewer: newer.length > 20 };
    }
  };
}

test('usePins: a reconnect that gets 404 (anchor deleted offline) clears the window', async () => {
  const server = contextServer({ jumpWindow: { messageId: 100, messages: rows(90, 110), hasOlder: true, hasNewer: true } });
  const pins = mountPins(server.load);
  await pins.c.jump(100);
  pins.render();
  assert.ok(pins.c.history, 'detached window shown');
  server.state.failWith = { status: 404, message: 'This message is no longer available' };
  pins.emit('connect');
  await pins.flush();
  assert.equal(pins.c.history, null);
  assert.equal(pins.c.historyLoading, false);
  assert.ok(pins.toasts.includes('This message is no longer available'));
  pins.dispose();
});

test('usePins: a reconnect that gets 403 (access revoked) clears the window', async () => {
  const server = contextServer({ jumpWindow: { messageId: 100, messages: rows(90, 110), hasOlder: true, hasNewer: true } });
  const pins = mountPins(server.load);
  await pins.c.jump(100);
  pins.render();
  server.state.failWith = { status: 403, message: 'You cannot access this chat' };
  pins.emit('connect');
  await pins.flush();
  assert.equal(pins.c.history, null);
  pins.dispose();
});

test('usePins: a transient reconnect failure keeps the window', async () => {
  const server = contextServer({ jumpWindow: { messageId: 100, messages: rows(90, 110), hasOlder: true, hasNewer: true } });
  const pins = mountPins(server.load);
  await pins.c.jump(100);
  pins.render();
  const before = pins.c.history;
  server.state.failWith = { status: 500, message: 'Server error', isTransportError: true };
  pins.emit('connect');
  await pins.flush();
  assert.equal(pins.c.history, before);
  assert.equal(pins.c.historyLoading, false);
  pins.dispose();
});

test('usePins: paging into a deleted anchor (404) clears the window too', async () => {
  const server = contextServer({ jumpWindow: { messageId: 100, messages: rows(90, 110), hasOlder: true, hasNewer: true } });
  const pins = mountPins(server.load);
  await pins.c.jump(100);
  pins.render();
  server.state.failWith = { status: 404, message: 'This message is no longer available' };
  await pins.c.loadHistory('older');
  pins.render();
  assert.equal(pins.c.history, null);
  pins.dispose();
});

test('usePins: a message deleted during a multi-page reconnect is never restored', async () => {
  const server = contextServer({ jumpWindow: { messageId: 100, messages: rows(60, 110), hasOlder: true, hasNewer: true } });
  const pins = mountPins(server.load);
  await pins.c.jump(100);
  pins.render();
  assert.ok(pins.c.history.messages.some((m: any) => m.id === 105));
  const release = deferred();
  const reachedPageTwo = deferred();
  server.state.gate = { cursor: 91, wait: release.promise, onHit: () => reachedPageTwo.resolve() };
  pins.emit('connect');
  await reachedPageTwo.promise;
  // Page one (with 105) is already back; 105 is deleted while page two waits.
  server.missing.add(105);
  pins.emit('chat_message_deleted', { channelId: 5, messageId: 105 });
  pins.render();
  assert.ok(!pins.c.history.messages.some((m: any) => m.id === 105));
  release.resolve();
  await pins.flush();
  const ids = pins.c.history.messages.map((m: any) => m.id);
  assert.ok(!ids.includes(105), 'the final window does not reinstall 105');
  assert.equal(ids[0], 110);
  assert.equal(ids[ids.length - 1], 60);
  assert.equal(server.calls.filter((c) => c.cursor === 111).length, 2, 'the whole window was re-read');
  pins.dispose();
});

test('usePins: a jump whose context reaches the newest messages hands off to live chat immediately', async () => {
  const server = contextServer({
    jumpWindow: (input: any) =>
      input.messageId === 50
        ? { messageId: 50, messages: rows(40, 60), hasOlder: true, hasNewer: true }
        : { messageId: 395, messages: rows(385, 400), hasOlder: true, hasNewer: false }
  });
  const pins = mountPins(server.load);
  // Already detached in older history (the old code kept a detached copy).
  await pins.c.jump(50);
  pins.render();
  assert.ok(pins.c.history);
  await pins.c.jump(395);
  pins.render();
  assert.equal(pins.c.history, null, 'no detached copy of the newest messages');
  assert.equal(pins.c.highlightId, 395);
  assert.equal(pins.c.liveReveal.messageId, 395, 'the live list reveals the requested target');
  const key = pins.c.liveReveal.key;
  pins.c.clearLiveReveal(key + 1);
  pins.render();
  assert.ok(pins.c.liveReveal, 'only the matching request is cleared');
  pins.c.clearLiveReveal(key);
  pins.render();
  assert.equal(pins.c.liveReveal, null);
  pins.dispose();
});

test('usePins: pagination captures the scroll anchor after the response, right before committing', async () => {
  const server = contextServer({ jumpWindow: { messageId: 100, messages: rows(90, 110), hasOlder: true, hasNewer: true } });
  const pins = mountPins(server.load);
  await pins.c.jump(100);
  pins.render();
  const events: string[] = [];
  const release = deferred();
  server.state.gate = { cursor: 90, wait: release.promise, onHit: () => events.push('requested') };
  pins.c.historyView.current = { captureScrollAnchor: () => events.push('captured') };
  const loading = pins.c.loadHistory('older');
  await settle();
  // The reader scrolls while the request is pending: nothing captured yet.
  assert.deepEqual(events, ['requested']);
  events.push('response');
  release.resolve();
  await loading;
  pins.render();
  assert.deepEqual(events, ['requested', 'response', 'captured']);
  assert.equal(pins.c.history.messages[pins.c.history.messages.length - 1].id, 70);
  pins.dispose();
});

test('DisplayedMessages leaves anchor capture to the controller and reveals live jumps', () => {
  const source = read('src/containers/Chat/Body/MessagesContainer/DisplayedMessages.tsx');
  const handler = source.slice(
    source.indexOf('async function handleLoadPinHistory('),
    source.indexOf('function capturePinScrollAnchor()')
  );
  assert.ok(handler.length > 0);
  assert.doesNotMatch(handler.replace(/\/\/.*$/gm, ''), /capturePinScrollAnchor\(\)/);
  assert.match(source, /pins\?\.clearLiveReveal\(pinLiveReveal\.key\)/);
  assert.doesNotMatch(source, /revealLiveMessage/);
});

// ---------------------------------------------------------------------------
// Word Battle rankings · viewer identity + 360px fit
// ---------------------------------------------------------------------------

function mountRankings() {
  const d = driver();
  const calls: Array<{ scope: string; userId: number | null; reply: any }> = [];
  const styles: string[] = [];
  const View = (props: any) => React.createElement('section', props);
  const state = { userId: 1 };
  // Stable like the real context: helper identity never changes per render.
  const requestHelpers = {
    loadWordBattleRankings: ({ scope, userId }: any) => {
      const reply = deferred();
      calls.push({ scope, userId, reply });
      return reply.promise;
    }
  };
  const mod = compile('src/components/WordBattleRankings/index.tsx', {
    react: hooksFor(d),
    '@emotion/css': {
      css: (parts: TemplateStringsArray, ...values: unknown[]) => {
        const text = parts.reduce((s, part, i) => s + part + (values[i] ?? ''), '');
        styles.push(text);
        return `css-${styles.length - 1}`;
      }
    },
    '~/components/ErrorBoundary': ({ children }: any) => children,
    '~/components/ProfilePic': () => null,
    '~/components/Texts/UsernameText': () => null,
    '~/contexts': {
      useAppContext: (select: any) => select({ requestHelpers }),
      useKeyContext: (select: any) => select({ myState: { userId: state.userId } })
    },
    '~/helpers/authTokenIdentity': authTokenIdentity,
    '~/helpers/wordBattleRankings': wordBattleRankings,
    './View': View
  });
  let tree: any;
  const render = () => {
    tree = d.render(() => mod.default({}));
    return tree;
  };
  render();
  const view = () => nodes(tree, (n: any) => n.type === View)[0].props;
  return { d, calls, styles, state, render, view, get tree() { return tree; } };
}

function board(myId: number) {
  return {
    scope: 'month',
    monthLabel: 'December 2026',
    top30s: [{ id: 5, username: 'lead', profilePicUrl: null, rank: 1, score: 40, wins: 9, level5Wins: 1, flawlessWins: 2, flawlessRate: 22 }],
    all: [{ id: myId, username: `viewer${myId}`, profilePicUrl: null, rank: 7, score: 12, wins: 3, level5Wins: 0, flawlessWins: 1, flawlessRate: 33 }],
    myRank: { id: myId, username: `viewer${myId}`, profilePicUrl: null, rank: 7, score: 12, wins: 3, level5Wins: 0, flawlessWins: 1, flawlessRate: 33 }
  };
}

test('rankings: switching viewer drops A’s board, re-reads bound to B and ignores A’s late reply', async () => {
  const r = mountRankings();
  assert.equal(r.calls.length, 1);
  assert.deepEqual([r.calls[0].scope, r.calls[0].userId], ['month', 1]);
  r.calls[0].reply.resolve(board(1));
  await settle();
  r.render();
  assert.equal(r.view().rankings.myRank.id, 1);

  // A's All-Time read is still pending when B takes over the open modal.
  r.view().onScopeChange('all');
  r.render();
  assert.deepEqual([r.calls[1].scope, r.calls[1].userId], ['all', 1]);
  r.state.userId = 2;
  r.render();
  assert.equal(r.view().myId, 2);
  assert.equal(r.view().rankings, null);
  assert.equal(r.calls.length, 3, 'the identity change issues a new request');
  assert.deepEqual([r.calls[2].scope, r.calls[2].userId], ['all', 2]);

  r.calls[1].reply.resolve({ ...board(1), scope: 'all', monthLabel: null });
  await settle();
  r.render();
  assert.equal(r.view().rankings, null, 'A’s late All-Time board was discarded');

  // A's cached This Month board (with A's "Around Me" / "Your rank") is gone.
  r.view().onScopeChange('month');
  r.render();
  assert.equal(r.view().rankings, null);
  const forB = r.calls[r.calls.length - 1];
  assert.deepEqual([forB.scope, forB.userId], ['month', 2]);
  forB.reply.resolve(board(2));
  await settle();
  r.render();
  assert.equal(r.view().rankings.myRank.id, 2);
  assert.ok(r.calls.every((c) => c.userId === 1 || c.userId === 2));
  r.d.dispose();
});

test('rankings: an account-changed rejection is dropped silently, not shown as an error', async () => {
  const r = mountRankings();
  r.calls[0].reply.reject(authTokenIdentity.createAccountChangedError());
  await settle();
  r.render();
  assert.equal(r.view().error, '');
  r.d.dispose();
});

test('rankings: the board wrapper fills and may shrink inside the Modal body (360px fit)', () => {
  const r = mountRankings();
  const wrapper = nodes(r.tree, (n: any) => n.type === 'div')[0];
  assert.ok(wrapper, 'outer wrapper is the Modal body’s flex item');
  const index = Number(String(wrapper.props.className).replace('css-', ''));
  const rule = r.styles[index].replace(/\s+/g, ' ');
  assert.match(rule, /width: 100%;/);
  assert.match(rule, /min-width: 0;/);
  r.d.dispose();
});

// ---------------------------------------------------------------------------
// Request helpers · bound to the displayed viewer
// ---------------------------------------------------------------------------

function genericDeps(file: string) {
  const source = read(file);
  const imports = Array.from(source.matchAll(/from '([^']+)'/g)).map((m) => m[1]);
  const generic: any = new Proxy(function () {}, {
    get: (_t, key) => (key === '__esModule' ? true : key === Symbol.toPrimitive ? () => '' : generic),
    apply: () => generic
  });
  const deps: Record<string, any> = {};
  for (const name of imports) deps[name] = generic;
  deps['~/constants/URL'] = { __esModule: true, default: 'https://api.test' };
  deps['~/constants/siteBrand'] = { SITE_NAME: 'Twinkle' };
  deps['~/helpers/authTokenIdentity'] = authTokenIdentity;
  return deps;
}

function boundHelpers(file: string) {
  const gets: string[] = [];
  const credential = { value: token(1) };
  const deps = genericDeps(file);
  deps['./axiosInstance'] = {
    __esModule: true,
    default: {
      get: async (url: string) => {
        gets.push(url);
        if (url.includes('swap')) credential.value = token(2);
        return { data: { ok: true } };
      }
    }
  };
  const helpers = compile(file, deps).default({
    auth: () => ({ headers: { authorization: credential.value } }),
    handleError: (e: unknown) => Promise.reject(e)
  });
  return { helpers, gets, credential };
}

test('loadKarmaShareAnalytics binds every page (incl. cursor pages) to the viewer', async () => {
  const { helpers, gets, credential } = boundHelpers('src/contexts/requestHelpers/user.ts');
  assert.deepEqual(await helpers.loadKarmaShareAnalytics({ days: 14, userId: 1 }), { ok: true });
  await assert.rejects(
    helpers.loadKarmaShareAnalytics({ days: 14, cursor: 'next', userId: 2 }),
    (error: any) => error.code === 'account_changed'
  );
  assert.equal(gets.length, 1, 'another viewer’s page is never requested');
  await assert.rejects(
    helpers.loadKarmaShareAnalytics({ days: 14, cursor: 'swap', userId: 1 }),
    (error: any) => error.code === 'account_changed',
    'a credential replaced in flight discards the page'
  );
  assert.match(gets[1], /cursor=swap/);
  credential.value = token(1);
});

test('loadWordBattleRankings is bound to the displayed viewer', async () => {
  const { helpers, gets } = boundHelpers('src/contexts/requestHelpers/chat.ts');
  assert.deepEqual(await helpers.loadWordBattleRankings({ scope: 'month', userId: 1 }), { ok: true });
  await assert.rejects(
    helpers.loadWordBattleRankings({ scope: 'all', userId: 2 }),
    (error: any) => error.code === 'account_changed'
  );
  assert.deepEqual(gets, ['https://api.test/chat/vocabulary/battle/rankings?scope=month']);
});

// ---------------------------------------------------------------------------
// Campaign analytics panel · viewer identity
// ---------------------------------------------------------------------------

function mountAnalytics() {
  const d = driver();
  const calls: Array<{ input: any; reply: any }> = [];
  const View = (props: any) => React.createElement('section', props);
  const Loading = () => null;
  const state = { viewerId: 1 };
  const requestHelpers = {
    loadKarmaShareAnalytics: (input: any) => {
      const reply = deferred();
      calls.push({ input, reply });
      return reply.promise;
    },
    createLumineShareLink: async () => ({}),
    archiveLumineShareLink: async () => ({})
  };
  const mod = compile('src/containers/Home/Store/KarmaStatus/ShareAnalyticsPanel.tsx', {
    react: hooksFor(d),
    'react-router-dom': { useNavigate: () => () => {} },
    '~/components/Loading': Loading,
    '~/contexts': {
      useAppContext: (select: any) => select({ requestHelpers })
    },
    '~/helpers/authTokenIdentity': authTokenIdentity,
    './ShareAnalyticsView': View
  });
  let tree: any;
  const render = () => {
    tree = d.render(() => mod.default({ viewerId: state.viewerId }));
    return tree;
  };
  render();
  const view = () => {
    const found = nodes(tree, (n: any) => n.type === View);
    return found.length ? found[0].props : null;
  };
  return { d, calls, state, render, view, get tree() { return tree; } };
}

function report(label: string, nextCursor: string | null = null) {
  return {
    summary: {},
    nextCursor,
    dailySeries: [],
    links: [{ id: label.length, label, appTitle: `${label} app` }],
    featuredAppsToShare: [],
    promotedByOthers: [{ promoterUserId: 9, username: `${label}-fan`, buildId: 1, appTitle: 'X' }]
  };
}

test('analytics: a viewer switch clears A’s campaigns and re-reads bound to B', async () => {
  const a = mountAnalytics();
  assert.deepEqual(a.calls[0].input, { days: 14, userId: 1 });
  a.calls[0].reply.resolve(report('A-campaign', 'cursorA'));
  await settle();
  a.render();
  assert.equal(a.view().report.links[0].label, 'A-campaign');

  // A's next page is pending when B takes over.
  a.view().onLoadMore();
  a.render();
  assert.deepEqual(a.calls[1].input, { days: 14, cursor: 'cursorA', userId: 1 });

  a.state.viewerId = 2;
  a.render();
  assert.equal(a.view(), null, 'A’s label and promoters are gone at once (loading)');
  assert.deepEqual(a.calls[2].input, { days: 14, userId: 2 }, 'a second, viewer-bound request');

  a.calls[1].reply.resolve(report('A-page-two'));
  await settle();
  a.render();
  assert.equal(a.view(), null, 'A’s late page is discarded');

  a.calls[2].reply.resolve(report('B-campaign'));
  await settle();
  a.render();
  assert.equal(a.view().report.links.length, 1);
  assert.equal(a.view().report.links[0].label, 'B-campaign');
  assert.equal(a.view().report.promotedByOthers[0].username, 'B-campaign-fan');
  assert.equal(a.view().loadingMore, false);
  a.d.dispose();
});

test('analytics: the panel is keyed by viewer where Settings mounts it', () => {
  const source = read('src/containers/Home/Store/KarmaStatus/index.tsx');
  assert.match(source, /<ShareAnalyticsPanel\s+key=\{userId\}\s+viewerId=\{userId\}[\s/]/);
});

// ---------------------------------------------------------------------------
// Karma V2 rollback · neutral copy, recorded earnings kept
// ---------------------------------------------------------------------------

const zeroRates = { outsideVisitKp: 0, memberClickKp: 0, signupKp: 0, creatorVisitRoyaltyKp: 0, creatorSignupRoyaltyKp: 0 };
const otherRates = { outsideVisitKp: 15, memberClickKp: 3, signupKp: 300, creatorVisitRoyaltyKp: 3, creatorSignupRoyaltyKp: 50 };

function rollbackReport(linkPayout: Record<string, unknown>): ShareAnalyticsReport {
  return {
    summary: {
      outsideVisits: 3, engagedOutsideVisits: 2, engagedRate: 0.66, avgDwellSec: 40, memberVisits: 1,
      signupsJoined: 1, signupsActivated: 0, totalKpEarned: 48, cpcKpEarned: 45, cpaKpEarned: 0,
      royaltyKpEarned: 3, todayOutsideVisits: 1, dailyOutsideCap: 30, todayMemberVisits: 0, dailyMemberCap: 10
    },
    nextCursor: null,
    dailySeries: [],
    links: [
      {
        id: 4, code: 'abc', buildId: 9, appTitle: 'Red Square', appThumbUrl: null, isOwnApp: false,
        label: 'Discord', url: 'https://red-square.lumine.app/?r=abc', host: 'red-square.lumine.app',
        isCustomDomain: false, showCustomDomainTip: false, isArchived: false, clicks: 3, outsideVisits: 3,
        engagedOutsideVisits: 2, avgDwellSec: 40, memberVisits: 1, signupsJoined: 0, signupsActivated: 0,
        kpEarned: 45, createdAt: 1, ...linkPayout
      } as any
    ],
    featuredAppsToShare: [
      { buildId: 9, appTitle: 'Red Square', appThumbUrl: null, isOwnApp: false, standaloneUrl: 'https://red-square.lumine.app/', host: 'red-square.lumine.app', isCustomDomain: false, ...linkPayout } as any
    ],
    promotedByOthers: [{ promoterUserId: 11, username: 'Mina', buildId: 7, appTitle: 'Math Lab' }]
  };
}

function renderDashboard(r: ShareAnalyticsReport) {
  return renderToStaticMarkup(
    React.createElement(ShareAnalyticsView, { report: r, onCreate() {}, onCopy() {}, onArchive() {}, onRetry() {}, onOpenBuild() {} })
  );
}

test('rollback: zero rates show no Champion Bonus, no promised earnings, and keep recorded KP', () => {
  const html = renderDashboard(rollbackReport({ isOtherCreatorApp: true, payoutRates: zeroRates }));
  assert.doesNotMatch(html, /link-champion-badge/);
  assert.doesNotMatch(html, /Champion Bonus/);
  assert.match(html, /KP payouts are paused right now/);
  assert.doesNotMatch(html, /You earn a royalty/);
  assert.match(html, /Members promoting your apps/);
  assert.match(html, /Royalties their links earn you appear in KP Earned/);
  assert.match(html, /\+48 KP/, 'total recorded earnings stay visible');
  assert.match(html, /\+45</, 'the link’s recorded kpEarned stays visible');

  const unknown = renderDashboard(rollbackReport({ isOtherCreatorApp: true }));
  assert.doesNotMatch(unknown, /Champion Bonus/, 'isOtherCreatorApp without rates is not an offer');
  assert.doesNotMatch(unknown, /lumine-campaign-offer/);

  const live = renderDashboard(rollbackReport({ isOtherCreatorApp: true, payoutRates: otherRates }));
  assert.match(live, /data-testid="link-champion-badge"/);
});

test('rollback: payout helpers derive offers only from positive returned rates', () => {
  assert.equal(payout.hasChampionBonus({ isOtherCreatorApp: true, payoutRates: zeroRates }), false);
  assert.equal(payout.hasChampionBonus({ isOtherCreatorApp: true }), false);
  assert.equal(payout.hasChampionBonus({ isOtherCreatorApp: false, payoutRates: otherRates }), false);
  assert.equal(payout.hasChampionBonus({ isOtherCreatorApp: true, payoutRates: otherRates }), true);
  assert.equal(payout.hasActiveCampaignPayout(null), false);
  assert.equal(payout.hasActiveCampaignPayout({ isOtherCreatorApp: false, payoutRates: zeroRates }), false);
});

test('rollback: Settings shows neutral share copy when launchpad is omitted or rates are zero', () => {
  for (const referrals of [undefined, null, { cpcOutsideKp: 0, kpPerAction: 0 }]) {
    const offer = payout.describeReferralLaunchpadOffer(referrals);
    assert.equal(offer.pill, null);
    assert.doesNotMatch(offer.description, /\bearn\b/i);
  }
  const live = payout.describeReferralLaunchpadOffer({ cpcOutsideKp: 12, kpPerAction: 250 });
  assert.equal(live.pill, '+12 KP / outside visit · +250 KP / signup');
  assert.match(live.description, /earn KP/);
  const source = read('src/containers/Home/Store/KarmaStatus/index.tsx');
  assert.doesNotMatch(source, /\?\? 10\b|\?\? 200\b/, 'no hardcoded 10/200 KP fallback');
  assert.match(source, /describeReferralLaunchpadOffer\(referrals\)/);
});

test('rollback: the share modal lead is neutral until the server quotes the link', () => {
  const d = driver();
  const Modal = ({ children }: any) => React.createElement('div', null, children);
  const mod = compile('src/components/Modals/LumineShareLinkModal.tsx', {
    react: d.hooks,
    'react-router-dom': { useNavigate: () => () => {} },
    '@emotion/css': { css: () => 'cls' },
    '~/components/Modal': Modal,
    '~/components/Button': ({ children }: any) => React.createElement('button', null, children),
    '~/components/Icon': () => null,
    '~/components/LumineCampaignOffer': () => null,
    '~/contexts': { useAppContext: (select: any) => select({ requestHelpers: { createLumineShareLink: async () => ({}) } }) },
    '~/helpers/lumineCampaignPayout': payout
  });
  const tree = d.render(() => mod.default({ buildId: 9, appTitle: 'Red Square', host: 'red-square.lumine.app', onHide() {} }));
  const html = renderToStaticMarkup(tree);
  assert.match(html, /Red Square/);
  assert.doesNotMatch(html, /You earn KP/);
  assert.doesNotMatch(html, /\bearn\b/i);
  d.dispose();
});
