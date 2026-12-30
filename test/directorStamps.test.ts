import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as directorStamps from '../src/components/Satchel/directorStamps';
import * as forgeRefinement from '../src/components/Satchel/forgeRefinement';
import * as itemArt from '../src/components/Satchel/itemArt';
import { arenaExamPath } from '../src/helpers/arenaActivity';
import * as distillation from '../src/helpers/aiCardDistillation';
import * as materialGuidance from '../src/components/Satchel/materialGuidance';
import * as forgeRefundNotice from '../src/components/Satchel/forgeRefundNotice';
import * as pending from '../src/helpers/pendingGrantRequests';
import * as beacon from '../src/helpers/featureHealthBeacon';
// @ts-ignore shared CommonJS test harness
import harness from './helpers/chatDialogHarness.cjs';

const { compile, driver, css, nodes, settle } = harness as any;
const { addStampCost, getStampState, parseStamp } = directorStamps;
const { claimForgeRequest, getPendingForgeRequest, resetPendingGrantRequestsForTest, resolveForgeRequest } = pending;

afterEach(resetPendingGrantRequestsForTest);

// The real forgeTelemetry with its beacon captured.
const reported: any[] = [];
const forgeTelemetry = compile('src/components/Satchel/forgeTelemetry.ts', {
  '~/helpers/featureHealthBeacon': { reportFeatureHealth: (event: any) => { reported.push(event); } }
});
const reports = () => reported.splice(0).map(({ outcome, detail, meta }) => [outcome, detail, meta].filter(Boolean));

const core = (required: number, available: number) =>
  ({ itemSlug: 'boss_lexicon_core', required, available, missing: Math.max(0, required - available) }) as any;
const director = (gold: boolean) => ({
  examKey: 'sat-math', name: 'The Math Tutor', looks: {}, gold,
  stamps: [{ level: 'easy', state: 'ready' as const }, { level: 'normal', state: 'used' as const }, { level: 'hard', state: 'locked' as const }]
});

test('a stamp adds one core, on its own row or on the recipe’s own', () => {
  const recipe = (rows: any[]) => ({ ingredientsDetailed: rows }) as any;
  assert.deepEqual(addStampCost(recipe([]), core(1, 2)), [core(1, 2)]);
  assert.deepEqual(addStampCost(recipe([core(25, 25)]), core(1, 25)), [core(26, 25)]);
});

test('stamp states; mastery opens every look', () => {
  assert.deepEqual((['easy', 'normal', 'hard', 'gold'] as const).map((level) => getStampState(director(false), level)), ['ready', 'used', 'locked', 'locked']);
  assert.ok((['easy', 'normal', 'hard', 'gold'] as const).every((level) => getStampState(director(true), level) === 'ready'));
  const stamps = { cost: core(1, 1), directors: [director(false)] };
  assert.equal(parseStamp('sat-math:gold', stamps)?.label, 'Gold');
  for (const bad of ['', 'sat-math', 'toeic:easy', 'sat-math:epic']) assert.equal(parseStamp(bad, stamps), null);
  assert.equal(parseStamp('sat-math:gold', undefined), null);
});

test('a craft whose answer was lost keeps its stamp for the retry', () => {
  const key = { userId: 1, recipeSlug: 'forge_wb_black_rare' };
  const first = claimForgeRequest({ ...key, stamp: 'sat-math:easy' });
  resolveForgeRequest({ ...key, error: { status: 502 } });
  const retry = claimForgeRequest({ ...key, stamp: undefined });
  assert.equal(retry.clientRequestId, first.clientRequestId);
  assert.equal(retry.stamp, 'sat-math:easy');
  resolveForgeRequest(key);
  assert.equal(getPendingForgeRequest(key), null);
});

// ---- The stamp shown is the stamp sent ----

const esm = (value: any) => ({ __esModule: true, default: value });
const emotion = { css, cx: (...names: any[]) => names.filter(Boolean).join(' ') };
const text = (tree: any) => renderToStaticMarkup(React.createElement(React.Fragment, null, tree)).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const recipes = ['forge_common', 'forge_rare', 'ingot'].map((slug) => ({
  slug, name: slug, description: '', category: slug === 'ingot' ? 'catalyst_transmute' : 'black_card',
  outputType: slug === 'ingot' ? 'satchel_item' : 'word_battle_black_card', outputConfig: { itemSlug: 'x', quality: 'rare' },
  outputItemMeta: null, ingredientsDetailed: [], craftable: true, blockedReason: null
}));
const forgeState = (easy: string, { cores = 5, ...recipe }: any = {}) => ({
  recipes: recipes.map((entry) => ({ ...entry, ...recipe })), recentJobs: [], satchel: { items: [] }, conqueredWords: [],
  directorStamps: {
    cost: { ...core(1, cores), name: 'Boss Lexicon Core', rarity: 'epic', iconKey: 'boss_lexicon_core', visualMeta: null, locked: 0 },
    directors: [{ ...director(false), looks: { easy: 'his calculator' }, stamps: [{ level: 'easy', state: easy }] }]
  }
});

function mountForge(first: any) {
  const view = driver();
  const Picker = () => null;
  const sent: any[] = [];
  const at: { state: any; lose: any } = { state: first, lose: false };
  const react = { ...React, ...view.hooks, useSyncExternalStore: (_: any, get: any) => get() };
  const Forge = compile('src/components/Satchel/ForgeBench.tsx', {
    '~/helpers/analytics': { trackEvent: () => {} },
    react: { ...react, default: react },
    '@emotion/css': emotion,
    '~/components/AICard': esm(() => null),
    '~/components/Icon': esm(() => null),
    '~/contexts': {
      useAppContext: (fn: any) => fn({ requestHelpers: { forgeRecipe: async (args: any) => {
        sent.push(args);
        if (at.lose) throw at.lose;
        return { card: { id: 1, word: 'owl' } };
      } } }),
      useKeyContext: (fn: any) => fn({ myState: { userId: 1 } })
    },
    '~/helpers/aiCardDistillation': distillation,
    '~/helpers/satchelSnapshot': { publishSatchelSnapshot: () => true },
    '~/helpers/pendingGrantRequests': pending,
    './itemArt': itemArt,
    './forgeRefinement': forgeRefinement,
    './directorStamps': directorStamps,
    './forgeTelemetry': forgeTelemetry,
    './materialGuidance': materialGuidance,
    './forgeRefundNotice': forgeRefundNotice,
    './useRevealOnChange': { useRevealOnChange: () => {} },
    './DirectorStampPicker': esm(Picker),
    './NameSealPanel': esm(() => null),
    './nameSeal': compile('src/components/Satchel/nameSeal.ts', {})
  }).default;
  const render = () => view.render(() => Forge({ forgeState: at.state, onForged: async () => {}, onOpenExam: () => {} }));
  const picker = () => nodes(render(), (n: any) => n.type === Picker)[0]?.props;
  const press = async (label: RegExp) => {
    const [button] = nodes(render(), (n: any) => n.type === 'button' && label.test(text(n)));
    assert.ok(button && !button.props.disabled, String(label));
    await button.props.onClick();
    await settle();
  };
  const showsCore = () => /Boss Lexicon Core/.test(text(render()));
  return { at, sent, render, picker, press, showsCore };
}

test('a lost craft shows and locks its own stamp until it is settled, also after a remount', async () => {
  const forge = mountForge(forgeState('ready'));
  forge.picker().onChange('sat-math:easy');
  assert.ok(forge.showsCore());
  forge.at.lose = { status: 502 };
  await forge.press(/with Easy Stamp/);
  // The server had committed it, so the stamp now reads as used.
  forge.at.state = forgeState('used');
  for (const bench of [forge, mountForge(forgeState('used'))]) {
    const { value, disabled, replaying } = bench.picker();
    assert.deepEqual({ value, disabled, replaying }, { value: 'sat-math:easy', disabled: true, replaying: true });
    assert.ok(bench.showsCore());
    bench.picker().onChange('');
    assert.equal(bench.picker().value, 'sat-math:easy');
  }
  forge.at.lose = false;
  await forge.press(/Retry last craft/);
  assert.deepEqual(forge.sent.map((args) => args.stamp), ['sat-math:easy', 'sat-math:easy']);
  assert.equal(forge.sent[1].clientRequestId, forge.sent[0].clientRequestId);
  assert.equal(forge.picker().value, '');
  assert.equal(forge.picker().disabled, false);
});

test('a lost craft without a stamp can’t show one', async () => {
  const forge = mountForge(forgeState('ready'));
  forge.at.lose = { status: 502 };
  await forge.press(/Forge Rare Black Card/);
  forge.picker().onChange('sat-math:easy');
  assert.equal(forge.picker().value, '');
  assert.equal(forge.showsCore(), false);
  await forge.press(/Retry last craft/);
  assert.equal(forge.sent[1].stamp, undefined);
});

test('a stamp is forgotten after a forge, on other recipes, and once used', async () => {
  const forge = mountForge(forgeState('ready'));
  const pick = () => { forge.picker().onChange('sat-math:easy'); assert.equal(forge.picker().value, 'sat-math:easy'); };
  pick();
  await forge.press(/forge_rare/);
  assert.equal(forge.picker().value, 'sat-math:easy', 'kept between Black Cards');
  await forge.press(/ingot/);
  assert.equal(forge.picker(), undefined);
  await forge.press(/forge_common/);
  assert.equal(forge.picker().value, '');
  pick();
  forge.at.state = forgeState('used');
  assert.equal(forge.picker().value, '');
  forge.at.state = forgeState('ready');
  assert.equal(forge.picker().value, '', 'never comes back by itself');
  pick();
  await forge.press(/with Easy Stamp/);
  assert.equal(forge.picker().value, '');
});

test('the extra core is named even when the recipe is short too', () => {
  const forge = mountForge(forgeState('ready', { cores: 0, craftable: false, blockedReason: 'Gather more.' }));
  forge.picker().onChange('sat-math:easy');
  assert.match(text(forge.render()), /Gather more\. .*With the stamp, you need 1 more Boss Lexicon Core ?\./);
});

test('a stamp that is only being looked at never looks chosen', () => {
  const view = driver();
  const Picker = compile('src/components/Satchel/DirectorStampPicker.tsx', {
    react: { ...React, ...view.hooks, default: React },
    '@emotion/css': emotion,
    '~/helpers/arenaActivity': { arenaExamPath },
    './directorStamps': directorStamps,
    './forgeTelemetry': forgeTelemetry
  }).default;
  const props: any = { value: '', disabled: false, replaying: false, onOpenExam: () => {}, onChange: (stamp: string) => { props.value = stamp; } };
  let easy = 'locked';
  const render = () => view.render(() => Picker({ ...props, stamps: forgeState(easy).directorStamps }));
  const button = (label: RegExp) => nodes(render(), (n: any) => n.type === 'button' && label.test(n.props['aria-label'] || text(n)))[0];
  button(/The Math Tutor/).props.onClick();
  assert.equal(button(/Easy/).props['aria-pressed'], false);
  props.disabled = true;
  assert.equal(button(/Go to the exam/).props.disabled, true);
  props.disabled = false;
  easy = 'ready';
  assert.equal(props.value, '');
  for (const label of [/The Math Tutor/, /Easy/]) assert.equal(button(label).props['aria-pressed'], false);
  assert.doesNotMatch(text(render()), /This adds/);
  button(/Easy/).props.onClick();
  assert.equal(props.value, 'sat-math:easy');
  for (const label of [/The Math Tutor/, /Easy/]) assert.equal(button(label).props['aria-pressed'], true);
  assert.match(text(render()), /This adds 1 Boss Lexicon Core/);
  button(/Easy/).props.onClick();
  assert.equal(props.value, '', 'pressing it again takes it out');
});

test('the Forge reports a chosen stamp, what it lacks, and a press nobody answered', async () => {
  reports();
  const forge = mountForge(forgeState('ready'));
  forge.render();
  assert.deepEqual(reports(), [['opened']], 'nothing more without a choice');
  forge.picker().onChange('sat-math:easy');
  forge.render();
  assert.deepEqual(reports(), [['stamp_set']]);
  for (const answered of [{ status: 409, code: 'INSUFFICIENT_MATERIALS' }, { status: 500 }]) {
    forge.at.lose = answered;
  await forge.press(/with Easy Stamp/);
    assert.equal(reports().some(([step]) => step === 'no_answer'), false, 'the server counted this one');
    resetPendingGrantRequestsForTest();
    forge.picker().onChange('sat-math:easy');
  }
  // As AppContext's handleError sends a lost connection, and a gateway's answer.
  for (const lost of [{ status: 500, isTransportError: true }, { status: 503 }]) {
    forge.at.lose = lost;
    await forge.press(/with Easy Stamp/);
    assert.ok(reports().some(([step, kind]) => step === 'no_answer' && kind === 'stamp'));
    resetPendingGrantRequestsForTest();
    forge.picker().onChange('sat-math:easy');
  }

  const short = mountForge(forgeState('ready', { cores: 0 }));
  short.picker().onChange('sat-math:easy');
  short.render();
  assert.deepEqual(reports(), [['opened'], ['blocked', 'materials', { boss_lexicon_core: 1 }]]);
  mountForge({ ...forgeState('ready'), recipes: [], directorStamps: undefined }).render();
  assert.deepEqual(reports(), [['opened'], ['blocked', 'no_recipe'], ['blocked', 'stamps_hidden']]);
});

test('looks are closed codes, sent once; a broken beacon never reaches the member', () => {
  reports();
  forgeTelemetry.reportStampLook('locked', 'gold');
  forgeTelemetry.reportStampLook('used', 'easy');
  assert.deepEqual(reports(), [['looked', 'gold_locked'], ['looked', 'used']]);
  const sent: any[] = [];
  const real = beacon.createFeatureHealthBeacon({ getSender: () => (payload) => { sent.push(payload); throw new Error('down'); } });
  forgeTelemetry.reportStampLook('used', 'easy');
  const [look] = reported.splice(0);
  for (let i = 0; i < 5; i++) assert.doesNotThrow(() => real.report(look));
  assert.deepEqual(sent, [{ feature: 'forge', outcome: 'looked', detail: 'used' }]);
  assert.deepEqual(beacon.buildFeatureHealthPayload({ feature: 'forge', outcome: 'blocked', detail: 'materials', meta: { ink_dust: 12 } }),
    { feature: 'forge', outcome: 'blocked', detail: 'materials', meta: { ink_dust: 12 } });
});
