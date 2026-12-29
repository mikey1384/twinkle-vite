// 2.7.66 bundle: universal 30/30 multi-item AI Card distilling, Forge
// catalyst refinements, and the Hottest Today live member-activity pulse.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as distillation from '../src/helpers/aiCardDistillation';
import * as materialGuidance from '../src/components/Satchel/materialGuidance';
import * as forgeRefundNotice from '../src/components/Satchel/forgeRefundNotice';
import * as itemArt from '../src/components/Satchel/itemArt';
import * as directorStamps from '../src/components/Satchel/directorStamps';
import {
  buildDistillRitual,
  isDistillGrantRitual,
  queueCanonicalAICardBurnTransition
} from '../src/helpers/aiCardBurnTransition';
import {
  publishSatchelSnapshot,
  subscribeSatchelSnapshot
} from '../src/helpers/satchelSnapshot';
import * as pending from '../src/helpers/pendingGrantRequests';
import {
  getForgeGrantedItem,
  isCatalystRefinementRecipe
} from '../src/components/Satchel/forgeRefinement';
import {
  getSpotlightExtraHighlights,
  getSpotlightPulse,
  isMilestoneSpotlight,
  milestoneBadgeLabel,
  spotlightAvatarSrc
} from '../src/containers/Home/Stories/Featured/spotlightHighlights';

const require = createRequire(import.meta.url);
const harness = require('./helpers/chatDialogHarness.cjs');
const { compile, driver, nodes, settle } = harness;
const root = process.cwd();
const read = (file: string) => readFileSync(path.join(root, file), 'utf8');
const css = (parts: TemplateStringsArray, ...values: unknown[]) =>
  parts.reduce((s, part, i) => s + part + (values[i] ?? ''), '');
const ColorStub: any = new Proxy({}, { get: () => () => '#123456' });
// esbuild's CJS interop reads `default` only from a module marked __esModule
const esm = (value: unknown) => ({ __esModule: true, default: value });
const ButtonStub = ({ children, onClick, disabled }: any) =>
  React.createElement('button', { onClick, disabled }, children);
const Stub =
  (tag: string) =>
  ({ children }: any) =>
    React.createElement(tag, { 'data-stub': tag }, children);

// API-RESULT.md "Exact preview and settlement quantities", in wire order.
const API_TABLE = `
| 1 Blue | 3D | 6D | 1P + 18D | 1S | 4S |
| 2 Pink | 8D | 1P + 16D | 4P + 55D | 3S | 1E + 5S |
| 3 Orange | 12D | 2P + 24D | 1S | 4S + 30D | 2E + 3S |
| 4 Magenta | 1P + 18D | 3P + 35D | 1S + 45D | 1E | 1R |
| 5 Gold | 3P + 40D | 1S + 15D | 4S | 2E + 3S | 2R + 1E |
| 6 Black | 3P + 35D | 1S | 1S + 40D | 2E | 2R |`;
const SLUG: Record<string, string> = {
  D: 'ink_dust',
  P: 'parchment_essence',
  S: 'rare_spark',
  E: 'elite_prism',
  R: 'solar_relic'
};
const QUALITIES = ['common', 'superior', 'rare', 'elite', 'legendary'];

// Server preview fixture shaped exactly like PreviewYield.
function preview(items: Array<[string, number]>, labels = { colorLabel: 'Orange', qualityLabel: 'Elite' }) {
  const meta: Record<string, [string, string]> = {
    solar_relic: ['Solar Relic', 'legendary'],
    elite_prism: ['Elite Prism', 'epic'],
    rare_spark: ['Rare Spark', 'rare'],
    parchment_essence: ['Parchment Essence', 'common'],
    ink_dust: ['Ink Dust', 'common']
  };
  const materials = items.map(([slug, quantity]) => ({
    itemSlug: slug,
    itemName: meta[slug][0],
    rarity: meta[slug][1],
    iconKey: slug,
    quantity
  }));
  return { ...materials[0], ...labels, yieldVersion: 2, items: materials };
}

// The real distill runner over the real pending-grant store, with the
// transition and Satchel publish captured.
function loadDistillGrant({ queued, snapshots }: { queued: any[]; snapshots: any[] }) {
  return compile('src/helpers/aiCardDistillGrant.ts', {
    '~/helpers/analytics': { trackEvent: () => {} },
    './aiCardBurnTransition': {
      buildDistillRitual,
      clearAICardDistillInFlight: () => {},
      markAICardDistillInFlight: () => {},
      queueCanonicalAICardBurnTransition: (args: any) => queued.push(args)
    },
    './aiCardDistillation': distillation,
    './pendingGrantRequests': pending,
    './satchelSnapshot': { publishSatchelSnapshot: (s: any) => snapshots.push(s) }
  });
}

function loadReveal(extra: Record<string, any> = {}) {
  return compile('src/components/Modals/AICardModal/DistilledYieldReveal.tsx', {
    react: React,
    '@emotion/css': { css },
    '~/components/Button': esm(ButtonStub),
    '~/constants/css': { Color: ColorStub },
    '~/contexts': {
      useAppContext: () => undefined,
      useChatContext: () => undefined,
      useKeyContext: () => undefined
    },
    '~/components/Satchel/itemArt': itemArt,
    '~/helpers/aiCardDistillation': distillation,
    '~/helpers/aiCardBurnTransition': { isDistillGrantRitual },
    '~/helpers/aiCardDistillGrant': { runDistillGrant: async () => ({}) },
    '~/helpers/pendingGrantRequests': pending,
    ...extra
  });
}

// Pillar 1 · helpers ---------------------------------------------------------

test('the spectator mirror matches every one of the 30 API cells in wire order', () => {
  const rows = API_TABLE.trim().split('\n');
  assert.equal(rows.length, 6);
  for (const row of rows) {
    const cells = row.split('|').map((c) => c.trim()).filter(Boolean);
    const level = Number(cells[0].split(' ')[0]);
    cells.slice(1).forEach((cell, q) => {
      const expected = cell.split('+').map((part) => {
        const [, qty, letter] = part.trim().match(/^(\d+)([DPSER])$/)!;
        return [SLUG[letter], Number(qty)];
      });
      const spec = distillation.getAICardDistillationYield({ level, quality: QUALITIES[q] });
      assert.ok(spec, `${level} ${QUALITIES[q]}`);
      assert.deepEqual(spec!.items.map((i) => [i.itemSlug, i.quantity]), expected, `${level} ${QUALITIES[q]}`);
      assert.equal(spec!.itemSlug, expected[0][0]);
    });
  }
  assert.equal(distillation.getAICardDistillationYield({ level: 7, quality: 'rare' }), null);
  assert.equal(distillation.getAICardDistillationYield({ level: 5, quality: '???' }), null);
});

test('the server preview alone decides the yield; labels read as compound amounts', () => {
  const orangeElite = distillation.normalizeDistillationPreview(
    preview([['rare_spark', 4], ['ink_dust', 30]])
  );
  assert.equal(orangeElite?.yieldVersion, 2);
  assert.deepEqual(orangeElite?.items.map((i) => i.itemSlug), ['rare_spark', 'ink_dust']);
  assert.equal(distillation.formatDistillItems(orangeElite!.items), '4 Rare Sparks + 30 Ink Dust');
  assert.equal(
    distillation.formatDistillItems(
      distillation.normalizeDistillationPreview(
        preview([['solar_relic', 2], ['elite_prism', 1]], { colorLabel: 'Gold', qualityLabel: 'Legendary' })
      )!.items
    ),
    '2 Solar Relics + 1 Elite Prism'
  );
  assert.equal(
    distillation.formatDistillItems([
      { itemSlug: 'parchment_essence', itemName: 'Parchment Essence', quantity: 1 },
      { itemSlug: 'ink_dust', itemName: 'Ink Dust', quantity: 16 }
    ]),
    '1 Parchment Essence + 16 Ink Dust'
  );
  // null, junk, unknown tier, missing labels: no Distill button
  for (const raw of [null, undefined, 'x', [], {}, { ...preview([['rare_spark', 1]]), colorLabel: 'Teal' }, { ...preview([['rare_spark', 1]]), itemSlug: 'mystery_goo', items: [{ itemSlug: 'mystery_goo', quantity: 2 }] }]) {
    assert.equal(distillation.normalizeDistillationPreview(raw), null);
  }
  // confirmation needs a complete v2 preview: see the Gate 2 tests below
});

test('a settled grant renders yield.items, falling back to [yield] during a staggered rollout', () => {
  const settled = {
    ...preview([['rare_spark', 4], ['ink_dust', 30]]),
    newBalance: 9,
    items: [
      { itemSlug: 'rare_spark', itemName: 'Rare Spark', rarity: 'rare', iconKey: 'rare_spark', quantity: 4, newBalance: 9 },
      { itemSlug: 'ink_dust', itemName: 'Ink Dust', rarity: 'common', iconKey: 'ink_dust', quantity: 30, newBalance: 812 },
      { itemSlug: 'ink_dust', itemName: 'Ink Dust', rarity: 'common', iconKey: 'ink_dust', quantity: 30, newBalance: 812 }
    ]
  };
  assert.deepEqual(
    distillation.getSettledDistillItems(settled).map((i) => [i.itemSlug, i.quantity, i.newBalance]),
    [['rare_spark', 4, 9], ['ink_dust', 30, 812]]
  );
  const older = { itemSlug: 'solar_relic', itemName: 'Solar Relic', rarity: 'legendary', iconKey: 'solar_relic', quantity: 2, newBalance: 5 };
  assert.deepEqual(
    distillation.getSettledDistillItems(older).map((i) => [i.itemSlug, i.quantity, i.newBalance]),
    [['solar_relic', 2, 5]]
  );
  assert.deepEqual(distillation.getSettledDistillItems(null), []);
  const ritual = buildDistillRitual(distillation.getSettledDistillItems(settled), 'grant');
  assert.equal(ritual.kind, 'distill');
  assert.equal(ritual.kind === 'distill' && ritual.essenceSlug, 'rare_spark');
  assert.equal(ritual.kind === 'distill' && ritual.items?.length, 2);
});

test('a spectator sees the full compound yield from the burn_ai_card socket card', () => {
  const updates: any[] = [];
  const realSetTimeout = globalThis.setTimeout;
  (globalThis as any).setTimeout = () => 0;
  try {
    queueCanonicalAICardBurnTransition({
      cardId: 902,
      card: { id: 902, level: 3, quality: 'elite', isBurned: true, isDistilled: true } as any,
      onUpdateAICard: (u) => updates.push(u)
    });
  } finally {
    globalThis.setTimeout = realSetTimeout;
  }
  const ritual = updates[0].newState.burnRitual;
  assert.deepEqual(ritual.items.map((i: any) => [i.itemSlug, i.quantity]), [['rare_spark', 4], ['ink_dust', 30]]);
  assert.equal(ritual.source, 'presentation', 'a socket ritual is never a personal receipt');
});

test('the distill request always sends the confirmed yieldVersion 2 with one request ID', async () => {
  const source = read('src/contexts/requestHelpers/chat.ts');
  const posts: any[] = [];
  const imports = Array.from(source.matchAll(/from '([^']+)'/g)).map((m) => m[1]);
  const generic: any = new Proxy(function () {}, { get: (_t, key) => (key === '__esModule' ? true : generic), apply: () => generic });
  const deps: Record<string, any> = {};
  for (const name of imports) deps[name] = generic;
  deps['./axiosInstance'] = { __esModule: true, default: { post: async (...args: any[]) => (posts.push(args), { data: { ok: 1 } }) } };
  deps['~/constants/URL'] = { __esModule: true, default: 'https://api.test' };
  const factory = compile('src/contexts/requestHelpers/chat.ts', deps).default;
  const helpers = factory({ auth: () => ({ headers: {} }), handleError: (e: unknown) => Promise.reject(e) });
  await helpers.distillAICard({ cardId: 7, clientRequestId: 'distill-abc' });
  assert.equal(posts[0][0], 'https://api.test/chat/aiCard/distill');
  assert.deepEqual(posts[0][1], { cardId: 7, clientRequestId: 'distill-abc', yieldVersion: 2 });
});

// Pillar 1 · owner menu --------------------------------------------------------

function mountMenu(props: Record<string, any>) {
  const view = driver();
  const calls: any = { distill: 0, refresh: 0 };
  let refreshOk = true;
  const deps = {
    react: { ...React, ...view.hooks, default: { ...React, ...view.hooks } },
    '~/components/ErrorBoundary': esm(({ children }: any) => React.createElement('div', null, children)),
    '~/components/Button': esm(ButtonStub),
    '~/components/Icon': esm(({ icon }: any) => React.createElement('i', { 'data-icon': icon })),
    '~/components/Modals/ConfirmModal': esm(Stub('confirm')),
    '~/constants/css': { Color: ColorStub },
    '~/constants/defaultValues': { cardLevelHash: { 3: { color: 'orange' } }, qualityProps: {} },
    '@emotion/css': { css },
    '~/helpers/stringHelpers': { addCommasToNumber: (n: any) => Number(n).toLocaleString('en-US') },
    '~/helpers/aiCardDistillation': distillation,
    '~/components/Satchel/itemArt': itemArt,
    '~/contexts': { useKeyContext: (fn: any) => fn({ myState: { banned: null } }) },
    '../../CraftedBadge': { craftedAssetPlace: () => 'the gallery' }
  };
  const mod = compile('src/components/Modals/AICardModal/UnlistedMenu/OwnerMenu/Menu.tsx', deps);
  const Menu = mod.default;
  let result: any = { card: { id: 1 } };
  const base = {
    burnXP: 2400,
    cardLevel: 3,
    cardQuality: 'elite',
    craftBadges: [],
    onBurnConfirm: () => {},
    onDistillConfirm: async (...args: any[]) => {
      calls.distill++;
      assert.equal(args.length, 0, 'the menu never owns the request ID');
      if (result instanceof Error || result?.reject) throw result.reject || result;
      return result;
    },
    onRefreshCard: async () => {
      calls.refresh++;
      return refreshOk;
    },
    onSetSellModalShown: () => {},
    twinkleCoins: 10000,
    xpNumberColor: 'logoGreen',
    ...props
  };
  return {
    calls,
    setResult: (next: any) => (result = next),
    setRefreshOk: (next: boolean) => (refreshOk = next),
    render: () => view.render(() => Menu(base)),
    describe: mod.describeDistillError
  };
}

const markup = (tree: any) => renderToStaticMarkup(React.createElement(React.Fragment, null, tree));
const buttons = (tree: any) => nodes(tree, (n: any) => n.type === ButtonStub);
const distillButton = (tree: any) => buttons(tree).find((b: any) => markup(b).includes('Distill'));
const confirmModal = (tree: any) => nodes(tree, (n: any) => n.props?.confirmButtonLabel === 'Distill')[0];

test('every card with a server preview gets Distill with compound yield badges inside the menu', () => {
  const menu = mountMenu({ distillationYield: preview([['rare_spark', 4], ['ink_dust', 30]]) });
  const tree = menu.render();
  const button = distillButton(tree);
  assert.ok(button, 'Distill shows for an Orange Elite (blocked before 2.7.66)');
  const html = markup(button);
  assert.match(html, /data-item="rare_spark"[^>]*>.*?4<\/span>/);
  assert.match(html, /data-item="ink_dust"[^>]*>.*?30<\/span>/);
  assert.match(markup(tree), /<b>4 Rare Sparks \+ 30 Ink Dust<\/b> · 0 Coins, 0 XP\./);
  // no server preview (unrevealed Total Mystery, generating, retired): no button
  const hidden = mountMenu({ distillationYield: null, cardQuality: '???' }).render();
  assert.equal(distillButton(hidden), undefined);
  assert.equal(buttons(hidden).length, 2, 'List for sale and Burn remain');
});

test('the confirmation lists every material and contrasts Distill with Burn', () => {
  const menu = mountMenu({
    cardLevel: 5,
    cardQuality: 'legendary',
    craftBadges: [{ cardId: 7, buildId: 3, appTitle: 'Emoji Forge', kind: 'frame', name: 'Gold Frame', craftedAt: 1 }],
    distillationYield: preview([['solar_relic', 2], ['elite_prism', 1]], { colorLabel: 'Gold', qualityLabel: 'Legendary' })
  });
  let tree = menu.render();
  distillButton(tree).props.onClick();
  tree = menu.render();
  const modal = confirmModal(tree);
  assert.ok(modal);
  const html = markup(modal.props.description);
  assert.match(html, /\+2 Solar Relics/);
  assert.match(html, /\+1 Elite Prism/);
  assert.ok(html.indexOf('solar_relic') < html.indexOf('elite_prism'), 'highest tier first');
  assert.match(html, />Legendary</);
  assert.match(html, />Epic</);
  assert.match(html, /0 Coins · 0 XP → materials/);
  assert.match(html, /1,000 Coins →\s*2,400 XP/);
  assert.match(html, /Gold.*Legendary.*AI Card/);
  assert.match(html, /Distilling also removes <b>Gold Frame<\/b>/, 'what was crafted from the card goes with it');
});

test('a lost response keeps the preview; a changed yield hides it until a reload succeeds', async () => {
  const menu = mountMenu({ distillationYield: preview([['rare_spark', 1], ['ink_dust', 45]], { colorLabel: 'Magenta', qualityLabel: 'Rare' }) });
  let tree = menu.render();
  distillButton(tree).props.onClick();
  tree = menu.render();

  menu.setResult({ reject: { status: 500, isTransportError: true, message: 'Network Error' } });
  await confirmModal(tree).props.onConfirm();
  await settle();
  tree = menu.render();
  assert.equal(menu.calls.refresh, 0, 'an unknown outcome is retried, not reloaded');
  assert.equal(confirmModal(tree).props.disabled, false);
  assert.match(markup(confirmModal(tree).props.description), /\+45 Ink Dust/);

  menu.setResult({ reject: { status: 409, code: 'DISTILL_YIELD_CHANGED', message: 'changed' } });
  await confirmModal(tree).props.onConfirm();
  await settle();
  tree = menu.render();
  assert.equal(menu.calls.refresh, 1, 'a changed yield re-reads the card preview');
  assert.equal(confirmModal(tree).props.disabled, false, 'the reload succeeded');
  assert.match(markup(confirmModal(tree).props.description), /materials were updated/);

  menu.setResult({ card: { id: 1, isBurned: 1 } });
  await confirmModal(menu.render()).props.onConfirm();
  await settle();
  assert.equal(menu.calls.distill, 3);
  assert.equal(confirmModal(menu.render()), undefined, 'modal closes on success');
});

test('server codes map to member copy and the right refresh', () => {
  const { describe } = mountMenu({ distillationYield: null });
  assert.deepEqual(
    [describe({ code: 'CARD_IN_ACTIVE_TRADE' }).refresh, describe({ code: 'CARD_LISTED_FOR_SALE' }).refresh, describe({ code: 'CARD_ALREADY_DISTILLED' }).refresh],
    [false, true, true]
  );
  assert.equal(describe({ code: 'DISTILL_YIELD_CHANGED' }).newConfirmation, true);
  assert.match(describe({ message: 'Server says no' }).message, /Server says no/);
});

test('UnlistedMenu settles from yield.items (or [yield]) and applies the returned Satchel snapshot', async () => {
  const view = driver();
  const sent: any[] = [];
  const queued: any[] = [];
  const snapshots: any[] = [];
  let response: any;
  let loaded: any = { card: null };
  pending.resetPendingGrantRequestsForTest();
  const grant = loadDistillGrant({ queued, snapshots });
  const deps = {
    '~/helpers/analytics': { trackEvent: () => {} },
    react: { ...React, ...view.hooks, default: { ...React, ...view.hooks } },
    './OwnerMenu': { default: Stub('owner') },
    './NonOwnerMenu': { default: Stub('nonowner') },
    '~/constants/css': { Color: { logoGreen: () => '#0f0' }, mobileMaxWidth: '600px' },
    '~/contexts': {
      useAppContext: (fn: any) =>
        fn({
          user: { actions: { onSetUserState: () => {} } },
          requestHelpers: {
            burnAICard: async () => ({}),
            distillAICard: async (args: any) => (sent.push(args), response),
            loadAICard: async () => loaded
          }
        }),
      useChatContext: (fn: any) => fn({ actions: { onUpdateAICard: () => {} } }),
      useKeyContext: (fn: any) => fn({ myState: { userId: 5, twinkleCoins: 100 } })
    },
    '@emotion/css': { css },
    '~/theme/hooks/useRoleColor': { useRoleColor: () => ({ colorKey: 'logoGreen' }) },
    '~/constants/defaultValues': { returnCardBurnXP: () => 1 },
    '~/helpers/aiCardBurnTransition': { queueCanonicalAICardBurnTransition: () => {} },
    '~/helpers/aiCardDistillGrant': grant
  };
  const UnlistedMenu = compile('src/components/Modals/AICardModal/UnlistedMenu/index.tsx', deps).default;
  const tree = view.render(() =>
    UnlistedMenu({ burnXP: 1, cardId: 44, cardLevel: 3, cardQuality: 'elite', distillationYield: preview([['rare_spark', 4], ['ink_dust', 30]]), myId: 5, myOffer: null, owner: {}, userIsOwner: true, onSetSellModalShown() {}, onUserMenuShownChange() {}, onSetWithdrawOfferModalShown() {}, onSetOfferModalShown() {} })
  );
  const owner = nodes(tree, (n: any) => n.props?.onDistillConfirm)[0];
  assert.ok(owner.props.distillationYield, 'the server preview reaches the owner menu');

  response = {
    card: { id: 44, isBurned: 1, isDistilled: true },
    yield: { ...preview([['rare_spark', 4], ['ink_dust', 30]]) },
    satchel: { items: [] }
  };
  await owner.props.onDistillConfirm();
  assert.equal(sent[0].cardId, 44);
  assert.equal(sent[0].yieldVersion, 2);
  assert.match(sent[0].clientRequestId, /^distill-/);
  assert.deepEqual(queued[0].ritual.items.map((i: any) => i.quantity), [4, 30]);
  assert.equal(queued[0].ritual.source, 'grant');
  assert.deepEqual(snapshots[0], { items: [] });

  const older = { itemSlug: 'solar_relic', itemName: 'Solar Relic', rarity: 'legendary', iconKey: 'solar_relic', quantity: 2, newBalance: 3 };
  response = { card: { id: 44, isBurned: 1, isDistilled: true }, yield: older, satchel: { items: [] } };
  await owner.props.onDistillConfirm();
  assert.deepEqual(queued[1].ritual.items.map((i: any) => [i.itemSlug, i.quantity]), [['solar_relic', 2]]);

  // a reload that returns no card (or throws) is a failed reload
  assert.equal(await owner.props.onRefreshCard(), false);
  loaded = { card: { id: 44, distillationYield: preview([['rare_spark', 1]]) } };
  assert.equal(await owner.props.onRefreshCard(), true);
});

test('the post-distill reveal and Edition 2+ badge render every credited material', () => {
  const ritual = buildDistillRitual(
    distillation.getSettledDistillItems({
      items: [
        { itemSlug: 'solar_relic', itemName: 'Solar Relic', rarity: 'legendary', iconKey: 'solar_relic', quantity: 2, newBalance: 4 },
        { itemSlug: 'elite_prism', itemName: 'Elite Prism', rarity: 'epic', iconKey: 'elite_prism', quantity: 1, newBalance: 7 }
      ]
    }),
    'grant'
  );
  const Reveal = loadReveal().default;
  const html = renderToStaticMarkup(React.createElement(Reveal, { ritual }));
  assert.match(html, /\+2 Solar Relics/);
  assert.match(html, /4 after this grant/);
  assert.match(html, /\+1 Elite Prism/);
  assert.match(html, /7 after this grant/);
  assert.match(renderToStaticMarkup(React.createElement(Reveal, { ritual: null })), />This card was distilled</);

  const effect = read('src/components/AICard/AICardRitualEffect.tsx');
  assert.match(effect, /const distillItems = getRitualDistillItems\(ritual\)/);
  assert.match(effect, /distillItems\.map\(\(item, index\)/);
  assert.match(effect, /\+\{distillMaterialLabel\(item\)\}/);
});

test('AICardModal keeps the horizontal 3-column desktop layout; the reveal sits in the menu column', () => {
  const modal = read('src/components/Modals/AICardModal/index.tsx');
  assert.match(modal, /grid-template-columns:\s*auto minmax\(0, 1\.15fr\) minmax\(24rem, 1fr\);/);
  const minWidth = Number(modal.match(/const THREE_COLUMN_MIN_WIDTH = '([\d.]+)rem'/)?.[1]);
  assert.ok(minWidth >= 60 && minWidth <= 70, `got ${minWidth}rem`);
  assert.equal(modal.match(/@container ai-card-modal \(max-width: \$\{THREE_COLUMN_MIN_WIDTH\}\)/g)?.length, 2);
  assert.match(modal, /<DistilledCardPanel\s+cardId=\{card\.id\}\s+ritual=\{card\.lastRitualResult\}\s*\/>/);
  assert.match(modal, /distillationYield=\{card\.distillationYield\}/);
  // the image-completion patch carries the refreshed preview
  assert.match(read('src/helpers/aiCardCanonicalUpdates.ts'), /'isImageGenerating',\s*'distillationYield'/);
  // the menu's yield badges wrap inside the column instead of widening it
  const menu = read('src/components/Modals/AICardModal/UnlistedMenu/OwnerMenu/Menu.tsx');
  assert.match(menu, /\.distill-yield-badges \{[\s\S]*?flex-wrap: wrap;/);
  assert.doesNotMatch(menu, /border-radius: 999px/);
  assert.doesNotMatch(menu, /border-left: [2-9]px/);
});

// Pillar 2 · Forge Bench ------------------------------------------------------

test('Forge recognizes the three upward refinements and reads either grant location', () => {
  const recipe = (slug: string, itemSlug: string) => ({ slug, category: 'catalyst_transmute', outputConfig: { itemSlug, quantity: 1 } });
  assert.equal(isCatalystRefinementRecipe(recipe('refine_rare_spark', 'rare_spark')), true);
  assert.equal(isCatalystRefinementRecipe(recipe('refine_elite_prism', 'elite_prism')), true);
  assert.equal(isCatalystRefinementRecipe(recipe('refine_solar_relic', 'solar_relic')), true);
  assert.equal(isCatalystRefinementRecipe(recipe('bound_ink_ingot', 'bound_ink_ingot')), false);
  assert.equal(isCatalystRefinementRecipe({ category: 'quick_craft', outputConfig: { itemSlug: 'rare_spark' } }), false);
  const granted = { itemSlug: 'elite_prism', name: 'Elite Prism', quantity: 1, balanceAfter: 3 };
  assert.deepEqual(getForgeGrantedItem({ grantedItem: granted }), granted);
  assert.deepEqual(getForgeGrantedItem({ job: { outputPayload: { grantedItem: granted } } }), granted);
  assert.equal(getForgeGrantedItem({ card: { id: 1 } }), null);
  for (const slug of ['rare_spark', 'elite_prism', 'solar_relic', 'bound_ink_ingot', 'arcane_lexicon_seal']) {
    assert.notEqual(itemArt.getSatchelIconUri(slug), itemArt.getSatchelIconUri('ink_dust'), `${slug} has its own icon`);
  }
  const bench = read('src/components/Satchel/ForgeBench.tsx');
  assert.match(bench, /publishSatchelSnapshot\(result\?\.satchel\)/);
  // the request ID lives in the pending-grant store, not the bench
  assert.doesNotMatch(bench, /pendingRequestRef/);
  assert.match(bench, /claimForgeRequest\(\{/);
  assert.match(bench, /CATALYST REFINEMENT/);
});

test('a returned Satchel snapshot reaches an open Satchel; malformed ones are ignored', () => {
  const seen: any[] = [];
  const off = subscribeSatchelSnapshot((s) => seen.push(s));
  assert.equal(publishSatchelSnapshot({ items: [{ itemSlug: 'rare_spark' }] }), true);
  assert.equal(publishSatchelSnapshot(null), false);
  assert.equal(publishSatchelSnapshot({ items: 'no' }), false);
  off();
  publishSatchelSnapshot({ items: [] });
  assert.equal(seen.length, 1);
});

test('"Found in" shows both Distilling and Forge sources without truncation', () => {
  const { MaterialFacts } = compile('src/components/Satchel/MaterialRecipeInspector.tsx', {
    react: React,
    '@emotion/css': { css, cx: (...a: any[]) => a.filter(Boolean).join(' ') },
    '~/components/Icon': esm(() => null),
    '~/helpers/stringHelpers': { addCommasToNumber: String },
    './itemArt': itemArt,
    './recipeProgress': new Proxy({}, { get: () => () => ({}) })
  });
  const html = renderToStaticMarkup(
    React.createElement(MaterialFacts, {
      hideDisenchant: true,
      dropSources: [
        { key: 'ai_card_distill', label: 'Distilling', detail: 'Distill Elite or Legendary AI Cards' },
        { key: 'forge', label: 'Crafted in Forge Bench', detail: '7 Rare Spark + 1 Bound Ink Ingot' }
      ]
    })
  );
  assert.match(html, /<strong>Distilling<\/strong> · Distill Elite or Legendary AI Cards/);
  assert.match(html, /<strong>Crafted in Forge Bench<\/strong> · 7 Rare Spark \+ 1 Bound Ink Ingot/);
  assert.doesNotMatch(read('src/components/Satchel/MaterialRecipeInspector.tsx').match(/const factsCls = css`[\s\S]*?`;/)![0], /text-overflow: ellipsis/);
});

// Pillar 3 · Hottest Today -----------------------------------------------------

test('native slots lead with the live activity line and up to three participants; the creator is a caption', () => {
  const pulse = getSpotlightPulse({
    contentType: 'build',
    activityLine: '14 played today · Alice, Bob +12',
    signalLabel: 'Popular app',
    uploader: { id: 9, username: 'JetLagTheGame' },
    recentActors: [
      { id: 1, username: 'Alice', profilePicUrl: '/pics/a.png' },
      { id: 2, username: 'Bob' },
      { id: 2, username: 'Bob' },
      { id: 0, username: 'ghost' },
      { id: 3, username: 'Cy' },
      { id: 4, username: 'Dee' }
    ]
  });
  assert.equal(pulse.line, '14 played today · Alice, Bob +12');
  assert.deepEqual(pulse.actors.map((a) => a.username), ['Alice', 'Bob', 'Cy']);
  assert.equal(pulse.creatorIsCaption, true);
  assert.equal(pulse.creator, 'JetLagTheGame');
  // older payload: activityLine missing → signalLabel; no actors → no stack
  const plain = getSpotlightPulse({ contentType: 'subject', signalLabel: 'Spark Lv.2 · 6 replies today', uploader: { username: 'mikey' } });
  assert.equal(plain.line, 'Spark Lv.2 · 6 replies today');
  assert.deepEqual(plain.actors, []);
  // a moment's own actor leads; no "by" caption
  const moment = getSpotlightPulse({ contentType: 'moment', activityLine: 'ignored', signalLabel: 'Big Donor', uploader: { username: 'Kim' } });
  assert.equal(moment.line, 'Big Donor');
  assert.equal(moment.creatorIsCaption, false);
  assert.equal(spotlightAvatarSrc('/pics/a.png', 'https://cdn.test'), 'https://cdn.test/pics/a.png');
  assert.equal(spotlightAvatarSrc('https://x.test/a.png', 'https://cdn.test'), 'https://x.test/a.png');
  assert.equal(spotlightAvatarSrc(null, 'https://cdn.test'), '');
});

test('milestone moments get their badge and their own grouped rows', () => {
  const item = {
    id: 50,
    contentType: 'moment',
    category: 'milestone',
    badgeLabel: 'Big Donor',
    groupHighlightCount: 3,
    extraHighlights: [
      { id: 51, contentType: 'moment', title: 'Passed the Grammar mission', signalLabel: 'Mission', path: '/missions/grammar?moment=51', timeStamp: 1, uploaderUsername: 'Ana' },
      { id: 52, contentType: 'moment', title: 'Subject Spark Lv.3', signalLabel: 'Spark', path: '/subjects/9', timeStamp: 1, uploaderUsername: 'Ben' }
    ]
  };
  assert.equal(isMilestoneSpotlight(item), true);
  assert.equal(isMilestoneSpotlight({ contentType: 'moment', category: 'ai_card' }), false);
  assert.equal(milestoneBadgeLabel(item), 'Big Donor');
  assert.equal(milestoneBadgeLabel({}), 'Milestone');
  assert.deepEqual(getSpotlightExtraHighlights(item as any).map((h) => h.path), ['/missions/grammar?moment=51', '/subjects/9']);

  const source = read('src/containers/Home/Stories/Featured/Spotlight.tsx');
  assert.match(source, /if \(isMilestoneSpotlight\(item\)\) \{\s*return \[milestoneBadgeLabel\(item\), BADGES\.milestone\[1\]\];/);
  assert.match(source, /data-tone=\{isMilestone \? 'milestone' : undefined\}/);
  assert.match(source, /const groupHeader = isMilestone \? 'More milestones'/);
  assert.match(source, /<ActorStack actors=\{pulse\.actors\} \/>/);
  assert.match(source, /by \{uploaderName\}/);
  // the meta row stays one line: every text piece ellipsizes
  for (const cls of ['pulseLineClass', 'creatorCaptionClass']) {
    assert.match(source, new RegExp(`const ${cls} = css\`[\\s\\S]*?text-overflow: ellipsis;`));
  }
  assert.doesNotMatch(source, /border-left: [2-9]px/);
});

// Gate 2 regressions ------------------------------------------------------------

test('G2 P1: only an explicit, complete v2 preview can authorize a distill', () => {
  const magentaRare = preview([['rare_spark', 1], ['ink_dust', 45]], { colorLabel: 'Magenta', qualityLabel: 'Rare' });
  assert.equal(distillation.normalizeDistillationPreview(magentaRare)?.yieldVersion, 2);
  const topLevelOnly: any = { itemSlug: 'rare_spark', itemName: 'Rare Spark', quantity: 2, colorLabel: 'Magenta', qualityLabel: 'Rare' };
  const unversioned: any = { ...magentaRare };
  delete unversioned.yieldVersion;
  const noItems: any = { ...magentaRare };
  delete noItems.items;
  const cases: Array<[string, unknown]> = [
    ['top-level-only v1 promise of two Rare Sparks', topLevelOnly],
    ['top-level-only with version 2', { ...topLevelOnly, yieldVersion: 2 }],
    ['unversioned', unversioned],
    ['explicit v1', { ...magentaRare, yieldVersion: 1 }],
    ['explicit v3', { ...magentaRare, yieldVersion: 3 }],
    ['string version', { ...magentaRare, yieldVersion: '2' }],
    ['v2 without items', noItems],
    ['v2 with empty items', { ...magentaRare, items: [] }],
    ['v2 with an unknown item', { ...magentaRare, items: [...magentaRare.items, { itemSlug: 'mystery_goo', quantity: 1 }] }],
    ['v2 with a zero quantity', { ...magentaRare, items: [{ ...magentaRare.items[0], quantity: 0 }] }],
    ['v2 listing a material twice', { ...magentaRare, items: [magentaRare.items[0], magentaRare.items[0]] }]
  ];
  for (const [label, raw] of cases) {
    assert.equal(distillation.normalizeDistillationPreview(raw), null, label);
  }
  // the single-item fallback stays for settled grants only
  assert.deepEqual(distillation.getSettledDistillItems(topLevelOnly).map((i) => [i.itemSlug, i.quantity]), [['rare_spark', 2]]);
  // and the Menu shows no Distill button for an unversioned preview
  assert.equal(distillButton(mountMenu({ distillationYield: unversioned }).render()), undefined);
});

test('G2 P1/P2: the distill request ID outlives the menu; a 4xx ends it, a lost response keeps it', async () => {
  pending.resetPendingGrantRequestsForTest();
  const sent: any[] = [];
  const queued: any[] = [];
  const snapshots: any[] = [];
  let reply: any;
  const grant = loadDistillGrant({ queued, snapshots });
  const distillAICard = async (args: any) => {
    sent.push(args);
    if (reply.reject) throw reply.reject;
    return reply.result;
  };
  const run = () => grant.runDistillGrant({ userId: 5, cardId: 61, distillAICard, onUpdateAICard: () => {} });

  reply = { reject: { status: 500, isTransportError: true } };
  await assert.rejects(run());
  assert.equal(pending.getPendingDistillRequest({ userId: 5, cardId: 61 })?.status, 'unresolved');
  reply = { reject: { status: 502 } };
  await assert.rejects(run());
  assert.equal(sent[1].clientRequestId, sent[0].clientRequestId, 'a 5xx may have settled: same ID');
  reply = { reject: { status: 409, code: 'DISTILL_YIELD_CHANGED' } };
  await assert.rejects(run());
  assert.equal(sent[2].clientRequestId, sent[0].clientRequestId);
  assert.equal(pending.getPendingDistillRequest({ userId: 5, cardId: 61 }), null, 'a definitive 409 ends the request');
  // another member (or another card) never shares the ID
  assert.equal(pending.getPendingDistillRequest({ userId: 6, cardId: 61 }), null);

  // the new confirmation is a new request; its replay reports current holdings
  reply = {
    result: {
      card: { id: 61, isBurned: 1, isDistilled: true },
      duplicate: true,
      yield: {
        ...preview([['rare_spark', 1], ['ink_dust', 45]]),
        items: [
          { itemSlug: 'rare_spark', itemName: 'Rare Spark', rarity: 'rare', iconKey: 'rare_spark', quantity: 1, newBalance: 9 },
          { itemSlug: 'ink_dust', itemName: 'Ink Dust', rarity: 'common', iconKey: 'ink_dust', quantity: 45, newBalance: 300 }
        ]
      },
      satchel: { items: [{ itemSlug: 'rare_spark', quantity: 2 }] }
    }
  };
  await run();
  assert.notEqual(sent[3].clientRequestId, sent[0].clientRequestId);
  const ritual = queued[0].ritual;
  assert.equal(ritual.source, 'grant');
  assert.deepEqual(ritual.items.map((i: any) => [i.itemSlug, i.newBalance, i.heldNow]), [['rare_spark', 9, 2], ['ink_dust', 300, 0]]);
  assert.equal(pending.getPendingDistillRequest({ userId: 5, cardId: 61 }), null);
});

test('G2 P2: a socket retirement keeps the owner retry path and reconciles with the original ID', async () => {
  pending.resetPendingGrantRequestsForTest();
  const sent: any[] = [];
  const queued: any[] = [];
  const snapshots: any[] = [];
  let reply: any = { reject: { status: 500, isTransportError: true } };
  const distillAICard = async (args: any) => {
    sent.push(args);
    if (reply.reject) throw reply.reject;
    return reply.result;
  };
  const grant = loadDistillGrant({ queued, snapshots });
  // the owner's POST commits but its response is lost
  await assert.rejects(grant.runDistillGrant({ userId: 5, cardId: 71, distillAICard, onUpdateAICard: () => {} }));
  const originalId = sent[0].clientRequestId;

  // the burn_ai_card socket retires the card; the owner menu is gone
  const view = driver();
  const { DistilledCardPanel } = loadReveal({
    react: { ...React, ...view.hooks, default: { ...React, ...view.hooks }, useSyncExternalStore: (_s: any, get: any) => get() },
    '~/contexts': {
      useAppContext: (fn: any) => fn({ requestHelpers: { distillAICard } }),
      useChatContext: (fn: any) => fn({ actions: { onUpdateAICard: () => {} } }),
      useKeyContext: (fn: any) => fn({ myState: { userId: 5 } })
    },
    '~/helpers/aiCardDistillGrant': grant
  });
  const presentation = buildDistillRitual(distillation.getAICardDistillationYield({ level: 1, quality: 'common' })!.items, 'presentation');
  reply = { reject: { status: 503 } };
  let tree = view.render(() => DistilledCardPanel({ cardId: 71, ritual: presentation }));
  await settle();
  tree = view.render(() => DistilledCardPanel({ cardId: 71, ritual: presentation }));
  assert.equal(sent[1].clientRequestId, originalId, 'reconcile replays the original request');
  assert.equal(tree.props.reconcileState, 'failed');
  assert.equal(sent.length, 2, 'no automatic retry loop');

  reply = {
    result: {
      card: { id: 71, isBurned: 1, isDistilled: true },
      duplicate: true,
      yield: { itemSlug: 'ink_dust', itemName: 'Ink Dust', rarity: 'common', iconKey: 'ink_dust', quantity: 3, newBalance: 40 },
      satchel: { items: [{ itemSlug: 'ink_dust', quantity: 12 }] }
    }
  };
  await tree.props.onRetryReconcile();
  await settle();
  assert.equal(sent[2].clientRequestId, originalId);
  assert.equal(queued[0].ritual.source, 'grant');
  assert.deepEqual(snapshots[0], { items: [{ itemSlug: 'ink_dust', quantity: 12 }] });
  assert.equal(pending.getPendingDistillRequest({ userId: 5, cardId: 71 }), null);
});

test('G2 P2: a late receipt after the retirement animation swaps the ritual without replaying it', () => {
  const timers: Array<() => void> = [];
  const updates: any[] = [];
  const realSetTimeout = globalThis.setTimeout;
  (globalThis as any).setTimeout = (fn: () => void) => (timers.push(fn), 0);
  try {
    const card = { id: 903, level: 1, quality: 'common', isBurned: 1, isDistilled: true } as any;
    queueCanonicalAICardBurnTransition({ cardId: 903, card, onUpdateAICard: (u) => updates.push(u) });
    timers.splice(0).forEach((fn) => fn());
    const receipt = buildDistillRitual(distillation.getSettledDistillItems({ itemSlug: 'ink_dust', quantity: 3, newBalance: 7 }), 'grant');
    queueCanonicalAICardBurnTransition({ cardId: 903, card, onUpdateAICard: (u) => updates.push(u), ritual: receipt });
    const last = updates[updates.length - 1].newState;
    assert.equal(last.lastRitualResult, receipt);
    assert.equal(last.isBurning, false);
    assert.equal(timers.length, 0, 'no second animation');
  } finally {
    globalThis.setTimeout = realSetTimeout;
  }
});

test('G2 P2: a failed reload after DISTILL_YIELD_CHANGED keeps the rejected preview unconfirmable', async () => {
  const menu = mountMenu({ distillationYield: preview([['rare_spark', 1], ['ink_dust', 45]], { colorLabel: 'Magenta', qualityLabel: 'Rare' }) });
  let tree = menu.render();
  distillButton(tree).props.onClick();
  tree = menu.render();
  menu.setRefreshOk(false);
  menu.setResult({ reject: { status: 409, code: 'DISTILL_YIELD_CHANGED' } });
  await confirmModal(tree).props.onConfirm();
  await settle();
  tree = menu.render();
  let modal = confirmModal(tree);
  assert.equal(modal.props.disabled, true, 'the old quantities cannot be confirmed');
  let html = markup(modal.props.description);
  assert.doesNotMatch(html, /\+45 Ink Dust/);
  assert.match(html, /Couldn’t load the current amounts/);
  assert.doesNotMatch(markup(tree), /<b>1 Rare Spark \+ 45 Ink Dust<\/b>/, 'the menu hint hides the stale amounts too');
  // a direct confirm is refused as well
  await modal.props.onConfirm();
  assert.equal(menu.calls.distill, 1);

  menu.setRefreshOk(true);
  const retry = buttons(modal.props.description).find((b: any) => markup(b).includes('Retry'));
  await retry.props.onClick();
  await settle();
  modal = confirmModal(menu.render());
  assert.equal(modal.props.disabled, false);
  html = markup(modal.props.description);
  assert.match(html, /\+45 Ink Dust/);
  assert.equal(menu.calls.refresh, 2);
});

test('G2 P2/P2: the reveal is a personal receipt only for this member’s grant, with current holdings', () => {
  const { default: Reveal } = loadReveal();
  const items = distillation.getAICardDistillationYield({ level: 1, quality: 'common' })!.items;
  const spectator = renderToStaticMarkup(React.createElement(Reveal, { ritual: buildDistillRitual(items, 'presentation') }));
  assert.doesNotMatch(spectator, /your Satchel/);
  assert.doesNotMatch(spectator, /held/);
  assert.match(spectator, /\+3 Ink Dust/);
  const legacy = renderToStaticMarkup(React.createElement(Reveal, { ritual: { kind: 'distill', essenceSlug: 'ink_dust', essenceName: 'Ink Dust', quantity: 3, iconKey: 'ink_dust' } }));
  assert.doesNotMatch(legacy, /your Satchel/, 'a ritual without a source is never a receipt');

  const replay = buildDistillRitual(
    distillation.withCurrentHoldings(
      distillation.getSettledDistillItems({ itemSlug: 'ink_dust', quantity: 3, newBalance: 40 }),
      { items: [{ itemSlug: 'ink_dust', quantity: 12 }] }
    ),
    'grant'
  );
  const receipt = renderToStaticMarkup(React.createElement(Reveal, { ritual: replay }));
  assert.match(receipt, /Distilled into your Satchel/);
  assert.match(receipt, /12 held/);
  assert.doesNotMatch(receipt, /40/, 'the historical balance is never shown as held');
});

test('G2 P2: compact market details give a distilled card its own presentation, never Burn XP', () => {
  const Details = compile('src/components/AICardMarketDetails.tsx', {
    react: React,
    '@emotion/css': { css },
    '~/components/Icon': esm(() => null),
    '~/components/Texts/UsernameText': esm(({ user }: any) => React.createElement('span', null, user?.username)),
    '~/constants/css': { Color: ColorStub, mobileMaxWidth: '600px' },
    '~/constants/defaultValues': { returnCardBurnXP: () => 356 },
    '~/helpers/stringHelpers': { addCommasToNumber: (n: any) => String(n) },
    '~/helpers/aiCardDistillation': distillation,
    '~/theme/hooks/useRoleColor': { useRoleColor: () => ({ colorKey: 'logoGreen' }) },
    '~/types': {}
  }).default;
  const owner = { id: 2, username: 'kim' };
  const distilled = renderToStaticMarkup(React.createElement(Details, { card: { id: 1, level: 1, quality: 'common', isBurned: true, isDistilled: true, owner } }));
  assert.doesNotMatch(distilled, /XP earned|356/);
  assert.match(distilled, /Distilled<\/b> into/);
  assert.match(distilled, /3 Ink Dust/);
  assert.match(distilled, /Distilled by/);
  const burned = renderToStaticMarkup(React.createElement(Details, { card: { id: 1, level: 1, quality: 'common', isBurned: true, owner } }));
  assert.match(burned, /XP earned/);
  assert.match(burned, /Burned by/);
});

test('G2 P1/P2: a lost Forge craft replays its original ID after a remount, even when no longer craftable', async () => {
  pending.resetPendingGrantRequestsForTest();
  const sent: any[] = [];
  let reply: any;
  const recipe = (craftable: boolean) => ({
    slug: 'refine_rare_spark',
    name: 'Rare Spark',
    description: 'Refine',
    category: 'catalyst_transmute',
    outputType: 'satchel_item',
    outputConfig: { itemSlug: 'rare_spark', quantity: 1 },
    outputItemMeta: { itemSlug: 'rare_spark', name: 'Rare Spark', rarity: 'rare', iconKey: 'rare_spark' },
    ingredientsDetailed: [],
    craftable,
    blockedReason: craftable ? null : 'Not enough Parchment Essence'
  });
  const state = (craftable: boolean) => ({ recipes: [recipe(craftable)], recentJobs: [], satchel: { items: [] }, conqueredWords: [] });
  function mountForge(forgeState: any) {
    const view = driver();
    const Forge = compile('src/components/Satchel/ForgeBench.tsx', {
      '~/helpers/analytics': { trackEvent: () => {} },
      react: { ...React, ...view.hooks, default: { ...React, ...view.hooks }, useSyncExternalStore: (_s: any, get: any) => get() },
      '@emotion/css': { css, cx: (...names: any[]) => names.filter(Boolean).join(' ') },
      '~/components/AICard': esm(Stub('aicard')),
      '~/components/Icon': esm(({ icon }: any) => React.createElement('i', { 'data-icon': icon })),
      '~/contexts': {
        useAppContext: (fn: any) =>
          fn({
            requestHelpers: {
              forgeRecipe: async (args: any) => {
                sent.push(args);
                if (reply.reject) throw reply.reject;
                return reply.result;
              }
            }
          }),
        useKeyContext: (fn: any) => fn({ myState: { userId: 9 } })
      },
      '~/helpers/aiCardDistillation': distillation,
      './itemArt': itemArt,
      './DirectorStampPicker': esm(Stub('stamps')),
      './directorStamps': directorStamps,
      './materialGuidance': materialGuidance,
      './forgeRefundNotice': forgeRefundNotice,
      './useRevealOnChange': { useRevealOnChange: () => {} },
      './forgeTelemetry': { reportForgeNoAnswer: () => {}, reportForgeOpened: () => {}, reportNothingToForge: () => {}, reportStampSet: () => {} },
      '~/helpers/satchelSnapshot': { publishSatchelSnapshot: () => true },
      '~/helpers/pendingGrantRequests': pending,
      './forgeRefinement': { getForgeGrantedItem, isCatalystRefinementRecipe }
    }).default;
    return () => view.render(() => Forge({ forgeState, onForged: async () => {} }));
  }
  const cta = (tree: any) =>
    nodes(tree, (n: any) => n.type === 'button' && /Craft Rare Spark|Retry last craft|Crafting/.test(markup(n.props.children)))[0];

  let render = mountForge(state(true));
  reply = { reject: { status: 500, isTransportError: true, message: 'Network Error' } };
  await cta(render()).props.onClick();
  await settle();
  // the recovery GET failed, the bench unmounted; Retry remounts it, and the
  // lost craft already spent the only set of ingredients
  render = mountForge(state(false));
  let tree = render();
  const button = cta(tree);
  assert.equal(button.props.disabled, false, 'same-ID replay stays available');
  assert.match(markup(button.props.children), /Retry last craft/);
  assert.match(markup(tree), /didn&#x27;t confirm|didn’t confirm|didn't confirm/);

  reply = {
    result: {
      duplicate: true,
      grantedItem: { itemSlug: 'rare_spark', name: 'Rare Spark', quantity: 1, balanceAfter: 4 },
      satchel: { items: [{ itemSlug: 'rare_spark', quantity: 1 }] }
    }
  };
  await button.props.onClick();
  await settle();
  assert.equal(sent.length, 2);
  assert.equal(sent[1].clientRequestId, sent[0].clientRequestId);
  tree = render();
  assert.match(markup(tree), /Now in your Satchel \(1 held\)/, 'current holding, not the historical balanceAfter');
  assert.equal(cta(tree).props.disabled, true, 'settled: a new craft needs ingredients again');

  // with enough ingredients, a definite answer ends the request: next craft is new
  render = mountForge(state(true));
  reply = { reject: { status: 400, message: 'Not enough' } };
  await cta(render()).props.onClick();
  await settle();
  reply = { result: { grantedItem: { itemSlug: 'rare_spark', name: 'Rare Spark', quantity: 1, balanceAfter: 2 }, satchel: { items: [] } } };
  await cta(render()).props.onClick();
  await settle();
  assert.notEqual(sent[3].clientRequestId, sent[2].clientRequestId);
});

test('G2 P2: a settlement snapshot retires every Satchel read that started before it', () => {
  const { createSatchelReadSequence } = compile('src/components/Satchel/satchelReadSequence.ts', {});
  const sequence = createSatchelReadSequence();
  const initialLoad = sequence.beginRead();
  assert.deepEqual(sequence.noteSnapshot(), { readWasInFlight: true });
  assert.equal(initialLoad.isCurrent(), false, 'the pre-grant initial load cannot land');
  initialLoad.end();
  const replacement = sequence.beginRead();
  assert.equal(replacement.isCurrent(), true);
  replacement.end();
  assert.deepEqual(sequence.noteSnapshot(), { readWasInFlight: false });

  // The Satchel's data lives in the workspace that the page and the window share.
  const modal = read('src/components/Satchel/TwinkleTradeWorkspace.tsx');
  assert.match(modal, /return subscribeSatchelSnapshot\(applySatchelSnapshot\);/);
  assert.match(modal, /const handleSatchelSnapshot = applySatchelSnapshot;/);
  assert.match(modal, /const read = readSequence\.beginRead\(\);[\s\S]*?if \(!read\.isCurrent\(\)\) return;\s*setData\(payload\);/);
  assert.match(modal, /readSequence\.noteSnapshot\(\);[\s\S]*?if \(readWasInFlight \|\| !hasData\) void refresh\(\);/);
});

test('G2 P3: the activity line is strictly activityLine ?? signalLabel, and broken photos fall back', () => {
  const base = { contentType: 'build', signalLabel: '12 plays today', uploader: { username: 'mina' } };
  assert.equal(getSpotlightPulse({ ...base, activityLine: '' }).line, '');
  assert.equal(getSpotlightPulse({ ...base, activityLine: null }).line, '12 plays today');
  assert.equal(getSpotlightPulse({ ...base }).line, '12 plays today');
  assert.equal(getSpotlightPulse({ ...base, activityLine: ' 3 members played ' }).line, '3 members played');
  const spotlight = read('src/containers/Home/Stories/Featured/Spotlight.tsx');
  assert.match(spotlight, /function ActorAvatar[\s\S]*?if \(!src \|\| failedSrc === src\) return <>\{actor\.username\.charAt\(0\)\}<\/>;[\s\S]*?onError=\{\(\) => setFailedSrc\(src\)\}/);
  assert.match(spotlight, /<ActorAvatar actor=\{actor\} \/>/);
});
