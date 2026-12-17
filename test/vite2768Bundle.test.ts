// 2.7.68 bundle: the honest fixed-odds Bonus Chance roulette (6 outcomes,
// 12 Forge Materials, 11-wedge wheel), author Thanks ♥ / one-line replies on
// recommendation notes, and the Home Open Wand Card layout + ✨ Wand tile.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as roulette from '../src/helpers/vocabRouletteOdds';
import * as responses from '../src/helpers/recommendationAuthorResponses';
import * as richTextMarkerHelpers from '../src/helpers/richTextMarkerHelpers';
import * as embeds from '../src/helpers/aiCardEmbedHelpers';
import * as itemArt from '../src/components/Satchel/itemArt';
import * as notificationLabels from '../src/components/Notification/notificationLabels';
import * as appSummary from '../src/helpers/buildAppNotificationSummary';
import {
  normalizeRouletteSegments,
  pickRouletteTargetAngle
} from '../src/helpers/rouletteGeometry';
import NotiReducer from '../src/contexts/Notification/reducer';
import * as authTokenIdentity from '../src/helpers/authTokenIdentity';

const require = createRequire(import.meta.url);
const { compile, driver, find, nodes } = require('./helpers/chatDialogHarness.cjs');
const statusHarness = require('./helpers/recommendationStatus.cjs');
const root = process.cwd();
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');
const css = (parts: TemplateStringsArray, ...values: unknown[]) =>
  parts.reduce((s, part, i) => s + part + (values[i] ?? ''), '');
const cx = (...names: unknown[]) => names.filter(Boolean).join(' ');
const emotion = { css, cx, keyframes: () => 'kf' };
const leaf = () => null;
const commas = (n: number) => Number(n).toLocaleString('en-US');

// Any import not overridden resolves to a callable, property-tolerant stub.
const generic: any = new Proxy(function () {}, {
  get: (_t, key) => (key === '__esModule' ? true : generic),
  apply: () => generic
});
function compileLoose(file: string, overrides: Record<string, any>) {
  const source = read(file);
  const deps: Record<string, any> = {};
  for (const [, name] of source.matchAll(/from '([^']+)'/g)) deps[name] = generic;
  return compile(file, { ...deps, ...overrides });
}
function textOf(node: any): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  return textOf(node.props?.children);
}

// A session token whose payload names account `sub` (signature unused).
const tokenFor = (sub: number) =>
  `h.${Buffer.from(JSON.stringify({ sub })).toString('base64url')}.sig`;

// The odds body exactly as API-RESULT.md documents it.
const API_ODDS = {
  version: 2,
  wager: 500,
  outcomesBps: { better_luck: 3400, coins_500: 2200, coins_1000: 1800, ink_dust: 1600, material: 800, ai_card: 200 },
  inkDust: { min: 12, max: 20 },
  materials: [
    { itemSlug: 'parchment_essence', quantity: 2, bps: 250 },
    { itemSlug: 'silent_letter_fossil', quantity: 2, bps: 140 },
    { itemSlug: 'root_word_amber', quantity: 2, bps: 130 },
    { itemSlug: 'bound_ink_ingot', quantity: 1, bps: 80 },
    { itemSlug: 'mythic_vowel_shard', quantity: 1, bps: 55 },
    { itemSlug: 'syntax_crystal', quantity: 1, bps: 50 },
    { itemSlug: 'rare_spark', quantity: 1, bps: 30 },
    { itemSlug: 'boss_lexicon_core', quantity: 1, bps: 30 },
    { itemSlug: 'arcane_lexicon_seal', quantity: 1, bps: 15 },
    { itemSlug: 'elite_prism', quantity: 1, bps: 12 },
    { itemSlug: 'prismatic_lexicon_heart', quantity: 1, bps: 5 },
    { itemSlug: 'solar_relic', quantity: 1, bps: 3 }
  ],
  blackCardQualityBps: { common: 6800, superior: 2500, rare: 600, elite: 100 }
};

// Pillar 1 · honest roulette ------------------------------------------------

test('odds render as bps / 100 (materials are never multiplied by 8% again)', () => {
  const odds = roulette.normalizeVocabRouletteOdds(API_ODDS);
  assert.deepEqual(odds, roulette.CANONICAL_VOCAB_ROULETTE_ODDS);
  assert.deepEqual(
    roulette.getOutcomeOddsPills(odds).map((p) => `${p.label} ${p.percent}`),
    ['Too Bad 34%', '500 Coins 22%', '1,000 Coins 18%', 'Ink Dust (12–20) 16%', 'Forge Materials 8%', 'Black AI Card 2%']
  );
  const rows = roulette.getMaterialDropRows(odds);
  assert.equal(rows.length, 12);
  assert.deepEqual(rows[0], { itemSlug: 'parchment_essence', name: 'Parchment Essence', rarity: 'common', quantity: 2, percent: '2.50%' });
  const bySlug = Object.fromEntries(rows.map((r) => [r.itemSlug, r]));
  assert.equal(bySlug.prismatic_lexicon_heart.percent, '0.05%');
  assert.equal(bySlug.solar_relic.percent, '0.03%');
  assert.equal(bySlug.solar_relic.rarity, 'legendary');
  assert.equal(bySlug.boss_lexicon_core.rarity, 'epic');
  // the twelve entries fill exactly the 800 bps material wedge
  assert.equal(odds.materials.reduce((sum, m) => sum + m.bps, 0), odds.outcomesBps.material);
  assert.equal(roulette.getBlackCardQualityLine(odds), 'Common 68% · Superior 25% · Rare 6% · Elite 1%');
});

test('a malformed or pre-v2 odds body falls back to the canonical table', () => {
  assert.equal(roulette.normalizeVocabRouletteOdds(null), roulette.CANONICAL_VOCAB_ROULETTE_ODDS);
  assert.equal(roulette.normalizeVocabRouletteOdds({ ...API_ODDS, version: 1 }), roulette.CANONICAL_VOCAB_ROULETTE_ODDS);
  assert.equal(
    roulette.normalizeVocabRouletteOdds({ ...API_ODDS, outcomesBps: { ...API_ODDS.outcomesBps, ai_card: 900 } }),
    roulette.CANONICAL_VOCAB_ROULETTE_ODDS,
    'outcomes must sum to 10,000 bps'
  );
});

test('the 11-wedge wheel alternates, apportions each outcome’s honest area, and lands on the server’s key', () => {
  const segments = roulette.buildBonusWheelSegments(roulette.CANONICAL_VOCAB_ROULETTE_ODDS);
  assert.equal(segments.length, 11);
  const counts: Record<string, number> = {};
  for (const s of segments) counts[s.key] = (counts[s.key] || 0) + 1;
  assert.deepEqual(counts, { better_luck: 3, coins_500: 2, coins_1000: 2, ink_dust: 2, material: 1, ai_card: 1 });
  segments.forEach((s, i) => {
    assert.notEqual(s.key, segments[(i + 1) % segments.length].key, `wedges ${i} and ${i + 1} share a key`);
  });
  assert.equal(segments.find((s) => s.key === 'ai_card')?.label, '✦');
  assert.ok(segments.find((s) => s.key === 'ai_card')?.rim, 'the jackpot notch has its gold rim');
  for (const s of segments) assert.ok(s.label.length <= 7, `${s.label} fits its wedge`);

  const wheel = normalizeRouletteSegments(segments as any);
  const areaByKey: Record<string, number> = {};
  for (const w of wheel) areaByKey[w.key] = (areaByKey[w.key] || 0) + w.size;
  for (const key of roulette.VOCAB_ROULETTE_OUTCOMES) {
    const expected = (roulette.CANONICAL_VOCAB_ROULETTE_ODDS.outcomesBps[key] / 10000) * 360;
    assert.ok(Math.abs(areaByKey[key] - expected) < 1e-9, `${key} covers ${expected}°`);
  }

  // Every outcome, every random draw: the pointer (12 o'clock) ends inside
  // the middle half of a wedge carrying that outcome.
  const draws = [0, 0.13, 0.5, 0.77, 0.999];
  for (const key of roulette.VOCAB_ROULETTE_OUTCOMES) {
    for (const a of draws) {
      for (const b of draws) {
        const seq = [a, b];
        const angle = pickRouletteTargetAngle(wheel, key, () => seq.shift() ?? 0.5);
        assert.ok(angle !== null);
        const under = ((-(angle as number) % 360) + 360) % 360;
        const wedge = wheel.find((w) => under >= w.startAngle && under < w.startAngle + w.size);
        assert.equal(wedge?.key, key);
        const within = (under - wedge!.startAngle) / wedge!.size;
        assert.ok(within >= 0.25 - 1e-9 && within <= 0.75 + 1e-9, `${key} lands clear of a border`);
      }
    }
  }
  assert.equal(pickRouletteTargetAngle(wheel, 'mystery'), null);
});

test('getVocabRouletteResult forwards materialGrant and the absolute coins; getVocabRouletteOdds reads /bonus/odds', async () => {
  const gets: any[] = [];
  const bodies: Record<string, any> = {
    '/chat/vocabulary/bonus/odds': API_ODDS,
    '/chat/vocabulary/bonus?word=serendipity': {
      outcome: 'material',
      message: 'Jackpot! You won 1 Solar Relic!',
      coins: 1500,
      materialGrant: { itemSlug: 'solar_relic', itemName: 'Solar Relic', rarity: 'legendary', iconKey: 'solar_relic', quantity: 1, balanceAfter: 3 },
      alreadyExists: false,
      wordId: 88,
      wordLevel: 4,
      battleLocked: true,
      partOfSpeechOrder: [],
      partOfSpeeches: {}
    },
    '/chat/vocabulary/bonus?word=quiet': { outcome: 'coins_1000', message: 'You won 1,000 Coins!', coins: 2000, materialGrant: null, battleLocked: false }
  };
  const axios = {
    get: async (url: string, config: any) => {
      const key = url.replace('https://api.test', '');
      gets.push({ url: key, headers: config?.headers });
      return { data: bodies[key] };
    }
  };
  const helpers = compileLoose('src/contexts/requestHelpers/chat.ts', {
    axios: { __esModule: true, default: axios },
    '~/constants/URL': { __esModule: true, default: 'https://api.test' },
    '~/helpers/vocabRouletteOdds': roulette,
    '~/helpers/authTokenIdentity': authTokenIdentity
  }).default({
    auth: () => ({ headers: { authorization: tokenFor(7), 'x-twinkle-client-version': '2.7.68' } }),
    handleError: (e: unknown) => Promise.reject(e)
  });

  const odds = await helpers.getVocabRouletteOdds();
  assert.deepEqual(odds, roulette.CANONICAL_VOCAB_ROULETTE_ODDS);

  const won = await helpers.getVocabRouletteResult({ word: 'serendipity', expectedUserId: 7 });
  assert.equal(won.outcome, 'material');
  assert.equal(won.coins, 1500, 'the server wallet, never a computed one');
  assert.deepEqual(won.materialGrant, { itemSlug: 'solar_relic', itemName: 'Solar Relic', rarity: 'legendary', iconKey: 'solar_relic', quantity: 1, balanceAfter: 3 });
  assert.equal(won.battleLocked, true);
  assert.equal(won.wordId, 88);

  const coins = await helpers.getVocabRouletteResult({ word: 'quiet', expectedUserId: 7 });
  assert.equal(coins.materialGrant, null);
  assert.equal(coins.alreadyExists, false);

  assert.deepEqual(gets.map((g) => g.url), ['/chat/vocabulary/bonus/odds', '/chat/vocabulary/bonus?word=serendipity', '/chat/vocabulary/bonus?word=quiet']);
  assert.ok(gets.every((g) => g.headers['x-twinkle-client-version'] === '2.7.68'), 'every read carries the client version');
});

function loadBonusParts() {
  return compile('src/containers/Chat/Body/Collect/Vocabulary/WordModal/DictionaryTab/EmptyDictionary/BonusChanceParts.tsx', {
    react: React,
    '@emotion/css': emotion,
    '~/components/WordMonster/MonsterSprite': leaf,
    '~/helpers/stringHelpers': { addCommasToNumber: commas },
    '~/constants/css': { mobileMaxWidth: '767px' },
    '~/components/Satchel/itemArt': itemArt,
    '~/helpers/vocabRouletteOdds': roulette
  });
}

test('BonusOutcome celebrates ink_dust and material wins (never the loss badge)', () => {
  const { BonusOutcome } = loadBonusParts();
  const render = (outcome: any) => renderToStaticMarkup(React.createElement(BonusOutcome, { outcome }));

  const dust = render({
    outcomeKey: 'ink_dust',
    message: 'You won 15 Ink Dust!',
    data: { coins: 1000, materialGrant: { itemSlug: 'ink_dust', itemName: 'Ink Dust', rarity: 'common', iconKey: 'ink_dust', quantity: 15, balanceAfter: 230 } }
  });
  assert.match(dust, /data-bonus-outcome="ink_dust"/);
  assert.match(dust, /You won 15 Ink Dust!/);
  assert.match(dust, /\+15 Ink Dust/);
  assert.match(dust, /Now in Satchel: <b>230<\/b>/);
  assert.doesNotMatch(dust, /Too bad|−500/);

  const relic = render({
    outcomeKey: 'material',
    message: 'Jackpot! You won 1 Solar Relic!',
    data: { coins: 1000, materialGrant: { itemSlug: 'solar_relic', itemName: 'Solar Relic', rarity: 'legendary', iconKey: 'solar_relic', quantity: 1, balanceAfter: 3 } }
  });
  assert.match(relic, /data-rarity="legendary"/);
  assert.match(relic, /Legendary drop/);
  assert.match(relic, /Jackpot! You won 1 Solar Relic!/);
  assert.match(relic, /×1 Solar Relic/);
  assert.match(relic, /Now in Satchel: <b>3<\/b>/);
  assert.match(relic, /<i style="--ray:0deg"/, 'rare+ drops get the golden burst');
  assert.doesNotMatch(relic, /Too bad|−500/);

  const parchment = render({
    outcomeKey: 'material',
    message: 'You won 2 Parchment Essence!',
    data: { materialGrant: { itemSlug: 'parchment_essence', itemName: 'Parchment Essence', rarity: 'common', iconKey: 'parchment_essence', quantity: 2, balanceAfter: 9 } }
  });
  assert.match(parchment, /×2 Parchment Essence/);
  assert.doesNotMatch(parchment, /--ray/, 'a common drop has no burst');

  assert.match(render({ outcomeKey: 'better_luck', message: 'Better luck next time.' }), /Too bad! The wheel kept your 500\./);
  assert.match(render({ outcomeKey: 'ai_card', message: 'You won a Black AI Card!' }), /data-bonus-outcome="ai_card"/);
  const unknown = render({ outcomeKey: 'future_prize', message: 'You won something new!' });
  assert.match(unknown, /You won something new!/);
  assert.doesNotMatch(unknown, /Too bad|−500/);
});

test('the odds panel shows six pills and a one-tap Drop Table with all twelve materials', () => {
  const Panel = compile('src/containers/Chat/Body/Collect/Vocabulary/WordModal/DictionaryTab/EmptyDictionary/BonusOddsPanel.tsx', {
    react: React,
    '@emotion/css': emotion,
    '~/components/Satchel/itemArt': itemArt,
    '~/helpers/vocabRouletteOdds': roulette
  }).default;
  const closed = renderToStaticMarkup(React.createElement(Panel, {}));
  assert.equal((closed.match(/data-odds=/g) || []).length, 6);
  assert.match(closed, /Drop Table/);
  assert.match(closed, /aria-expanded="false"/);
  assert.doesNotMatch(closed, /data-drop-table/);

  const open = renderToStaticMarkup(React.createElement(Panel, { defaultOpen: true }));
  assert.equal((open.match(/data-drop="/g) || []).length, 12);
  assert.match(open, /Prismatic Lexicon Heart[\s\S]*?×1[\s\S]*?0\.05%/);
  assert.match(open, /Solar Relic[\s\S]*?×1[\s\S]*?0\.03%/);
  assert.match(open, /Parchment Essence[\s\S]*?×2[\s\S]*?2\.50%/);
  assert.match(open, /12–20, every amount equally/);
  assert.match(open, /Common 68% · Superior 25% · Rare 6% · Elite 1%/);
  assert.match(open, /Fixed honest odds on every spin — no hidden caps\./);
});

test('refused spins explain themselves and leave the wheel unspun', () => {
  assert.equal(roulette.describeBonusSpinError({ status: 426, code: 'client_refresh_required' }), 'Please refresh Twinkle before spinning Bonus Chance.');
  assert.equal(roulette.describeBonusSpinError({ status: 409, code: 'insufficient_coins', message: 'You need 500 Coins to spin the wheel.' }), 'You need 500 Coins to spin the wheel.');
  assert.equal(roulette.describeBonusSpinError({ status: 409, message: 'Word definition generation already in progress. Please retry.' }), 'Word definition generation already in progress. Please retry.');
  assert.equal(roulette.describeBonusSpinError({ status: 503, code: 'TWINKLE_AI_DISABLED', message: 'AI is paused.' }), 'AI is paused.');
  const roulettePanel = read('src/containers/Chat/Body/Collect/Vocabulary/WordModal/DictionaryTab/EmptyDictionary/BonusRoulette.tsx');
  assert.match(roulettePanel, /onError=\{\(error\) => \{\s*setSpinError\(describeBonusSpinError\(error, odds\.wager\)\)/);
  assert.match(roulettePanel, /data: \{ coins, materialGrant: materialGrant \|\| null, battle \}/);
  assert.match(roulettePanel, /legend=\{<BonusOddsPanel odds=\{odds\} \/>\}/);
  assert.doesNotMatch(roulettePanel, /vocabRouletteChances/);
});

// Pillar 2 · Thanks ♥ and replies --------------------------------------------

const CANONICAL_THANK = { recommendationId: 41, authorThanked: true, authorThankedAt: 1791500000, authorReply: null, authorRepliedAt: null };

test('thankRecommendation / replyToRecommendation hit the 2.7.68 routes with auth', async () => {
  const sent: any[] = [];
  const respond = (method: string) => async (url: string, body: any, config: any) => {
    sent.push({ method, url: url.replace('https://api.test', ''), body, auth: config?.headers?.authorization });
    return { data: { response: { ...CANONICAL_THANK, authorReply: body?.replyText ?? null } } };
  };
  const helpers = compileLoose('src/contexts/requestHelpers/content.ts', {
    './axiosInstance': { __esModule: true, default: { post: respond('post'), put: respond('put') } },
    '~/constants/URL': { __esModule: true, default: 'https://api.test' },
    '~/helpers/authTokenIdentity': authTokenIdentity
  }).default({ auth: () => ({ headers: { authorization: tokenFor(7) } }), handleError: (e: unknown) => Promise.reject(e) });

  const thanked = await helpers.thankRecommendation({ recommendationId: 41, expectedUserId: 7 });
  assert.deepEqual(thanked.response, CANONICAL_THANK);
  await helpers.replyToRecommendation({ recommendationId: 41, replyText: 'Your example helped me!', expectedUserId: 7 });
  await helpers.replyToRecommendation({ recommendationId: 41, replyText: null, expectedUserId: 7 });
  const token = tokenFor(7);
  assert.deepEqual(sent, [
    { method: 'post', url: '/content/recommendations/41/thank', body: {}, auth: token },
    { method: 'put', url: '/content/recommendations/41/reply', body: { replyText: 'Your example helped me!' }, auth: token },
    { method: 'put', url: '/content/recommendations/41/reply', body: { replyText: null }, auth: token }
  ]);
  const registry = read('src/contexts/requestHelpers/index.ts');
  for (const name of ['thankRecommendation', 'replyToRecommendation', 'getVocabRouletteOdds']) {
    assert.match(registry, new RegExp(`'${name}'`));
  }
});

test('responses merge into Rewards by recommendationId and leave vault cursors and pagination alone', () => {
  const rewards = [
    { id: 'recommendation:9', source: 'recommendation', recommendationId: 9, reason: 'Nice', authorThanked: false, authorReply: null },
    { id: 'vault:1', source: 'recommendation', recommendationId: 41, reason: 'Clear steps', isPendingVault: true, authorThanked: false, authorThankedAt: null, authorReply: null, authorRepliedAt: null }
  ];
  const state = { notiObj: { 7: { rewards, loadMoreRewards: true, rewardsRequestOrder: 3 } } };
  const next = NotiReducer(state as any, { type: 'APPLY_RECOMMENDATION_RESPONSE', userId: 7, response: CANONICAL_THANK });
  const after = next.notiObj[7];
  assert.equal(after.loadMoreRewards, true);
  assert.equal(after.rewardsRequestOrder, 3);
  assert.deepEqual(after.rewards.map((r: any) => r.id), ['recommendation:9', 'vault:1']);
  assert.equal(after.rewards[0], rewards[0], 'other rows keep their identity');
  assert.equal(after.rewards[1].authorThanked, true);
  assert.equal(after.rewards[1].authorThankedAt, 1791500000);
  assert.equal(after.rewards[1].isPendingVault, true);
  // the next page still appends after the untouched vault:1 cursor
  const paged = NotiReducer(next, { type: 'LOAD_MORE_REWARDS', userId: 7, afterId: 'vault:1', snapshotOrder: 3, data: { rewards: [{ id: 'vault:2' }], loadMore: false } });
  assert.deepEqual(paged.notiObj[7].rewards.map((r: any) => r.id), ['recommendation:9', 'vault:1', 'vault:2']);
  // an unrelated response leaves every loaded row untouched (it is only
  // remembered for a row that arrives later)
  const unrelated = NotiReducer(state as any, { type: 'APPLY_RECOMMENDATION_RESPONSE', userId: 7, response: { ...CANONICAL_THANK, recommendationId: 999 } });
  assert.equal(unrelated.notiObj[7].rewards, rewards);
});

test('a Collect receipt syncs the primary note and every allRecommendationNotes entry', () => {
  const receipt = {
    xp: 1,
    collectedItems: [
      { id: 1, sourceType: 'peer_recommendation', recommendationId: 41, noteText: 'Clear steps', allRecommendationNotes: [{ userId: 2, recommendationId: 41, noteText: 'Clear steps' }, { userId: 3, recommendationId: 42, noteText: 'Fun' }] },
      { id: 2, sourceType: 'original_subject', allRecommendationNotes: [] }
    ]
  };
  const reply = { ...CANONICAL_THANK, recommendationId: 42, authorReply: 'Thank you!', authorRepliedAt: 1791500100 };
  const next: any = responses.mergeResponseIntoReceipt(receipt as any, reply);
  assert.notEqual(next, receipt);
  assert.equal(next.collectedItems[0].authorReply, undefined, 'item 41 is untouched');
  assert.equal(next.collectedItems[0].allRecommendationNotes[0], receipt.collectedItems[0].allRecommendationNotes[0]);
  assert.equal(next.collectedItems[0].allRecommendationNotes[1].authorReply, 'Thank you!');
  assert.equal(next.collectedItems[1], receipt.collectedItems[1]);
  const primary: any = responses.mergeResponseIntoReceipt(next, CANONICAL_THANK);
  assert.equal(primary.collectedItems[0].authorThanked, true);
  assert.equal(primary.collectedItems[0].allRecommendationNotes[0].authorThanked, true);
});

test('controls appear only on a peer’s live public note', () => {
  assert.equal(responses.canAuthorRespond({ recommendationId: 41, noteText: 'Clear steps', recommenderId: 2, viewerId: 7 }), true);
  assert.equal(responses.canAuthorRespond({ recommendationId: 41, noteText: 'Clear steps', recommenderId: 7, viewerId: 7 }), false, 'self-recommend');
  assert.equal(responses.canAuthorRespond({ recommendationId: undefined, noteText: 'Withdrawn', recommenderId: 2, viewerId: 7 }), false, 'historical receipt');
  assert.equal(responses.canAuthorRespond({ recommendationId: 41, noteText: '   ', recommenderId: 2, viewerId: 7 }), false, 'no public note');
  assert.equal(responses.normalizeReplyDraft('  Thank \n you!  '), 'Thank you!');
  assert.equal(responses.normalizeReplyDraft(' \t '), null);
  assert.equal(Array.from(responses.normalizeReplyDraft('😀'.repeat(400)) || '').length, 300);
});

test('Thanks ♥ waits for the canonical response (pending, then merged by the parent), and Reply saves one line', async () => {
  const view = driver();
  const Controls = compile('src/components/RecommendationResponse/AuthorResponseControls.tsx', {
    '~/components/Button': 'button',
    '~/components/EditedBadge': statusHarness.EditedBadge,
    './useRecommendationPolish': statusHarness.loadPolish(view, {
      polishWriting: async () => ({ polishedText: 'Thanks for the example!', unchanged: false })
    }),
    react: view.hooks,
    '@emotion/css': emotion,
    '~/helpers/authTokenIdentity': authTokenIdentity,
    '~/helpers/recommendationAuthorResponses': responses
  }).default;
  let release: (value: any) => void = () => {};
  const replies: any[] = [];
  const seen: any[] = [];
  const props: any = {
    recommendationId: 41,
    response: { ...CANONICAL_THANK, authorThanked: false, authorThankedAt: null },
    onThank: () => new Promise((resolve) => { release = resolve; }),
    onReply: async (args: any) => {
      replies.push(args);
      return { response: { ...CANONICAL_THANK, authorReply: args.replyText, authorRepliedAt: args.replyText ? 1791500200 : null } };
    },
    onResponse: (r: any) => seen.push(r)
  };
  const render = () => view.render(() => Controls(props));
  const thankButton = () => find(render(), (n: any) => n.type === 'button' && /Thanks/.test(textOf(n)));

  const pending = thankButton().props.onClick();
  assert.equal(thankButton().props.disabled, true);
  assert.equal(thankButton().props['aria-busy'], true);
  assert.deepEqual(seen, [], 'nothing optimistic');
  release({ response: CANONICAL_THANK });
  await pending;
  assert.deepEqual(seen, [CANONICAL_THANK]);
  assert.match(textOf(render()), /Thanks/, 'the strip shows server state only after the parent merges it');
  props.response = CANONICAL_THANK;
  const thankedTree = render();
  assert.match(textOf(thankedTree), /♥ Thanked/);
  assert.equal(nodes(thankedTree, (n: any) => n.type === 'button' && /Thanks/.test(textOf(n))).length, 0, 'non-retractable');
  const thankedButton = find(thankedTree, (n: any) => n.type === 'button' && /♥ Thanked/.test(textOf(n)));
  assert.equal(thankedButton.props.size, 'sm', 'matches Thanks/Reply button size to avoid height jump');
  assert.equal(thankedButton.props.variant, 'soft');
  assert.equal(thankedButton.props.tone, 'flat');
  assert.equal(thankedButton.props.disabled, true);
  assert.equal(thankedButton.props.disabledOpacity, 1);
  assert.equal(thankedButton.props['aria-label'], 'Thanked');
  assert.equal(thankedButton.props.onClick, undefined, 'settled Thanked button is non-interactive');
  assert.ok(find(thankedTree, (n: any) => n.props?.['data-author-thanked'] === ''));

  find(render(), (n: any) => n.type === 'button' && textOf(n) === 'Reply').props.onClick();
  const input = find(render(), (n: any) => n.type === 'textarea');
  assert.equal(input.props.maxLength, undefined, 'the limit is code points, not UTF-16 maxLength');
  input.props.onKeyDown({ key: 'Enter', nativeEvent: {}, preventDefault: assert.fail });
  assert.deepEqual(replies, [], 'Enter is available for a line break');
  input.props.onKeyDown({ key: 'Enter', ctrlKey: true, nativeEvent: { isComposing: true }, preventDefault: assert.fail });
  input.props.onKeyDown({ key: 'Enter', metaKey: true, nativeEvent: { keyCode: 229 }, preventDefault: assert.fail });
  assert.deepEqual(replies, [], 'IME confirmation should not submit the draft');
  input.props.onChange({ target: { value: '  Your   example\nhelped me!  ' } });
  await find(render(), (n: any) => n.type === 'form').props.onSubmit({ preventDefault() {} });
  assert.deepEqual(replies, [{ recommendationId: 41, replyText: 'Your example helped me!' }]);
  props.response = seen.at(-1);
  assert.match(textOf(render()), /You: Your example helped me!/);

  find(render(), (n: any) => n.type === 'button' && textOf(n) === 'Edit').props.onClick();
  const polish = () => find(render(), (n: any) => n.props?.['aria-label'] === 'Polish reply with AI');
  await polish().props.onClick();
  assert.equal(find(render(), (n: any) => n.type === 'textarea').props.value, 'Thanks for the example!');
  find(render(), (n: any) => n.type === 'button' && textOf(n) === 'Undo').props.onClick();
  assert.equal(find(render(), (n: any) => n.type === 'textarea').props.value, 'Your example helped me!');
  await polish().props.onClick();
  await find(render(), (n: any) => n.type === 'form').props.onSubmit({ preventDefault() {} });
  assert.deepEqual(replies.at(-1), { recommendationId: 41, replyText: 'Thanks for the example!', editAiPolished: true });
  props.response = { ...seen.at(-1), authorReplyEditedAt: 1791500200 };
  assert.match(renderToStaticMarkup(render()), /Edited/);
  find(render(), (n: any) => n.type === 'button' && textOf(n) === 'Edit').props.onClick();
  await find(render(), (n: any) => n.type === 'button' && /Clear/.test(textOf(n))).props.onClick();
  assert.deepEqual(replies.at(-1), { recommendationId: 41, replyText: null });
  view.dispose();
});

test('News renders recommendationResponse rows (no error fallback) and links to the target', async (t) => {
  const NotiMessage = compileLoose('src/components/Notification/MainFeeds/NotiItem/NotiMessage.tsx', {
    react: React,
    'react-router-dom': { Link: 'a', useNavigate: () => () => {} },
    '~/constants/css': { Color: new Proxy({}, { get: () => () => '#2563eb' }) },
    '~/theme/resolveColor': { resolveColorValue: (c: string) => c || '' },
    '~/contexts': { useAppContext: () => undefined },
    '~/helpers/hooks/useContributionInviteStatusUpdater': { useContributionInviteStatusUpdater: () => () => {} },
    '~/helpers/stringHelpers': compileLoose('src/helpers/stringHelpers.tsx', {
      './richTextMarkerHelpers': richTextMarkerHelpers
    }),
    '~/components/ContentLink': ({ contentType, content }: any) => React.createElement('a', { href: `/${contentType}/${content.id}` }, content.title),
    './RecommendationResponseTargetLink': ({ targetObj, label }: any) => React.createElement('a', { href: `/${targetObj.contentType}/${targetObj.id}` }, label),
    '../../notificationLabels': notificationLabels,
    '~/helpers/buildAppNotificationSummary': appSummary,
    '~/helpers/recommendationAuthorResponses': responses
  }).default;
  const render = (actionObj: any, targetObj: any = {}) => renderToStaticMarkup(React.createElement(NotiMessage, {
    actionObj, actionColor: '', infoColor: '', isNotification: true, isTask: false, linkColor: '', mentionColor: '',
    missionColor: '', myId: 7, recommendationColor: '', rewardRootId: 0, rewardType: '', rewardColor: '',
    rewardRootMissionType: '', rewardRootTargetType: '', rewardRootType: '', rootMissionType: '',
    targetObj,
    targetComment: {},
    targetSubject: {}
  }));
  const thank = {
    contentType: 'recommendationResponse', id: 41, responseKind: 'thank',
    message: 'thanked you for your recommendation.'
  };
  const reply = {
    ...thank, responseKind: 'reply', message: 'replied to your recommendation.',
    authorReply: 'I tried  your\nidea! 🌟'
  };
  const text = (html: string) => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
  const targets = {
    comment: 'comment', subject: 'subject', video: 'video', url: 'link',
    picture: 'picture', dailyReflection: 'daily reflection', aiStory: 'AI Story',
    build: 'Build', playlist: 'playlist', user: 'profile', mission: 'mission',
    missionPass: 'mission completion', achievementPass: 'achievement',
    xpChange: 'Daily Tasks bonus', sharedTopic: 'shared system prompt',
    arenaChallenge: 'Arena challenge', domainLaunch: 'live website launch',
    meetupQuestStep: 'Bridge Builder milestone', bounty: 'bounty', aiCard: 'AI card'
  };
  for (const [contentType, label] of Object.entries(targets)) {
    const target = { id: 12, contentType, content: '' };
    const thanks = render(thank, target);
    assert.equal(text(thanks), `thanked you for recommending their ${label} ♥`);
    assert.ok(thanks.includes(`href="/${contentType}/12"`));
    const response = render(reply, target);
    assert.ok(response.includes(`href="/${contentType}/12"`));
    assert.equal(text(response), `replied to your recommendation on their ${label}“I tried your idea! 🌟”`);
    assert.match(response, /data-recommendation-response-kind="reply"/);
  }
  const subject = { id: 12, contentType: 'subject', content: 'How tides work' };
  const comment = { ...subject, contentType: 'comment', content: 'Try   drawing\nshadows.' };
  assert.equal(text(render(thank, comment)),
    'thanked you for recommending their comment ♥“Try drawing shadows.”');
  await t.test('comment previews drop markup cut at the 160-character SQL boundary', () => {
    const prefix = '🌟 <b>Try</b> [drawing](https://example.org) __shadows__. ![](photo.png) ';
    const url = 'https://cdn.example.org/' + 'a'.repeat(160);
    for (const markup of [
      `![](${url})`,
      `[photo](${url})`,
      `![${'x'.repeat(160)}](${url})`,
      `<img src="${url}">`
    ]) {
      const content = Array.from(prefix + markup).slice(0, 160).join('');
      assert.equal(text(render(thank, { ...comment, content })),
        'thanked you for recommending their comment ♥“🌟 Try drawing shadows.”');
    }
    const imageOnly = `![](${url})`.slice(0, 160);
    assert.equal(text(render(thank, { ...comment, content: imageOnly })),
      'thanked you for recommending their comment ♥');
    const completeLink = '[photo](https://example.org/'.padEnd(159, 'a') + ')';
    assert.equal(text(render(thank, { ...comment, content: completeLink })),
      'thanked you for recommending their comment ♥“photo”');
    assert.match(render(thank, { ...comment, content: '2 < 3' }), /“2 &lt; 3”/);
  });
  assert.equal(text(render(reply, comment)),
    'replied to your recommendation on their comment“I tried your idea! 🌟”');
  assert.match(render({ ...reply, authorReply: '' }, comment), /comment \(Try drawing shadows\.\)/);
  assert.match(render(thank, subject), />subject \(How tides work\)<\/a>/);
  assert.match(render(reply, subject), />subject \(How tides work\)<\/a>/);
  assert.equal(text(render(thank)), 'thanked you for your recommendation ♥');
  assert.equal(text(render({ ...reply, authorReply: '', message: undefined }, { ...subject, id: 0 })),
    'replied to your recommendation');
  assert.doesNotMatch(render(thank, { ...subject, contentType: 'xpChange', content: 'DAILY_XP' }), /DAILY_XP/);
  assert.doesNotMatch(render({ ...thank, authorReply: 'Hidden' }, subject), /Hidden/);
  const long = render({ ...reply, authorReply: '🌟'.repeat(101) }, subject);
  assert.ok(long.includes('🌟'.repeat(100) + '…'));
  assert.doesNotMatch(long, /�/);
});

test('public notes show "↳ <Author>: <reply>" and never the viewer’s privateReason', () => {
  const { default: PublicAuthorReply } = statusHarness.PublicAuthorReply;
  const row = { userId: 9, username: 'Jo', reason: 'Great intro', privateReason: 'SECRET PRIVATE NOTE', authorThanked: true, authorReply: 'Thank you, Jo!' };
  const html = renderToStaticMarkup(React.createElement(PublicAuthorReply, { row, authorName: 'Mina' }));
  assert.match(html, /↳/);
  assert.match(html, /<b>Mina:<\/b> Thank you, Jo!/);
  assert.doesNotMatch(html, /SECRET/);
  assert.match(renderToStaticMarkup(React.createElement(PublicAuthorReply, { row: { authorThanked: true }, authorName: 'Mina' })), /♥<\/span> Thanked by Mina/);
  assert.equal(renderToStaticMarkup(React.createElement(PublicAuthorReply, { row: { reason: 'x' }, authorName: 'Mina' })), '');
  assert.match(renderToStaticMarkup(React.createElement(PublicAuthorReply, { row, authorName: 'Mina', isViewerAuthor: true })), /<b>You:<\/b>/);

  // The real RecommendationStatus strip renders the reply under the note.
  const view = driver();
  const Status = statusHarness.loadStatus(view, undefined, undefined, { userId: 1 });
  const tree = view.render(() => Status({
    contentType: 'subject', contentId: 5, uploaderId: 3, uploaderName: 'Mina',
    recommendations: [{ userId: 9, username: 'Jo', reason: 'Great intro', privateReason: 'SECRET PRIVATE NOTE', authorThanked: true, authorReply: 'Thank you, Jo!' }]
  }));
  const markup = renderToStaticMarkup(tree);
  assert.match(markup, /Great intro/);
  assert.match(markup, /<b>Mina:<\/b> Thank you, Jo!/);
  assert.doesNotMatch(markup, /SECRET/);
  view.dispose();
  // Home's gemPick and every author-aware caller pass the author's name
  assert.match(read('src/containers/Home/Stories/FeedCard/index.tsx'), /uploaderName=\{appliedContent\.uploader\?\.username\}/);
  for (const file of ['src/components/Comments/Container/Comment.tsx', 'src/components/ContentPanel/Body/index.tsx', 'src/containers/VideoPage/Details/index.tsx']) {
    assert.match(read(file), /uploaderName=\{/, file);
  }
});

test('Rewards rows and the Collect reveal both mount the Thanks ♥ / Reply control', () => {
  const item = read('src/components/Notification/MainFeeds/RewardItem/index.tsx');
  assert.match(item, /\{reason && <RewardRecommendationResponse reward=\{reward\} \/>\}/);
  const reveal = read('src/components/Notification/MainFeeds/RewardsVault/RevealModal.tsx');
  assert.equal((reveal.match(/<AuthorRecommendationResponse/g) || []).length, 2, 'primary note + every listed note');
  const feeds = read('src/components/Notification/MainFeeds/index.tsx');
  assert.match(feeds, /setReceipt\(\(current\) => mergeResponseIntoReceipt\(current, response\)\);/);
  // the control itself syncs Rewards, content, comments and Home
  const control = read('src/components/RecommendationResponse/index.tsx');
  assert.match(control, /onApplyNotiResponse\(\{ userId: authorId, response \}\);\s*onApplyContentResponse\(response\);\s*onApplyHomeResponse\(response\);/);
});

// Pillar 3 · Open Wand Card on Home -------------------------------------------

test('/wand/<id> is a Wand embed: ✨ tile, "shared a Wand card", full-width Home layout', () => {
  for (const src of ['/wand/12', 'https://www.twin-kle.com/wand/12', 'https://twin-kle.com/wand/12']) {
    const info = embeds.getInternalEmbedPreviewInfo(src);
    assert.equal(info?.kind, 'wand', src);
    assert.equal(info?.contentId, 12);
    assert.equal(info?.icon, 'wand-magic-sparkles');
    assert.equal(embeds.getInternalEmbedCommentLabel(info), 'shared a Wand card');
  }
  assert.equal(embeds.isOpenWandEmbedSrc('https://www.twin-kle.com/wand/3'), true);
  assert.equal(embeds.getInternalEmbedPreviewInfo('/subjects/5')?.kind, 'subject', 'other internal links keep their kind');
  assert.equal(embeds.getRichEmbedPreviewLayout({ hasText: true, internalKind: 'wand' }), 'stacked-full-width');
  assert.equal(embeds.getRichEmbedPreviewLayout({ hasText: false, internalKind: 'wand' }), 'stacked-full-width');
  assert.equal(embeds.getRichEmbedPreviewLayout({ hasText: true, internalKind: 'aiCard' }), 'side-by-side');
  assert.equal(embeds.getRichEmbedPreviewLayout({ hasText: false, internalKind: 'video' }), 'embed-only');

  const Tile = compile('src/components/SponsoredHelp/WandMiniTile.tsx', { react: React, '@emotion/css': emotion }).default;
  const tile = renderToStaticMarkup(React.createElement(Tile, {}));
  assert.match(tile, /data-wand-mini-tile=""/);
  assert.match(tile, /✨/);
  assert.match(tile, />Wand</);
  assert.match(tile, /#fef3c7/, 'the Wand button’s gold');

  const body = read('src/containers/Home/Stories/FeedCard/Body/index.tsx');
  assert.match(body, /if \(internalInfo\?\.kind === 'wand'\) \{\s*return \{\s*kind: 'wand',/);
  assert.match(body, /if \(media\.kind === 'wand'\) \{[\s\S]*?<WandMiniTile \/>/);
  assert.match(body, /isStackedWandEmbed \? ' home-feed-card__rich-embed-preview--wand' : ''/);
  assert.match(body, /hasText && !isStackedWandEmbed \? 'compact' : 'wide'/);
  const styles = read('src/containers/Home/Stories/FeedCard/Body/styles/mainPreviewStyles.ts');
  assert.match(styles, /\.home-feed-card__rich-embed-preview\.home-feed-card__rich-embed-preview--wand \{\s*display: flex;\s*flex-direction: column;/);
  assert.match(styles, /--wand > \.home-feed-card__rich-embed-image \{\s*width: 100%;\s*max-width: 46rem;/);
  const compact = read('src/components/Comments/CompactCommentEmbedPreview.tsx');
  assert.match(compact, /internalInfo\?\.kind === 'wand'\) \{\s*return \(\s*<div className="compact-comment-embed__media-tile wand">\s*<WandMiniTile \/>/);
});

test('the client-version header and socket handshake use the package version', async () => {
  const { loadConfigFromFile } = await import('vite');
  const loaded = await loadConfigFromFile({ command: 'serve', mode: 'test' });
  const { version } = JSON.parse(read('package.json'));
  assert.match(version, /^\d+\.\d+\.\d+$/);
  assert.equal(loaded?.config.define?.__APP_VERSION__, JSON.stringify(version));
  assert.match(read('src/constants/defaultValues.ts'), /clientVersion =\s*typeof __APP_VERSION__ === 'string' \? __APP_VERSION__/);
  assert.match(read('src/constants/sockets/api.ts'), /function buildSocketAuthPayload\(\)[\s\S]*?\bclientVersion\b/);
  assert.match(read('src/contexts/requestHelpers/index.ts'), /'x-twinkle-client-version': clientVersion/);
});
