// 2.7.68 Gate 2 regressions: viewer-bound paid spins and author responses,
// receipt-time wallet settlement, ordered Rewards/content/Home response
// caches, transferred-build eligibility, News target links, Home top picks,
// the one Wand link parser, the Wordle 423 message, odds/material validation
// and the code-point reply limit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as roulette from '../src/helpers/vocabRouletteOdds';
import * as responses from '../src/helpers/recommendationAuthorResponses';
import * as authTokenIdentity from '../src/helpers/authTokenIdentity';
import * as embeds from '../src/helpers/aiCardEmbedHelpers';
import * as wandLinks from '../src/helpers/openWandLinks';
import * as itemArt from '../src/components/Satchel/itemArt';
import {
  describeWordMasterBreak,
  settleBonusSpin
} from '../src/helpers/bonusSpinSettlement';
import {
  requestSatchelReload,
  subscribeSatchelReload
} from '../src/helpers/satchelSnapshot';
import NotiReducer from '../src/contexts/Notification/reducer';
import { buildSync } from 'esbuild';

const require = createRequire(import.meta.url);
const { compile, driver } = require('./helpers/chatDialogHarness.cjs');
const statusHarness = require('./helpers/recommendationStatus.cjs');
const root = process.cwd();
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');
const css = (parts: TemplateStringsArray, ...values: unknown[]) =>
  parts.reduce((s, part, i) => s + part + (values[i] ?? ''), '');
const emotion = { css, cx: (...n: unknown[]) => n.filter(Boolean).join(' '), keyframes: () => 'kf' };
const commas = (n: number) => Number(n).toLocaleString('en-US');
const generic: any = new Proxy(function () {}, {
  get: (_t, key) => (key === '__esModule' ? true : generic),
  apply: () => generic
});
function compileLoose(file: string, overrides: Record<string, any>) {
  const deps: Record<string, any> = {};
  for (const [, name] of read(file).matchAll(/from '([^']+)'/g)) deps[name] = generic;
  return compile(file, { ...deps, ...overrides });
}
// The Content and Home reducers read import.meta.env (via defaultValues), so
// they are bundled with an empty env, like the other reducer tests.
function loadTypeScriptModule(file: string) {
  const entryPoint = path.join(root, file);
  const output = buildSync({
    bundle: true,
    define: { 'import.meta.env': JSON.stringify({}) },
    entryPoints: [entryPoint],
    format: 'cjs',
    platform: 'node',
    write: false
  }).outputFiles[0].text;
  const mod: { exports: any } = { exports: {} };
  new Function('require', 'module', 'exports', output)(createRequire(entryPoint), mod, mod.exports);
  return mod.exports;
}
const ContentReducer = loadTypeScriptModule('src/contexts/Content/reducer.ts').default;
const HomeReducer = loadTypeScriptModule('src/contexts/Home/reducer.ts').default;
const tokenFor = (sub: number) =>
  `h.${Buffer.from(JSON.stringify({ sub })).toString('base64url')}.sig`;
const isAccountChanged = (error: any) => error?.code === 'account_changed';

// P1 #1 · viewer-bound writes ------------------------------------------------

function loadWriteHelpers(getToken: () => string) {
  const sent: string[] = [];
  let swapDuringFlight: (() => void) | null = null;
  const respond = (data: any) => async (url: string) => {
    sent.push(url.replace('https://api.test', ''));
    swapDuringFlight?.();
    return { data };
  };
  const auth = () => ({ headers: { authorization: getToken(), 'x-twinkle-client-version': '2.7.68' } });
  const handleError = (e: unknown) => Promise.reject(e);
  const chat = compileLoose('src/contexts/requestHelpers/chat.ts', {
    axios: { __esModule: true, default: { get: respond({ outcome: 'coins_1000', coins: 5500, materialGrant: null }) } },
    '~/constants/URL': { __esModule: true, default: 'https://api.test' },
    '~/helpers/vocabRouletteOdds': roulette,
    '~/helpers/authTokenIdentity': authTokenIdentity
  }).default({ auth, handleError });
  const content = compileLoose('src/contexts/requestHelpers/content.ts', {
    './axiosInstance': {
      __esModule: true,
      default: {
        post: respond({ response: { recommendationId: 41, authorThanked: true } }),
        put: respond({ response: { recommendationId: 41, authorReply: 'Thanks!' } })
      }
    },
    '~/constants/URL': { __esModule: true, default: 'https://api.test' },
    '~/helpers/authTokenIdentity': authTokenIdentity
  }).default({ auth, handleError });
  return {
    sent,
    onFlight(fn: (() => void) | null) {
      swapDuringFlight = fn;
    },
    writes: {
      spin: (expectedUserId: any) => chat.getVocabRouletteResult({ word: 'tide', expectedUserId }),
      thank: (expectedUserId: any) => content.thankRecommendation({ recommendationId: 41, expectedUserId }),
      reply: (expectedUserId: any) => content.replyToRecommendation({ recommendationId: 41, replyText: 'Thanks!', expectedUserId })
    }
  };
}

test('a spin, Thanks or reply never goes out under another account, and a credential swapped in flight never merges', async () => {
  let token = tokenFor(7);
  const harness = loadWriteHelpers(() => token);
  for (const [name, write] of Object.entries(harness.writes)) {
    harness.sent.length = 0;
    token = tokenFor(7);
    harness.onFlight(null);
    // bound to the viewer on screen: sent once
    assert.ok(await write(7), name);
    assert.equal(harness.sent.length, 1, `${name} sent`);

    // another tab switched to account 9 before dispatch: nothing is sent
    token = tokenFor(9);
    await assert.rejects(write(7), isAccountChanged, `${name} refused for a foreign token`);
    // no displayed viewer: refused too (never an unbound paid/public write)
    token = tokenFor(7);
    await assert.rejects(write(undefined), isAccountChanged, `${name} refused unbound`);
    assert.equal(harness.sent.length, 1, `${name}: refused writes were never sent`);

    // the credential changed while the request was in flight: rejected
    harness.onFlight(() => {
      token = tokenFor(9);
    });
    await assert.rejects(write(7), isAccountChanged, `${name} receipt after a swap`);
  }
  for (const file of ['src/contexts/requestHelpers/chat.ts', 'src/contexts/requestHelpers/content.ts']) {
    assert.match(read(file), /bindRequestToRequiredAccount\(auth, expectedUserId\)/, file);
  }
});

// P1 #2 · receipt-time settlement -----------------------------------------------

function spinDeps(overrides: Record<string, any> = {}) {
  const calls: any[] = [];
  let viewer = 7;
  const deps = {
    word: 'tide',
    viewerId: 7,
    getCurrentViewerId: () => viewer,
    getVocabRouletteResult: async (args: any) => {
      calls.push(['request', args]);
      return { outcome: 'coins_1000', coins: 5500, message: 'You won 1,000 Coins!', materialGrant: null };
    },
    applyCoins: (args: any) => calls.push(['coins', args]),
    reloadBalances: (userId: number) => calls.push(['reload', userId]),
    ...overrides
  };
  return { deps, calls, setViewer: (id: number) => { viewer = id; } };
}

test('a confirmed spin writes the absolute wallet on HTTP receipt, before (and without) the wheel landing', async () => {
  const { deps, calls } = spinDeps();
  const settled = await settleBonusSpin(deps);
  assert.equal(settled.type, 'outcome');
  assert.deepEqual(calls, [
    ['request', { word: 'tide', expectedUserId: 7 }],
    ['coins', { userId: 7, coins: 5500 }]
  ], 'the wallet is written as soon as the receipt arrives');
  const panel = read('src/containers/Chat/Body/Collect/Vocabulary/WordModal/DictionaryTab/EmptyDictionary/BonusRoulette.tsx');
  assert.doesNotMatch(panel, /onSpinComplete/, 'no wallet write waits for animation completion');
  assert.match(panel, /settleBonusSpin\(\{/);
});

test('an alreadyExists retry or a lost receipt reloads the canonical wallet and Satchel; a switched viewer gets nothing', async () => {
  const taken = spinDeps({
    getVocabRouletteResult: async () => ({ alreadyExists: true, message: 'Someone else has already spun the wheel for this word.' })
  });
  assert.equal((await settleBonusSpin(taken.deps)).type, 'taken');
  assert.deepEqual(taken.calls, [['reload', 7]], 'ambiguous: reload, never guess a balance');

  const lost = spinDeps({
    getVocabRouletteResult: async () => Promise.reject({ status: 500, isTransportError: true, message: 'Network Error' })
  });
  await assert.rejects(settleBonusSpin(lost.deps), (e: any) => e.isTransportError);
  assert.deepEqual(lost.calls, [['reload', 7]]);

  const refused = spinDeps({
    getVocabRouletteResult: async () => Promise.reject({ status: 409, code: 'insufficient_coins' })
  });
  await assert.rejects(settleBonusSpin(refused.deps));
  assert.deepEqual(refused.calls, [], 'a definite refusal has nothing to reconcile');

  // the viewer changed while the spin was in flight: no wallet write
  const switched = spinDeps();
  switched.deps.getVocabRouletteResult = async () => {
    switched.setViewer(9);
    return { outcome: 'coins_1000', coins: 5500 };
  };
  assert.equal((await settleBonusSpin(switched.deps)).type, 'account_changed');
  assert.deepEqual(switched.calls, []);

  const swapped = spinDeps({
    getVocabRouletteResult: async () => Promise.reject(authTokenIdentity.createAccountChangedError())
  });
  assert.equal((await settleBonusSpin(swapped.deps)).type, 'account_changed');
  assert.deepEqual(swapped.calls, []);

  const reloads: number[] = [];
  const stop = subscribeSatchelReload(() => reloads.push(1));
  requestSatchelReload();
  stop();
  requestSatchelReload();
  assert.equal(reloads.length, 1, 'an open Satchel re-reads on request');
  assert.match(read('src/components/Satchel/SatchelModal.tsx'), /subscribeSatchelReload\(\(\) => \{\s*void refresh\(\);/);
});

test('a 423 without a break handler (Wordle) explains itself inline instead of resetting silently', async () => {
  const blocked = spinDeps({ getVocabRouletteResult: async () => ({ wordMasterBreak: { active: true } }) });
  const settled = await settleBonusSpin(blocked.deps);
  assert.deepEqual(settled, { type: 'break', status: { active: true } });
  assert.deepEqual(blocked.calls, []);
  assert.match(describeWordMasterBreak({ active: true }), /Word Master break/);
  assert.equal(describeWordMasterBreak({ message: 'Take a short quiz first.' }), 'Take a short quiz first.');
  const panel = read('src/containers/Chat/Body/Collect/Vocabulary/WordModal/DictionaryTab/EmptyDictionary/BonusRoulette.tsx');
  assert.match(panel, /if \(callbacksRef\.current\.onWordMasterBreak\) \{[\s\S]*?\} else \{[\s\S]*?setSpinError\(describeWordMasterBreak\(settlement\.status\)\)/);
});

// P2 · Rewards ordering --------------------------------------------------------

const THANKED = { recommendationId: 41, authorThanked: true, authorThankedAt: 1791500000, authorReply: 'Thank you!', authorRepliedAt: 1791500001 };
const preWriteRow = (id: string, recommendationId = 41) => ({
  id, source: 'recommendation', recommendationId, reason: 'Clear steps',
  authorThanked: false, authorThankedAt: null, authorReply: null, authorRepliedAt: null
});

test('a Rewards read that started before a confirmed Thanks/reply never reverts it (first page or later page)', () => {
  const readBefore = responses.tickRecommendationResponseClock();
  const morePageBefore = responses.tickRecommendationResponseClock();
  let state: any = { notiObj: { 7: { rewards: [preWriteRow('recommendation:9', 9)], rewardsRequestOrder: 1 } } };
  // the reply lands on vault:1, a row not on the loaded page yet
  state = NotiReducer(state, { type: 'APPLY_RECOMMENDATION_RESPONSE', userId: 7, response: THANKED, confirmedAt: responses.tickRecommendationResponseClock() });

  // Collect's background refresh carries the pre-write snapshot
  state = NotiReducer(state, {
    type: 'LOAD_REWARDS', userId: 7, requestOrder: 2, responseReadClock: readBefore,
    rewards: [preWriteRow('recommendation:9', 9), preWriteRow('vault:1')], loadMoreRewards: true
  });
  const row = state.notiObj[7].rewards.find((r: any) => r.id === 'vault:1');
  assert.equal(row.authorThanked, true, 'the confirmed Thanks survives the late read');
  assert.equal(row.authorReply, 'Thank you!');
  assert.equal(row.id, 'vault:1', 'the cursor stays intact');

  // a later page read before the write gets the response too
  state = NotiReducer(state, {
    type: 'LOAD_MORE_REWARDS', userId: 7, afterId: 'vault:1', snapshotOrder: 2,
    data: { rewards: [preWriteRow('vault:2', 41)], loadMore: false, responseReadClock: morePageBefore }
  });
  assert.equal(state.notiObj[7].rewards.at(-1).authorReply, 'Thank you!');

  // a read that started after the write is canonical (e.g. a later clear)
  const readAfter = responses.tickRecommendationResponseClock();
  state = NotiReducer(state, {
    type: 'LOAD_REWARDS', userId: 7, requestOrder: 3, responseReadClock: readAfter,
    rewards: [preWriteRow('vault:1')], loadMoreRewards: false
  });
  assert.equal(state.notiObj[7].rewards[0].authorReply, null, 'the server wins after the write');
  assert.deepEqual(state.notiObj[7].confirmedRecommendationResponses, {}, 'superseded writes are pruned');
  assert.match(read('src/contexts/requestHelpers/notification.ts'), /return \{ \.\.\.data, responseReadClock \};/);
});

// P2 · cached content / comment / Home copies --------------------------------------

test('a confirmed reply or clear updates every cached post, comment, reply and Home gemPick copy', () => {
  const note = { userId: 2, username: 'Jo', recommendationId: 41, reason: 'Clear steps', authorThanked: false, authorReply: null };
  const other = { userId: 3, recommendationId: 50, reason: 'Fun', authorReply: null };
  const untouched = { contentId: 8, contentType: 'video', recommendations: [other] };
  const content: any = {
    subject5: { contentId: 5, contentType: 'subject', recommendations: [note, other] },
    subject6: {
      contentId: 6, contentType: 'subject', recommendations: [],
      comments: [{ id: 70, recommendations: [], replies: [{ id: 71, recommendations: [note] }] }],
      targetObj: { subject: { id: 5, recommendations: [note] } }
    },
    video8: untouched
  };
  const next: any = ContentReducer(content, { type: 'APPLY_RECOMMENDATION_RESPONSE', response: THANKED });
  assert.equal(next.subject5.recommendations[0].authorReply, 'Thank you!');
  assert.equal(next.subject5.recommendations[1], other, 'other notes keep their identity');
  assert.equal(next.subject6.comments[0].replies[0].recommendations[0].authorReply, 'Thank you!');
  assert.equal(next.subject6.targetObj.subject.recommendations[0].authorThanked, true);
  assert.equal(next.video8, untouched, 'unrelated content keeps its identity');

  const cleared: any = ContentReducer(next, { type: 'APPLY_RECOMMENDATION_RESPONSE', response: { ...THANKED, authorReply: null, authorRepliedAt: null } });
  assert.equal(cleared.subject5.recommendations[0].authorReply, null, 'a clear never stays public in a cached post');

  const home: any = { feeds: [{ contentType: 'subject', contentId: 5, gemPick: { userId: 2, recommendationId: 41, reason: 'Clear steps', authorReply: null } }, { contentType: 'video', contentId: 8 }] };
  const nextHome: any = HomeReducer(home, { type: 'APPLY_RECOMMENDATION_RESPONSE', response: THANKED });
  assert.equal(nextHome.feeds[0].gemPick.authorReply, 'Thank you!');
  assert.equal(nextHome.feeds[1], home.feeds[1]);
  assert.equal(HomeReducer(home, { type: 'APPLY_RECOMMENDATION_RESPONSE', response: { ...THANKED, recommendationId: 999 } }), home);
});

// P2 · transferred builds ----------------------------------------------------------

test('a build ownership change clears cached responses on that build and withholds the former owner’s controls', () => {
  const buildNote = { userId: 2, recommendationId: 41, reason: 'Great app', authorThanked: true, authorReply: 'Thanks!' };
  const subjectNote = { userId: 2, recommendationId: 50, reason: 'Nice', authorReply: 'Ty' };
  const content: any = {
    build12: { contentId: 12, contentType: 'build', recommendations: [buildNote] },
    subject5: { contentId: 5, contentType: 'subject', recommendations: [subjectNote] }
  };
  const next: any = ContentReducer(content, { type: 'INVALIDATE_BUILD_RECOMMENDATION_RESPONSES', buildId: 12 });
  assert.equal(next.build12.recommendations[0].authorReply, null);
  assert.equal(next.build12.recommendations[0].authorThanked, false);
  assert.equal(next.subject5, content.subject5, 'other targets are untouched');

  const home: any = { feeds: [{ contentType: 'build', contentId: 12, gemPick: { ...buildNote } }, { contentType: 'build', contentId: 13, gemPick: { ...buildNote } }] };
  const nextHome: any = HomeReducer(home, { type: 'INVALIDATE_BUILD_RECOMMENDATION_RESPONSES', buildId: 12 });
  assert.equal(nextHome.feeds[0].gemPick.authorReply, null);
  assert.equal(nextHome.feeds[1], home.feeds[1]);

  const noti: any = NotiReducer({ notiObj: { 7: { rewards: [
    { id: 'vault:1', source: 'recommendation', contentType: 'build', contentId: 12, ...buildNote },
    { id: 'vault:2', source: 'recommendation', contentType: 'subject', contentId: 5, ...subjectNote }
  ] } } } as any, { type: 'INVALIDATE_BUILD_RECOMMENDATION_RESPONSES', buildId: 12 });
  assert.equal(noti.notiObj[7].rewards[0].authorReply, null);
  assert.equal(noti.notiObj[7].rewards[1].authorReply, 'Ty');
  assert.equal(noti.notiObj[7].responseOwnershipChangedBuildIds[12], true);

  const marked: any = NotiReducer(noti, { type: 'MARK_RECOMMENDATION_RESPONSE_INELIGIBLE', userId: 7, recommendationId: 41 });
  assert.equal(marked.notiObj[7].ineligibleRecommendationIds[41], true);

  const base = { recommendationId: 41, noteText: 'Great app', recommenderId: 2, viewerId: 7 };
  assert.equal(responses.canAuthorRespond(base), true);
  assert.equal(responses.canAuthorRespond({ ...base, ownershipChanged: true }), false, 'changed hands this session');
  assert.equal(responses.canAuthorRespond({ ...base, knownOwnerId: 9 }), false, 'a known new owner');
  assert.equal(responses.canAuthorRespond({ ...base, knownOwnerId: 7, ownershipChanged: true }), true, 'owned again');
  assert.equal(responses.canAuthorRespond({ ...base, ineligible: true }), false, 'the API said 403');
  assert.match(read('src/containers/App/Header/hooks/useAPISocket/useBuildSocket.ts'), /onInvalidateNotiBuildResponses\(buildId\);\s*onInvalidateContentBuildResponses\(buildId\);\s*onInvalidateHomeBuildResponses\(buildId\);/);
});

test('the author control binds each write to the author on screen, merges only for that author, and learns a 403', async () => {
  const view = driver();
  const calls: any[] = [];
  let viewerId = 7;
  let notiState: any = {};
  let buildsById: any = {};
  let thankImpl: (args: any) => Promise<any> = async (args) => {
    calls.push(['thank', args]);
    return { response: { recommendationId: 41, authorThanked: true, authorThankedAt: 1 } };
  };
  const Wrapper = compile('src/components/RecommendationResponse/index.tsx', {
    react: { ...view.hooks, useCallback: (fn: any) => fn },
    '~/contexts': {
      useKeyContext: (fn: any) => fn({ myState: { userId: viewerId } }),
      useAppContext: (fn: any) => fn({ requestHelpers: {
        thankRecommendation: (args: any) => thankImpl(args),
        replyToRecommendation: async (args: any) => {
          calls.push(['reply', args]);
          return { response: { recommendationId: 41, authorReply: args.replyText } };
        }
      } }),
      useNotiContext: (fn: any) => fn({ state: { notiObj: notiState }, actions: {
        onApplyRecommendationResponse: (a: any) => calls.push(['noti', a]),
        onMarkRecommendationResponseIneligible: (a: any) => calls.push(['ineligible', a])
      } }),
      useContentContext: (fn: any) => fn({ actions: { onApplyRecommendationResponse: (r: any) => calls.push(['content', r.recommendationId]) } }),
      useHomeContext: (fn: any) => fn({ actions: { onApplyRecommendationResponse: (r: any) => calls.push(['home', r.recommendationId]) } }),
      useBuildContext: (fn: any) => fn({ state: { buildsById } })
    },
    '~/helpers/authTokenIdentity': authTokenIdentity,
    '~/helpers/recommendationAuthorResponses': responses,
    './AuthorResponseControls': function Controls() { return null; }
  }).default;
  const props: any = {
    row: { recommendationId: 41, reason: 'Great app' },
    noteText: 'Great app',
    recommenderId: 2,
    target: { contentType: 'build', contentId: 12 },
    onResponse: (r: any) => calls.push(['receipt', r.recommendationId])
  };
  const element = () => view.render(() => Wrapper(props));

  const controls = element();
  const result = await controls.props.onThank({ recommendationId: 41 });
  assert.deepEqual(calls[0], ['thank', { recommendationId: 41, expectedUserId: 7 }], 'bound to the author on screen');
  controls.props.onResponse(result.response);
  assert.deepEqual(calls.slice(1).map((c) => c[0]), ['noti', 'content', 'home', 'receipt'], 'every cached copy follows');

  // the author changed while the write was in flight (the control
  // re-rendered for account 9): rejected, not merged
  calls.length = 0;
  // (a credential swapped in flight is rejected by the request helper; see
  // the first test)
  thankImpl = async () => {
    viewerId = 9;
    element();
    return { response: { recommendationId: 41, authorThanked: true } };
  };
  await assert.rejects(element().props.onThank({ recommendationId: 41 }), isAccountChanged);
  assert.deepEqual(calls, []);
  viewerId = 7;
  element();

  // the API refuses (build transferred): controls are withheld from now on
  thankImpl = async () => Promise.reject({ status: 403, message: 'Only the author can respond to a peer recommendation.' });
  await assert.rejects(element().props.onThank({ recommendationId: 41 }));
  assert.deepEqual(calls, [['ineligible', { userId: 7, recommendationId: 41 }]]);
  notiState = { 7: { ineligibleRecommendationIds: { 41: true } } };
  assert.equal(element(), null);

  notiState = {};
  buildsById = { 12: { owner: { id: 9 }, userId: 9 } };
  assert.equal(element(), null, 'a known new owner: no controls for the former owner');
  buildsById = {};
  notiState = { 7: { responseOwnershipChangedBuildIds: { 12: true } } };
  assert.equal(element(), null, 'ownership changed this session');
  view.dispose();
});

// P2 · News target links -----------------------------------------------------------

test('profile and mission News targets resolve their route key before linking', () => {
  assert.deepEqual(responses.resolveRecommendationResponseTarget({ targetObj: { id: 3, contentType: 'user' } }), { status: 'pending', needs: 'username' });
  assert.deepEqual(responses.resolveRecommendationResponseTarget({ targetObj: { id: 3, contentType: 'user' }, username: 'Mina' }), { status: 'ready', content: { id: 3, username: 'Mina' } });
  assert.deepEqual(responses.resolveRecommendationResponseTarget({ targetObj: { id: 4, contentType: 'mission' }, missionTypeIdHash: { grammar: 2 } }), { status: 'pending', needs: 'missionType' });
  assert.deepEqual(responses.resolveRecommendationResponseTarget({ targetObj: { id: 4, contentType: 'mission' }, missionTypeIdHash: { grammar: 2, email: 4 } }), { status: 'ready', content: { id: 4, missionType: 'email' } });
  assert.deepEqual(responses.resolveRecommendationResponseTarget({ targetObj: { id: 12, contentType: 'subject' } }), { status: 'ready', content: { id: 12 } });

  const ContentLink = compileLoose('src/components/ContentLink.tsx', {
    react: React,
    'react-router-dom': { Link: ({ to, children }: any) => React.createElement('a', { href: to }, children) },
    '~/theme/hooks/useRoleColor': { useRoleColor: () => ({ color: '#2563eb' }) },
    '~/constants/css': { Color: new Proxy({}, { get: () => () => '#333' }) },
    '~/helpers/stringHelpers': { removeLineBreaks: (s: string) => s, truncateTopic: (s: string) => s },
    '~/helpers/buildRelationshipHelpers': { getBuildDisplayTitle: () => '' }
  }).default;
  const render = (targetObj: any, { userObj = {}, missionTypeIdHash = null }: any = {}) => {
    const Link = compileLoose('src/components/Notification/MainFeeds/NotiItem/RecommendationResponseTargetLink.tsx', {
      react: React,
      '~/components/ContentLink': ContentLink,
      '~/contexts': {
        useAppContext: (fn: any) => fn({ user: { state: { userObj } }, requestHelpers: { loadProfile: async () => ({}), loadMissionTypeIdHash: async () => ({}) } }),
        useMissionContext: (fn: any) => fn({ state: { missionTypeIdHash }, actions: { onLoadMissionTypeIdHash: () => {} } })
      },
      '~/helpers/recommendationAuthorResponses': responses
    }).default;
    return renderToStaticMarkup(React.createElement(Link, { targetObj, label: targetObj.contentType === 'user' ? 'profile ' : 'mission ' }));
  };
  const pendingProfile = render({ id: 3, contentType: 'user' });
  assert.doesNotMatch(pendingProfile, /Deleted/, 'a live profile never reads as deleted');
  assert.match(pendingProfile, /data-recommendation-target-pending/);
  assert.match(render({ id: 3, contentType: 'user' }, { userObj: { 3: { username: 'Mina' } } }), /href="\/users\/Mina"[^>]*>profile</);
  const pendingMission = render({ id: 4, contentType: 'mission' });
  assert.doesNotMatch(pendingMission, /href="\/missions"/, 'never the missions index');
  assert.match(render({ id: 4, contentType: 'mission' }, { missionTypeIdHash: { email: 4 } }), /href="\/missions\/email"/);
});

// P2 · Home attribution --------------------------------------------------------------

test('Home keeps a non-friend top gemPick’s note and reply; Second Look and Starter Picks name the author', () => {
  const view = driver();
  const Status = statusHarness.loadStatus(view, undefined, undefined, { userId: 1 });
  const markup = renderToStaticMarkup(view.render(() => Status({
    contentType: 'subject', contentId: 5, uploaderId: 3, uploaderName: 'Mina', recommendations: [],
    topPick: { userId: 9, username: 'Jo', reason: 'Best tide explainer', authorThanked: true, authorReply: 'Thank you, Jo!' }
  })));
  assert.match(markup, /Top pick from <b>Jo<\/b>/);
  assert.match(markup, /Best tide explainer/);
  assert.match(markup, /<b>Mina:<\/b> Thank you, Jo!/);
  assert.doesNotMatch(markup, /Friend pick|Friend boost/);
  view.dispose();

  const feedCard = read('src/containers/Home/Stories/FeedCard/index.tsx');
  assert.match(feedCard, /!friendPick && feed\?\.gemPick && feed\.gemPick\.isFriend === false/);
  assert.match(feedCard, /topPick=\{topPick\}/);
  for (const file of [
    'src/containers/Home/Earn/ActivitySuggester/SecondLookGems.tsx',
    'src/containers/MissionPage/Main/MissionModule/TwinkleStore/StarterPickStep.tsx'
  ]) {
    assert.match(read(file), /uploaderName=\{post\.uploader\?\.username\}/, file);
  }
});

// P2 · Wand links ----------------------------------------------------------------------

test('one Wand parser: standalone paths and Twinkle HTTPS URLs only, with a positive integer id', () => {
  for (const src of ['/wand/42', 'https://www.twin-kle.com/wand/42', 'https://twin-kle.com/wand/42/', 'https://twinkle.network/wand/42?x=1', 'twin-kle.com/wand/42', 'www.twinkle.network/wand/42']) {
    assert.deepEqual(wandLinks.parseOpenWandLink(src), { cardId: 42, path: '/wand/42' }, src);
    const info = embeds.getInternalEmbedPreviewInfo(src);
    assert.equal(info?.kind, 'wand', src);
    assert.equal(info?.contentId, 42, src);
  }
  for (const src of ['/wand/nope', '/wand/0', '/wand/-3', '/wand/4.5', '/wand/42/edit', '//evil.example/wand/42', 'https://evil.example/wand/42', 'http://twin-kle.com/wand/42', 'https://twin-kle.com.evil.example/wand/42', 'https://user@twin-kle.com/wand/42', 'javascript:/wand/42']) {
    assert.equal(wandLinks.parseOpenWandLink(src), null, src);
    assert.notEqual(embeds.getInternalEmbedPreviewInfo(src)?.kind, 'wand', src);
  }
  assert.equal(embeds.getInternalEmbedPreviewInfo('/wand/nope'), null, '/wand/nope is no card at all');
  assert.equal(embeds.getInternalEmbedPreviewInfo('//evil.example/wand/42'), null, 'protocol-relative hosts are checked');
  assert.equal(embeds.isOpenWandEmbedSrc('twin-kle.com/wand/42'), true);

  assert.equal(wandLinks.embedStandaloneWandLinks('/wand/42'), '![Wand card](/wand/42)');
  assert.equal(wandLinks.embedStandaloneWandLinks('Try this:\nhttps://www.twin-kle.com/wand/7  '), 'Try this:\n![Wand card](/wand/7)');
  for (const text of ['see /wand/42 here', '```\n/wand/42\n```', '/wand/nope', '![Wand card](/wand/42)']) {
    assert.equal(wandLinks.embedStandaloneWandLinks(text), text, text);
  }
  assert.equal(wandLinks.embedStandalonePreviewLinks('/wand/9'), '![Wand card](/wand/9)');
  for (const file of ['src/containers/Home/Stories/FeedCard/helpers/sizing.ts', 'src/components/Comments/CompactCommentEmbedPreview.tsx']) {
    const source = read(file);
    assert.equal((source.match(/embedStandalonePreviewLinks\(/g) || []).length, 2, `${file}: both extractors`);
    assert.doesNotMatch(source, /embedStandaloneBookLinks\(/, file);
  }
});

test('the dedicated ✨ Wand tile handles compact target-comment previews ahead of the shared full-card renderer', () => {
  const source = read('src/components/Comments/CompactCommentEmbedPreview.tsx');
  const wandTile = source.indexOf("if (item.embed.internalInfo?.kind === 'wand') {");
  const shared = source.indexOf('const sharedInternalPreview = renderInternalEmbedPreview?.({');
  assert.ok(wandTile > 0 && shared > 0 && wandTile < shared);
  assert.equal(source.split("if (item.embed.internalInfo?.kind === 'wand') {").length - 1, 1);
});

// P2 · odds, inventory and reply limits ----------------------------------------------

const API_ODDS = {
  version: 2,
  wager: 500,
  outcomesBps: { better_luck: 3400, coins_500: 2200, coins_1000: 1800, ink_dust: 1600, material: 800, ai_card: 200 },
  inkDust: { min: 12, max: 20 },
  materials: roulette.CANONICAL_VOCAB_ROULETTE_ODDS.materials.map((m) => ({ ...m })),
  blackCardQualityBps: { common: 6800, superior: 2500, rare: 600, elite: 100 }
};

test('partial odds never show an invented drop table, and a missing balanceAfter shows no Satchel count', () => {
  const canonical = roulette.CANONICAL_VOCAB_ROULETTE_ODDS;
  assert.deepEqual(roulette.normalizeVocabRouletteOdds(API_ODDS), canonical);
  const cases: Record<string, any> = {
    'one material row': { ...API_ODDS, materials: [{ itemSlug: 'solar_relic', quantity: 1, bps: 800 }] },
    'materials short of 800 bps': { ...API_ODDS, materials: API_ODDS.materials.map((m, i) => (i === 0 ? { ...m, bps: 200 } : m)) },
    'a malformed row': { ...API_ODDS, materials: API_ODDS.materials.map((m, i) => (i === 3 ? { ...m, quantity: 0 } : m)) },
    'a duplicate item': { ...API_ODDS, materials: API_ODDS.materials.map((m, i) => (i === 1 ? { ...m, itemSlug: 'parchment_essence' } : m)) },
    'no materials': { ...API_ODDS, materials: [] },
    'qualities not summing to 10,000': { ...API_ODDS, blackCardQualityBps: { common: 6800, superior: 2500, rare: 600 } },
    'fractional bps': { ...API_ODDS, outcomesBps: { ...API_ODDS.outcomesBps, better_luck: 3399.5, coins_500: 2200.5 } }
  };
  for (const [name, body] of Object.entries(cases)) {
    assert.equal(roulette.normalizeVocabRouletteOdds(body), canonical, name);
  }

  const grant = roulette.normalizeMaterialGrant({ itemSlug: 'solar_relic', itemName: 'Solar Relic', rarity: 'legendary', iconKey: 'solar_relic', quantity: 1 });
  assert.equal(grant?.balanceAfter, null);
  assert.equal(roulette.normalizeMaterialGrant({ itemSlug: 'ink_dust', quantity: 15, balanceAfter: 'x' })?.balanceAfter, null);
  assert.equal(roulette.normalizeMaterialGrant({ itemSlug: 'ink_dust', quantity: 15, balanceAfter: 0 })?.balanceAfter, 0);
  const { BonusOutcome } = compile('src/containers/Chat/Body/Collect/Vocabulary/WordModal/DictionaryTab/EmptyDictionary/BonusChanceParts.tsx', {
    react: React,
    '@emotion/css': emotion,
    '~/components/WordMonster/MonsterSprite': () => null,
    '~/helpers/stringHelpers': { addCommasToNumber: commas },
    '~/constants/css': { mobileMaxWidth: '767px' },
    '~/components/Satchel/itemArt': itemArt,
    '~/helpers/vocabRouletteOdds': roulette
  });
  const html = renderToStaticMarkup(React.createElement(BonusOutcome, {
    outcome: { outcomeKey: 'material', message: 'Jackpot! You won 1 Solar Relic!', data: { materialGrant: grant } }
  }));
  assert.match(html, /×1 Solar Relic/);
  assert.doesNotMatch(html, /Now in Satchel/);
});

test('the reply field takes 300 emoji (code points), not 150 UTF-16 pairs, and clamps at input time', () => {
  const emoji = '😀'.repeat(400);
  assert.equal(Array.from(responses.clampReplyDraft(emoji)).length, 300);
  assert.equal(responses.clampReplyDraft('😀'.repeat(200)), '😀'.repeat(200), '200 emoji (400 UTF-16 units) fit');
  assert.equal(responses.clampReplyDraft('hi'), 'hi');

  const view = driver();
  const Controls = compile('src/components/RecommendationResponse/AuthorResponseControls.tsx', {
    '~/components/Button': 'button',
    '~/components/EditedBadge': statusHarness.EditedBadge,
    './useRecommendationPolish': statusHarness.loadPolish(view),
    react: view.hooks,
    '@emotion/css': emotion,
    '~/helpers/authTokenIdentity': authTokenIdentity,
    '~/helpers/recommendationAuthorResponses': responses
  }).default;
  const props: any = {
    recommendationId: 41,
    response: { recommendationId: 41, authorThanked: false, authorThankedAt: null, authorReply: null, authorRepliedAt: null },
    onThank: async () => ({ response: null }),
    onReply: async () => ({ response: null }),
    onResponse: () => {}
  };
  const tree = () => view.render(() => Controls(props));
  const findNode = (node: any, match: (n: any) => boolean): any => {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) {
      for (const child of node) {
        const found = findNode(child, match);
        if (found) return found;
      }
      return null;
    }
    if (match(node)) return node;
    return findNode(node.props?.children, match);
  };
  findNode(tree(), (n) => n.type === 'button' && /Reply/.test(String(n.props?.children))).props.onClick();
  const input = () => findNode(tree(), (n) => n.type === 'textarea');
  assert.equal(input().props.maxLength, undefined);
  input().props.onChange({ target: { value: '😀'.repeat(250) }, nativeEvent: {} });
  assert.equal(input().props.value, '😀'.repeat(250), '250 emoji: past 150, under 300');
  input().props.onChange({ target: { value: emoji }, nativeEvent: {} });
  assert.equal(Array.from(input().props.value).length, 300);
  input().props.onChange({ target: { value: emoji + 'あ' }, nativeEvent: { isComposing: true } });
  assert.equal(Array.from(input().props.value).length, 401, 'an IME composition is not cut mid-word');
  input().props.onCompositionEnd({ currentTarget: { value: emoji + 'あ' } });
  assert.equal(Array.from(input().props.value).length, 300, 'and is clamped once it commits');
  view.dispose();
});
