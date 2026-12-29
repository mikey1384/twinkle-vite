import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  TWINKLE_GUIDE_TARGET_LABELS,
  collectSafeScreenContext,
  findGuideSpotlightTargetElement,
  friendlyTwinklePageName,
  isGuideTargetElementCurrent,
  isTwinkleGuideTarget,
  sanitizeSafeScreenContextPath,
  sanitizeSafeTwinkleRoute
} from '../src/helpers/guideSpotlight';
import {
  GUIDE_TOUR_MAX_STEPS,
  advanceGuideTour,
  aiCardsQueryWithout,
  createGuideTourState,
  guideTourNavigationFor,
  guideTourNavigationReplaces,
  guideTourPrimaryLabel,
  guideTourRouteDecision,
  guideTourRouteKey,
  guideTourStepLabel,
  isSameGuideTourRoute,
  normalizeGuideTourSteps,
  parseAICardsTourQuery,
  safeGuideTourResultPath
} from '../src/helpers/guideTour';

const here = dirname(fileURLToPath(import.meta.url));
const read = (path: string) => readFileSync(join(here, '../src', path), 'utf8');

const NEW_TARGETS = {
  'ai-cards-my-cards': 'My cards',
  'ai-cards-saved': 'Saved',
  'satchel-entry': 'Satchel & Forge',
  'forge-recipes': 'The Forge',
  'satchel-materials': 'Satchel',
  'auction-house-tab': 'Auction House'
} as const;

const DISTILL_TOUR = [
  {
    target: 'ai-cards-my-cards',
    caption: 'Open **My cards** and pick a card to see its Distill yield.',
    navigateTo: '/ai-cards?mine=1'
  },
  {
    target: 'satchel-materials',
    caption: 'Distilled Ink Dust and Essences land in your Satchel.',
    navigateTo: '/ai-cards?panel=satchel'
  },
  {
    target: 'forge-recipes',
    caption: 'The Forge shows everything you can craft from them.',
    navigateTo: '/ai-cards?panel=forge'
  },
  {
    target: 'auction-house-tab',
    caption: 'Buy or sell materials on the Auction House.',
    navigateTo: '/ai-cards?panel=auction-house'
  }
];

test('the AI Cards / Satchel / Forge / Auction House targets are allowlisted with exact labels', () => {
  for (const [id, label] of Object.entries(NEW_TARGETS)) {
    assert.equal(isTwinkleGuideTarget(id), true, id);
    assert.equal(
      TWINKLE_GUIDE_TARGET_LABELS[id as keyof typeof NEW_TARGETS],
      label
    );
  }
  assert.equal(isTwinkleGuideTarget('forge-recipes"] , body'), false);
});

test('/ai-cards allows the private Saved view separately from mine and trade panels', () => {
  assert.equal(sanitizeSafeTwinkleRoute('/ai-cards'), '/ai-cards');
  for (const panel of ['forge', 'satchel', 'auction-house']) {
    assert.equal(
      sanitizeSafeTwinkleRoute(`/ai-cards?panel=${panel}`),
      `/ai-cards?panel=${panel}`
    );
  }
  assert.equal(sanitizeSafeTwinkleRoute('/ai-cards?mine=1'), '/ai-cards?mine=1');
  assert.equal(sanitizeSafeTwinkleRoute('/ai-cards?saved=1'), '/ai-cards?saved=1');
  assert.equal(isSameGuideTourRoute('/ai-cards?saved=1', '/ai-cards'), false);
  assert.equal(safeGuideTourResultPath('/ai-cards?saved=1&cardId=42'), '/ai-cards?saved=1');
  // Rebuilt in one stable order (mirrors twinkle-api).
  assert.equal(
    sanitizeSafeTwinkleRoute('/ai-cards?panel=forge&mine=1'),
    '/ai-cards?mine=1&panel=forge'
  );
  for (const bad of [
    '/ai-cards?panel=admin',
    '/ai-cards?panel=Forge',
    '/ai-cards?panel=',
    '/ai-cards?mine=0',
    '/ai-cards?saved=0',
    '/ai-cards?saved=1&saved=1',
    '/ai-cards?saved=1&panel=forge',
    '/ai-cards?saved=1&mine=1',
    '/ai-cards?mine=true',
    '/ai-cards?panel=forge&panel=satchel',
    '/ai-cards?mine=1&mine=1',
    '/ai-cards?panel=forge&cardId=5',
    '/ai-cards?search[owner]=someone',
    '/ai-cards?redirect=//evil.com',
    '/ai-cards?panel=forge#x'
  ]) {
    assert.equal(sanitizeSafeTwinkleRoute(bad), null, bad);
  }
  assert.equal(friendlyTwinklePageName('/ai-cards?panel=forge'), 'The Forge');
  assert.equal(friendlyTwinklePageName('/ai-cards?mine=1'), 'My AI Cards');
});

test('screen context never leaks AI Cards search filters such as owner names', () => {
  // Same as twinkle-api: filtered AI Cards is not an allowlisted route, so no
  // path (and no owner name) is reported at all.
  assert.equal(sanitizeSafeScreenContextPath('/ai-cards/?search[owner]=kid123'), null);
  assert.equal(
    sanitizeSafeScreenContextPath('/ai-cards', '?search[owner]=kid123&panel=forge'),
    null
  );
  assert.equal(
    sanitizeSafeScreenContextPath('/ai-cards?panel=satchel'),
    '/ai-cards?panel=satchel'
  );
  const ctx = collectSafeScreenContext(
    { pathname: '/ai-cards/', search: '?search[owner]=kid123' },
    { querySelectorAll: () => [] }
  );
  assert.equal(ctx, null);
});

// Every shape of path the browser can report, compared against twinkle-api's
// sanitizer (the server re-sanitizes whatever the website sends).
const SCREEN_CONTEXT_CORPUS = [
  '/',
  '/explore',
  '/ai-cards',
  '/ai-cards/',
  '/ai-cards?panel=forge',
  '/ai-cards?panel=satchel',
  '/ai-cards?panel=auction-house',
  '/ai-cards?mine=1',
  '/ai-cards?saved=1',
  '/ai-cards?saved=1&mine=1',
  '/ai-cards?saved=1&panel=satchel',
  '/ai-cards?saved=1&cardId=42',
  '/ai-cards?panel=forge&mine=1',
  '/ai-cards/?panel=forge',
  '/ai-cards/?search[owner]=kid123',
  '/ai-cards?search[owner]=kid123&panel=forge',
  '/ai-cards?search[word]=R%26D',
  '/ai-cards?panel=admin',
  '/ai-cards?panel=forge&panel=satchel',
  '/ai-cards?cardId=5',
  '/ai-cards?panel=forge#x',
  '/arena',
  '/arena?mode=train&tool=ai-story',
  '/arena?mode=train&tool=ai-story&utm=1',
  '/arena?foo=1',
  '/daily-reflection?mode=pictures',
  '/daily-reflection?mode=pictures&z=1',
  '/daily-reflection?mode=bad',
  '/chat/123',
  '/build/55',
  '/app/12?appAddress=find',
  '/users/kid123',
  '/videos/12',
  '/settings',
  '/settings?tab=x',
  '/missions/abc',
  '/management',
  '/parent',
  '//evil.com',
  '/a/../b',
  '/ai-cards?x=%00'
];

test('guideSpotlight.ts screen-context normalization matches the expected server results', () => {
  const expected: Record<string, string | null> = {
    '/ai-cards': '/ai-cards',
    '/ai-cards/': null,
    '/ai-cards?panel=forge&mine=1': '/ai-cards?mine=1&panel=forge',
    '/ai-cards/?panel=forge': null,
    '/ai-cards/?search[owner]=kid123': null,
    '/ai-cards?search[owner]=kid123&panel=forge': null,
    '/ai-cards?search[word]=R%26D': null,
    '/arena?mode=train&tool=ai-story&utm=1': '/arena?mode=train&tool=ai-story',
    '/users/kid123': '/users',
    '/settings?tab=x': '/settings',
    '/management': null
  };
  for (const [path, result] of Object.entries(expected)) {
    assert.equal(sanitizeSafeScreenContextPath(path), result, path);
  }
});

const API_GUIDE_TARGETS = join(
  here,
  '../../twinkle-api/helpers/ai/websiteAgent/guideTargets.ts'
);

test(
  'guideSpotlight.ts and twinkle-api guideTargets.ts agree on screen-context normalization',
  { skip: !existsSync(API_GUIDE_TARGETS) && 'twinkle-api checkout not beside twinkle-vite' },
  async () => {
    const api = await import(pathToFileURL(API_GUIDE_TARGETS).href);
    for (const raw of SCREEN_CONTEXT_CORPUS) {
      assert.equal(
        sanitizeSafeScreenContextPath(raw),
        api.sanitizeSafeScreenContextPath(raw),
        raw
      );
      // Split the way the website reads it (location.pathname + search).
      const queryStart = raw.indexOf('?');
      if (queryStart !== -1) {
        assert.equal(
          sanitizeSafeScreenContextPath(raw.slice(0, queryStart), raw.slice(queryStart)),
          api.sanitizeSafeScreenContextPath(raw),
          `${raw} (split)`
        );
      }
      assert.equal(sanitizeSafeTwinkleRoute(raw), api.sanitizeSafeTwinkleRoute(raw), raw);
    }
  }
);

test('normalizeGuideTourSteps validates every step and rejects unsafe payloads', () => {
  const steps = normalizeGuideTourSteps(DISTILL_TOUR);
  assert.ok(steps);
  assert.equal(steps.length, 4);
  assert.equal(steps[0].navigateTo, '/ai-cards?mine=1');
  // Not a tour: missing, single step (single-step spotlight_ui path), too many.
  assert.equal(normalizeGuideTourSteps(undefined), null);
  assert.equal(normalizeGuideTourSteps([DISTILL_TOUR[0]]), null);
  assert.equal(
    normalizeGuideTourSteps(
      Array.from({ length: GUIDE_TOUR_MAX_STEPS + 1 }, () => DISTILL_TOUR[0])
    ),
    null
  );
  // Any bad step rejects the whole tour.
  assert.equal(
    normalizeGuideTourSteps([DISTILL_TOUR[0], { target: '#root', caption: 'x' }]),
    null
  );
  assert.equal(
    normalizeGuideTourSteps([
      DISTILL_TOUR[0],
      { target: 'forge-recipes', caption: 'x', navigateTo: '//evil.com' }
    ]),
    null
  );
  assert.equal(
    normalizeGuideTourSteps([DISTILL_TOUR[0], { target: 'forge-recipes', caption: '  ' }]),
    null
  );
  // A step without navigateTo stays on whatever page the tour is on.
  const local = normalizeGuideTourSteps([
    DISTILL_TOUR[2],
    { target: 'auction-house-tab', caption: 'Right next door.\n\u0007' }
  ]);
  assert.ok(local);
  assert.equal(local[1].navigateTo, undefined);
  assert.equal(local[1].caption, 'Right next door.');
});

test('tour advances 0 -> 1 -> 2, Back -> 1, Next -> 2 -> 3, Done', () => {
  const steps = normalizeGuideTourSteps(DISTILL_TOUR)!;
  let state = createGuideTourState(steps);
  assert.equal(guideTourStepLabel(state), 'Step 1 of 4');
  assert.equal(guideTourPrimaryLabel(state), 'Next →');
  // Back on the first step stays put.
  assert.equal(advanceGuideTour(state, 'back'), state);
  state = advanceGuideTour(state, 'next');
  assert.equal(state.index, 1);
  state = advanceGuideTour(state, 'next');
  assert.equal(state.index, 2);
  state = advanceGuideTour(state, 'back');
  assert.equal(state.index, 1);
  assert.equal(guideTourStepLabel(state), 'Step 2 of 4');
  state = advanceGuideTour(state, 'next');
  state = advanceGuideTour(state, 'next');
  assert.equal(state.index, 3);
  assert.equal(guideTourPrimaryLabel(state), 'Done');
  state = advanceGuideTour(state, 'next');
  assert.equal(state.done, true);
  // Finished tours ignore further input.
  assert.equal(advanceGuideTour(state, 'back'), state);
  // × / Esc closes from any step.
  const closed = advanceGuideTour(
    advanceGuideTour(createGuideTourState(steps), 'next'),
    'close'
  );
  assert.equal(closed.done, true);
});

test("the tour's own moves never end it: arriving at the expected stop stays", () => {
  const steps = normalizeGuideTourSteps(DISTILL_TOUR)!;
  const decide = (expectedRoute: string, route: string, started = true, index = 0) =>
    guideTourRouteDecision({ steps, index, expectedRoute, route, started });
  assert.deepEqual(decide('/ai-cards?panel=forge', '/ai-cards?panel=forge'), { kind: 'stay' });
  // Trailing slash and param order are the same stop.
  assert.deepEqual(decide('/ai-cards?panel=forge', '/ai-cards/?panel=forge'), { kind: 'stay' });
  // /ai-cards rewrites ?mine=1 into the member's owner filter on load.
  assert.deepEqual(
    decide('/ai-cards?mine=1', '/ai-cards/?search[owner]=kid123', false),
    { kind: 'stay' }
  );
  // Opening a card inside a step is looking around, not leaving the stop.
  assert.deepEqual(decide('/ai-cards?panel=forge', '/ai-cards?panel=forge&cardId=3'), {
    kind: 'stay'
  });
  const [mine, satchel] = steps;
  assert.equal(guideTourNavigationFor(satchel, '/ai-cards?mine=1'), '/ai-cards?panel=satchel');
  assert.equal(guideTourNavigationFor(satchel, '/ai-cards/?panel=satchel'), null);
  assert.equal(guideTourNavigationFor(mine, '/ai-cards?mine=1'), null);
  assert.equal(guideTourNavigationFor(mine, '/ai-cards?search[owner]=kid123'), null);
  assert.equal(
    guideTourNavigationFor({ target: 'forge-recipes', caption: 'x' }, '/'),
    null
  );
  assert.equal(
    guideTourRouteKey('/ai-cards/?search[word]=x&panel=forge&mine=1'),
    '/ai-cards?mine=1&panel=forge'
  );
  assert.equal(isSameGuideTourRoute('/ai-cards?panel=forge', '/ai-cards?panel=satchel'), false);
});

test('Build and AI Prompts opening on the last tab is still the same stop; a project is not', () => {
  for (const path of ['/build/my', '/build/team', '/build/community/recent', '/build/open-source/leaderboard']) {
    assert.equal(isSameGuideTourRoute('/build', path), true, path);
  }
  assert.equal(isSameGuideTourRoute('/prompts', '/prompts/community/recent'), true);
  for (const path of ['/build/884', '/build/new', '/build/myth', '/prompts']) {
    assert.equal(isSameGuideTourRoute('/build', path), false, path);
  }
});

test('navigating to an unrelated route while a step waits for its target cancels the tour', () => {
  const steps = normalizeGuideTourSteps(DISTILL_TOUR)!;
  // Step 1's initial wait (not started yet): any other route ends it, even
  // another stop of the same tour.
  for (const route of ['/explore', '/ai-cards', '/ai-cards?panel=forge', '/chat/5']) {
    assert.deepEqual(
      guideTourRouteDecision({
        steps,
        index: 0,
        expectedRoute: '/ai-cards?mine=1',
        route,
        started: false
      }),
      { kind: 'end' },
      route
    );
  }
  // A later step waiting for its anchor: an unrelated page ends it too.
  assert.deepEqual(
    guideTourRouteDecision({
      steps,
      index: 2,
      expectedRoute: '/ai-cards?panel=forge',
      route: '/explore',
      started: true
    }),
    { kind: 'end' }
  );
});

test('a query-only change (browser Back ?panel=forge -> ?panel=satchel, closing the modal) is detected', () => {
  const steps = normalizeGuideTourSteps(DISTILL_TOUR)!;
  // Back from the Forge stop to the Satchel stop jumps the tour to that step.
  assert.deepEqual(
    guideTourRouteDecision({
      steps,
      index: 2,
      expectedRoute: '/ai-cards?panel=forge',
      route: '/ai-cards?panel=satchel',
      started: true
    }),
    { kind: 'jump', index: 1 }
  );
  // Closing SatchelModal drops ?panel: no stop is plain /ai-cards, so it ends.
  assert.deepEqual(
    guideTourRouteDecision({
      steps,
      index: 2,
      expectedRoute: '/ai-cards?panel=forge',
      route: '/ai-cards',
      started: true
    }),
    { kind: 'end' }
  );
  // Satchel's "My cards" link (owner filter) lands on the My cards stop.
  assert.deepEqual(
    guideTourRouteDecision({
      steps,
      index: 1,
      expectedRoute: '/ai-cards?panel=satchel',
      route: '/ai-cards?search[owner]=kid123',
      started: true
    }),
    { kind: 'jump', index: 0 }
  );
  // Two stops on the same route: the nearest wins, the earlier on a tie.
  const twin = normalizeGuideTourSteps([
    { target: 'satchel-entry', caption: 'a', navigateTo: '/ai-cards?panel=forge' },
    { target: 'satchel-materials', caption: 'b', navigateTo: '/ai-cards?panel=satchel' },
    { target: 'forge-recipes', caption: 'c', navigateTo: '/ai-cards?panel=forge' }
  ])!;
  assert.deepEqual(
    guideTourRouteDecision({
      steps: twin,
      index: 1,
      expectedRoute: '/ai-cards?panel=satchel',
      route: '/ai-cards?panel=forge',
      started: true
    }),
    { kind: 'jump', index: 0 }
  );
  // Moves between /ai-cards stops replace history; leaving the page pushes.
  assert.equal(guideTourNavigationReplaces('/ai-cards?panel=forge', '/ai-cards?panel=satchel'), true);
  assert.equal(guideTourNavigationReplaces('/ai-cards/?search[owner]=kid', '/ai-cards?panel=forge'), true);
  assert.equal(guideTourNavigationReplaces('/', '/ai-cards?panel=forge'), false);
  assert.equal(guideTourNavigationReplaces('/ai-cards?panel=forge', '/explore'), false);
});

test('losing data-twinkle-guide on a still-connected element clears the ring', () => {
  const element = (attr: string | null, isConnected = true) => ({
    isConnected,
    getAttribute: (name: string) => (name === 'data-twinkle-guide' ? attr : null)
  });
  assert.equal(isGuideTargetElementCurrent(element('forge-recipes'), 'forge-recipes'), true);
  // SatchelModal's Satchel pill keeps the button but drops the attribute.
  assert.equal(isGuideTargetElementCurrent(element(null), 'forge-recipes'), false);
  assert.equal(isGuideTargetElementCurrent(element('satchel-materials'), 'forge-recipes'), false);
  assert.equal(isGuideTargetElementCurrent(element('forge-recipes', false), 'forge-recipes'), false);
  assert.equal(isGuideTargetElementCurrent(null, 'forge-recipes'), false);
  // Ref spotlights (no guide target) only need to stay connected.
  assert.equal(isGuideTargetElementCurrent(element(null)), true);
  const source = read('containers/App/WebsiteAgentSpotlight.tsx');
  assert.match(
    source,
    /function track\(\) \{[\s\S]*?isGuideTargetElementCurrent\(spotlight!\.element, spotlight!\.guideTarget\)/
  );
});

test('tour results report only allowlisted routes (never an owner username)', () => {
  assert.equal(safeGuideTourResultPath('/ai-cards/?search[owner]=kid123'), '/ai-cards?mine=1');
  assert.equal(
    safeGuideTourResultPath('/ai-cards?search[owner]=kid123&panel=forge&cardId=9'),
    '/ai-cards?mine=1&panel=forge'
  );
  assert.equal(safeGuideTourResultPath('/ai-cards?search[word]=R%26D'), '/ai-cards');
  assert.equal(safeGuideTourResultPath('/ai-cards?panel=satchel'), '/ai-cards?panel=satchel');
  // Allowlisted routes Zero itself can open pass through unchanged.
  assert.equal(safeGuideTourResultPath('/arena?mode=train&tool=ai-story'), '/arena?mode=train&tool=ai-story');
  assert.equal(safeGuideTourResultPath('/management?x=1'), '');
  const bridge = read('containers/App/Header/hooks/useAPISocket/useAISocket.ts');
  const spotlightBranch = bridge.slice(bridge.indexOf("kind === 'spotlight_ui'"));
  assert.doesNotMatch(
    spotlightBranch.slice(0, spotlightBranch.indexOf('Unknown request')),
    /path: `\$\{window\.location\.pathname\}/
  );
  const source = read('containers/App/WebsiteAgentSpotlight.tsx');
  assert.match(source, /path: safeGuideTourResultPath\(currentRoute\(\)\)/);
});

test('legacy spotlights watch the literal pathname; tours watch the full route', () => {
  const source = read('containers/App/WebsiteAgentSpotlight.tsx');
  assert.match(
    source,
    /if \(from === location\.pathname \|\| !current \|\| current\.tour\) return;[\s\S]*?current\.finish\('navigated'\);\n  \}, \[location\.pathname\]\);/
  );
  assert.match(source, /reconcileGuideTourRoute\(route\);\n  \}, \[route\]\);/);
  assert.doesNotMatch(source, /tourNavigationDepth/);
});

test('aiCardsQueryWithout keeps encoded values such as R%26D intact', () => {
  assert.equal(
    aiCardsQueryWithout('?search[word]=R%26D&panel=forge', 'panel'),
    '/ai-cards?search[word]=R%26D'
  );
  assert.equal(
    aiCardsQueryWithout('?search%5Bword%5D=R%26D&panel=forge&mine=1', ['panel', 'mine'], {
      'search[owner]': 'kid.123'
    }),
    '/ai-cards?search%5Bword%5D=R%26D&search[owner]=kid.123'
  );
  // An existing owner filter is replaced, never duplicated.
  assert.equal(
    aiCardsQueryWithout('?search[owner]=old&mine=1', ['mine'], { 'search[owner]': 'new' }),
    '/ai-cards?search[owner]=new'
  );
});

test('/ai-cards deep-link parsing and cleanup of ?panel / ?mine', () => {
  assert.deepEqual(parseAICardsTourQuery('?panel=forge'), { panel: 'forge', mine: false });
  assert.deepEqual(parseAICardsTourQuery('?panel=satchel'), { panel: 'satchel', mine: false });
  assert.deepEqual(parseAICardsTourQuery('?panel=auction-house'), {
    panel: 'auction',
    mine: false
  });
  assert.deepEqual(parseAICardsTourQuery('?panel=nope&mine=1'), { panel: null, mine: true });
  assert.deepEqual(parseAICardsTourQuery(''), { panel: null, mine: false });
  assert.equal(aiCardsQueryWithout('?panel=forge', ['panel']), '/ai-cards');
  assert.equal(
    aiCardsQueryWithout('?search[isBuyNow]=true&panel=forge', ['panel']),
    '/ai-cards?search[isBuyNow]=true'
  );
  assert.equal(
    aiCardsQueryWithout('?mine=1', ['mine'], { 'search[owner]': 'kid123' }),
    '/ai-cards?search[owner]=kid123'
  );
});

test('a missing tour target is reported cleanly (no throw, null element)', () => {
  const root = { querySelectorAll: () => [] };
  assert.equal(findGuideSpotlightTargetElement('forge-recipes', root), null);
  assert.equal(findGuideSpotlightTargetElement('not-a-target', root), null);
});

test('data-twinkle-guide anchors sit on the real AI Cards and Twinkle Trade controls', () => {
  const satchel = read('components/Satchel/TwinkleTradeWorkspace.tsx');
  assert.match(satchel, /data-twinkle-guide="auction-house-tab"/);
  assert.match(satchel, /data-twinkle-guide="satchel-entry"/);
  assert.match(satchel, /satchelSub === 'forge' \? 'forge-recipes' : undefined/);
  assert.match(satchel, /satchelSub === 'bag' \? 'satchel-materials' : undefined/);
  const searchPanel = read('containers/Explore/AICards/CardSearchPanel/index.tsx');
  assert.match(searchPanel, /data-twinkle-guide="ai-cards-my-cards"/);
  assert.match(searchPanel, /data-twinkle-guide="ai-cards-saved"/);
  const aiCards = read('containers/Explore/AICards/index.tsx');
  assert.match(aiCards, /'satchel-entry'/);
  assert.match(aiCards, /<SatchelModal[\s\S]*initialTab=\{satchelPanel\}/);
  assert.match(aiCards, /aiCardsQueryWithout\(search, \['panel'\]\)/);
  // Deep-link tab switches close a card opened over the modal first.
  assert.match(
    satchel,
    /setSatchelSub\(mapInitialTabToSatchelSub\(initialTab\)\);\n\s*setInspectedCardId\(null\);/
  );
  assert.match(aiCards, /\{ replace: Boolean\(satchelPanel\) \}/);
});

test('WebsiteAgentSpotlight renders tours above modals and keeps single-step spotlight_ui intact', () => {
  const source = read('containers/App/WebsiteAgentSpotlight.tsx');
  const zIndexSource = read('constants/zIndex.ts');
  const modalMax = Number(
    /modalMax:\s*([\d_]+)/.exec(zIndexSource)![1].replace(/_/g, '')
  );
  const ring = Number(/RING_Z_INDEX = (\d+)/.exec(source)![1]);
  const card = Number(/CARD_Z_INDEX = (\d+)/.exec(source)![1]);
  const dock = Number(
    /assistantDock:\s*([\d_]+)/.exec(zIndexSource)![1].replace(/_/g, '')
  );
  assert.ok(ring > modalMax && card > ring, 'every spotlight sits above every modal');
  assert.ok(card < dock, 'the Zero/Ciel dock stays undimmed and tappable above it');
  // One look for all of Zero and Ciel's tours and highlights (Mikey 12-25),
  // and it never takes clicks, so what it lights stays usable.
  assert.match(read('components/GuideSpotlightRing.tsx'), /pointer-events: none;/);
  for (const host of ['containers/App/WebsiteAgentSpotlight.tsx', 'containers/App/WelcomeTour/Spotlight.tsx']) {
    assert.match(read(host), /<GuideSpotlightRing/);
  }
  for (const file of ['containers/App/WebsiteAgentSpotlight.tsx', 'containers/App/WelcomeTour/styles.ts']) {
    assert.doesNotMatch(read(file), /9999px/, 'no darkness of its own');
  }
  // Tours never end on outside taps or a timer; Esc is captured so the modal
  // underneath stays open.
  assert.match(source, /spotlight\.dismissOnOutsideClick && !spotlight\.tour/);
  assert.match(source, /spotlight\.waitForUser \|\| spotlight\.tour/);
  assert.match(source, /window\.addEventListener\('keydown', handleKeyDown, ownsEscape\)/);
  // Single-step guide spotlight is untouched: Got it + its own auto-dismiss.
  assert.match(source, /label="Got it"/);
  assert.match(source, /autoDismissMs = 10_000/);
  assert.match(source, /label="Stop"/);
  const bridge = read('containers/App/Header/hooks/useAPISocket/useAISocket.ts');
  assert.match(bridge, /normalizeGuideTourSteps\(payload\?\.steps\)/);
  assert.match(bridge, /startGuideTour\(/);
  assert.match(bridge, /showGuideSpotlight\(/);
});
