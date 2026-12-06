import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AI_CARD_BURN_RITUAL_MS,
  AI_CARD_DISTILL_RITUAL_MS,
  getAICardBackProvenance,
  getAICardQualityMeta,
  getAICardRitualConfig,
  getAICardTierTheme,
  hasRevealedAICardImage,
  isSealedMysteryAICard,
  prefersReducedMotion
} from '../src/components/AICard/collectorTheme';
import {
  clearAICardDistillInFlight,
  markAICardDistillInFlight,
  queueCanonicalAICardBurnTransition
} from '../src/helpers/aiCardBurnTransition';
import {
  getConfirmedAICardBurnState,
  getConfirmedAICardImageState
} from '../src/helpers/aiCardCanonicalUpdates';

test('maps all 6 AI Card tiers plus burned state with unique palettes and obsidian-gold Black edition', () => {
  const expectedKeys = [
    [1, 'blue', false],
    [2, 'pink', false],
    [3, 'orange', false],
    [4, 'magenta', false],
    [5, 'gold', false],
    [6, 'black', true]
  ] as const;

  const seenGradients = new Set<string>();
  for (const [level, tierKey, isObsidianGold] of expectedKeys) {
    const theme = getAICardTierTheme(level, false);
    assert.equal(theme.tierKey, tierKey);
    assert.equal(theme.isObsidianGold, isObsidianGold);
    assert.equal(theme.isBurned, false);
    assert.ok(theme.stockGradient.includes('linear-gradient'));
    assert.ok(!seenGradients.has(theme.stockGradient));
    seenGradients.add(theme.stockGradient);
  }

  const burned = getAICardTierTheme(5, true);
  assert.equal(burned.tierKey, 'burned');
  assert.equal(burned.isBurned, true);
  assert.equal(burned.isObsidianGold, false);

  // Unknown level safely falls back to Blue
  assert.equal(getAICardTierTheme(99, false).tierKey, 'blue');
});

test('resolves quality rarity pips and total mystery crest without leaking quality', () => {
  assert.equal(getAICardQualityMeta('common').pipCount, 1);
  assert.equal(getAICardQualityMeta('superior').pipCount, 2);
  assert.equal(getAICardQualityMeta('rare').pipCount, 3);
  assert.equal(getAICardQualityMeta('elite').pipCount, 4);
  assert.equal(getAICardQualityMeta('legendary').pipCount, 5);
  assert.equal(getAICardQualityMeta('legendary').hasPrismSheen, true);

  const mystery = getAICardQualityMeta('???');
  assert.equal(mystery.isTotalMystery, true);
  assert.equal(mystery.quality, '???');
});

test('resolves completely distinct palettes, motion metaphors, and durations for Burn vs Distill rituals', () => {
  const burn = getAICardRitualConfig({ kind: 'burn', xpAwarded: 99389 });
  assert.equal(burn.kind, 'burn');
  assert.equal(burn.motionStyle, 'upward_flame');
  assert.equal(burn.durationMs, AI_CARD_BURN_RITUAL_MS);
  assert.equal(burn.primaryColor, '#ff5a1f');
  assert.equal(burn.secondaryColor, '#ff9900');
  assert.equal(burn.highlightColor, '#dc2626');
  assert.equal(burn.badgeLabel, '+99,389 XP');

  const spark = getAICardRitualConfig({
    kind: 'distill',
    essenceSlug: 'rare_spark',
    essenceName: 'Rare Spark',
    quantity: 1,
    iconKey: 'rare_spark'
  });
  const prism = getAICardRitualConfig({
    kind: 'distill',
    essenceSlug: 'elite_prism',
    essenceName: 'Elite Prism',
    quantity: 1,
    iconKey: 'elite_prism'
  });
  const relic = getAICardRitualConfig({
    kind: 'distill',
    essenceSlug: 'solar_relic',
    essenceName: 'Solar Relic',
    quantity: 2,
    iconKey: 'solar_relic'
  });

  for (const ritual of [spark, prism, relic]) {
    assert.equal(ritual.kind, 'distill');
    assert.equal(ritual.motionStyle, 'inward_crystallize');
    assert.equal(ritual.durationMs, AI_CARD_DISTILL_RITUAL_MS);
    assert.notEqual(ritual.primaryColor, burn.primaryColor);
    assert.notEqual(ritual.secondaryColor, burn.secondaryColor);
    assert.notEqual(ritual.motionStyle, burn.motionStyle);
  }

  assert.equal(spark.primaryColor, '#2d8cff');
  assert.equal(spark.badgeLabel, '+1 Rare Spark');
  assert.equal(prism.primaryColor, '#9b4dff');
  assert.equal(prism.badgeLabel, '+1 Elite Prism');
  assert.equal(relic.primaryColor, '#f5b700');
  assert.equal(relic.badgeLabel, '+2 Solar Relic');
});

test('guarantees zero spoilers on unrevealed Mystery Card backs (total & partial mystery)', () => {
  const cachedTotalMystery = {
    id: 82785,
    level: 5,
    quality: '???',
    isTotalMystery: 1,
    isMysteryCard: true,
    imagePath: '',
    isBurned: 0,
    word: 'serendipity',
    prompt: 'A stroke of serendipity changed everything.',
    exampleText: 'A stroke of serendipity changed everything.',
    style: 'cyberpunk watercolor',
    engine: 'Nano Banana 2.1',
    timeStamp: 1790850000,
    owner: { id: 7, username: 'mikey' },
    creator: { id: 8, username: 'ciel' }
  };

  assert.equal(hasRevealedAICardImage(cachedTotalMystery), false);
  assert.equal(isSealedMysteryAICard(cachedTotalMystery), true);
  // Partial unhydrated stub ({ id }) before loadAICard resolves must not mount flipped as Sealed Mystery
  assert.equal(isSealedMysteryAICard({ id: 500 }), false);

  const totalBack = getAICardBackProvenance(cachedTotalMystery);
  assert.equal(totalBack.isSealedMystery, true);
  assert.equal(totalBack.isTotalMystery, true);
  assert.equal(totalBack.word, '???');
  assert.equal(totalBack.qualityLabel, '???');
  assert.equal(totalBack.quote, '');
  assert.equal(totalBack.style, '');
  assert.equal(totalBack.engine, '');
  assert.equal(totalBack.distillYield, null);
  assert.equal(totalBack.burnXP, '???');

  // Streaming placeholder must still not reveal spoilers
  const streamingBack = getAICardBackProvenance({
    ...cachedTotalMystery,
    imagePath: 'generating...'
  });
  assert.equal(streamingBack.isSealedMystery, true);
  assert.equal(streamingBack.word, '???');
  assert.equal(streamingBack.quote, '');

  // Partial mystery card (known word/quality, no image yet) still keeps quote/style/engine/distill hidden
  const partialBack = getAICardBackProvenance({
    ...cachedTotalMystery,
    quality: 'elite',
    isTotalMystery: 0,
    imagePath: ''
  });
  assert.equal(partialBack.isSealedMystery, true);
  assert.equal(partialBack.quote, '');
  assert.equal(partialBack.style, '');
  assert.equal(partialBack.engine, '');
  assert.equal(partialBack.distillYield, null);

  // Revealed card exposes full provenance cleanly
  const revealedBack = getAICardBackProvenance({
    ...cachedTotalMystery,
    quality: 'elite',
    isTotalMystery: 0,
    isMysteryCard: false,
    imagePath: '/ai-arts/82785.png'
  });
  assert.equal(revealedBack.isSealedMystery, false);
  assert.equal(revealedBack.word, 'serendipity');
  assert.equal(revealedBack.qualityLabel, 'ELITE');
  assert.equal(
    revealedBack.quote,
    'A stroke of serendipity changed everything.'
  );
  assert.equal(revealedBack.style, 'cyberpunk watercolor');
  assert.equal(revealedBack.engine, 'Nano Banana 2.1');
  assert.equal(revealedBack.ownerName, 'mikey');
  assert.equal(revealedBack.summonerName, 'ciel');
  assert.equal(revealedBack.distillYield?.itemSlug, 'elite_prism');
  assert.equal(revealedBack.distillYield?.quantity, 2);
});

test('handles prefers-reduced-motion safely in Node and browser environments', () => {
  assert.equal(prefersReducedMotion(), false);

  const originalWindow = (globalThis as any).window;
  try {
    (globalThis as any).window = {
      matchMedia: (query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)'
      })
    };
    assert.equal(prefersReducedMotion(), true);

    (globalThis as any).window = {
      matchMedia: () => ({ matches: false })
    };
    assert.equal(prefersReducedMotion(), false);
  } finally {
    if (originalWindow === undefined) {
      delete (globalThis as any).window;
    } else {
      (globalThis as any).window = originalWindow;
    }
  }
});

test('distill in-flight coordination defers concurrent socket burn so Distill ritual plays cleanly without orange flicker', () => {
  const scheduled: Array<{ id: number; fn: () => void; delay: number; cleared: boolean }> = [];
  const originalSetTimeout = globalThis.setTimeout;
  const originalClearTimeout = globalThis.clearTimeout;
  let nextId = 1;

  (globalThis as any).setTimeout = (fn: () => void, delay: number) => {
    const entry = { id: nextId++, fn, delay, cleared: false };
    scheduled.push(entry);
    return entry.id;
  };
  (globalThis as any).clearTimeout = (id: number) => {
    const found = scheduled.find((item) => item.id === id);
    if (found) found.cleared = true;
  };

  try {
    const updates: Array<{ cardId: number; newState: Record<string, unknown> }> = [];
    const confirmedCard: any = {
      id: 901,
      isBurned: 1,
      level: 4,
      quality: 'elite',
      style: 'abstract',
      prompt: 'A glowing prism.',
      isMysteryCard: false
    };

    markAICardDistillInFlight(901);

    // 1. Socket burn_ai_card arrives first (without explicit ritual) -> deferred, ZERO updates yet
    assert.equal(
      queueCanonicalAICardBurnTransition({
        cardId: 901,
        card: confirmedCard,
        onUpdateAICard: (u) => updates.push(u)
      }),
      true
    );
    assert.equal(updates.length, 0);
    assert.equal(scheduled.length, 1);

    // 2. HTTP /distill resolves with canonical yield -> cancels defer timer and starts Distill immediately
    clearAICardDistillInFlight(901);
    assert.equal(
      queueCanonicalAICardBurnTransition({
        cardId: 901,
        card: confirmedCard,
        onUpdateAICard: (u) => updates.push(u),
        ritual: {
          kind: 'distill',
          essenceSlug: 'elite_prism',
          essenceName: 'Elite Prism',
          quantity: 1,
          iconKey: 'elite_prism'
        }
      }),
      true
    );

    assert.equal(scheduled[0].cleared, true);
    assert.equal(updates.length, 1);
    assert.deepEqual(updates[0], {
      cardId: 901,
      newState: {
        isBurning: true,
        burnRitual: {
          kind: 'distill',
          essenceSlug: 'elite_prism',
          essenceName: 'Elite Prism',
          quantity: 1,
          iconKey: 'elite_prism'
        }
      }
    });
    assert.equal(scheduled[1].delay, AI_CARD_DISTILL_RITUAL_MS);

    // 3. Completion fires -> clears burnRitual, sets isBurned + lastRitualResult
    scheduled[1].fn();
    assert.equal(updates.length, 2);
    assert.equal(updates[1].newState.isBurned, 1);
    assert.equal(updates[1].newState.isBurning, false);
    assert.equal(updates[1].newState.burnRitual, null);
    assert.deepEqual(updates[1].newState.lastRitualResult, {
      kind: 'distill',
      essenceSlug: 'elite_prism',
      essenceName: 'Elite Prism',
      quantity: 1,
      iconKey: 'elite_prism'
    });
  } finally {
    clearAICardDistillInFlight(901);
    globalThis.setTimeout = originalSetTimeout;
    globalThis.clearTimeout = originalClearTimeout;
  }
});

test('propagates canonical isDistilled flag through burn-state updates and card back provenance', () => {
  const distilledPayload = {
    id: 76563,
    isBurned: 1,
    isDistilled: true,
    level: 4,
    quality: 'elite',
    word: 'prism',
    prompt: 'A glowing prism.',
    style: 'abstract',
    imagePath: '/ai-arts/76563.png',
    owner: { id: 2331, username: 'AdorableBunny' }
  };

  const confirmed = getConfirmedAICardBurnState(distilledPayload);
  assert.equal(confirmed.isBurned, 1);
  assert.equal(confirmed.isDistilled, true);
  assert.equal(confirmed.word, 'prism');

  const revealedImageState = getConfirmedAICardImageState({
    id: 76563,
    word: 'serendipity',
    quality: 'legendary',
    style: 'watercolor',
    imagePath: '/ai-arts/76563.png',
    isMysteryCard: false,
    isTotalMystery: 1
  });
  assert.equal(revealedImageState.word, 'serendipity');

  const distilledBack = getAICardBackProvenance(distilledPayload);
  assert.equal(distilledBack.isBurned, true);
  assert.equal(distilledBack.isDistilled, true);
  assert.equal(distilledBack.distillYield, null);

  const burnedBack = getAICardBackProvenance({
    ...distilledPayload,
    isDistilled: false
  });
  assert.equal(burnedBack.isBurned, true);
  assert.equal(burnedBack.isDistilled, false);
});

test('guards burn XP formatting against NaN / ??? and auto-derives Distill ritual on cross-tab socket events', () => {
  assert.equal(
    getAICardRitualConfig({ kind: 'burn', xpAwarded: Number.NaN }).badgeLabel,
    'XP EARNED'
  );
  assert.equal(
    getAICardRitualConfig({ kind: 'burn', xpAwarded: '???' }).badgeLabel,
    'XP EARNED'
  );

  // Cross-tab socket event with isDistilled: true must derive Distill ritual without orange Burn flash
  const scheduled: Array<{ id: number; fn: () => void; delay: number; cleared: boolean }> = [];
  const originalSetTimeout = globalThis.setTimeout;
  const originalClearTimeout = globalThis.clearTimeout;
  let nextId = 1;
  (globalThis as any).setTimeout = (fn: () => void, delay: number) => {
    const entry = { id: nextId++, fn, delay, cleared: false };
    scheduled.push(entry);
    return entry.id;
  };
  (globalThis as any).clearTimeout = (id: number) => {
    const found = scheduled.find((item) => item.id === id);
    if (found) found.cleared = true;
  };

  try {
    const updates: Array<{ cardId: number; newState: Record<string, unknown> }> = [];
    assert.equal(
      queueCanonicalAICardBurnTransition({
        cardId: 902,
        card: {
          id: 902,
          isBurned: 1,
          isDistilled: true,
          level: 5,
          quality: 'legendary',
          style: 'gilded',
          prompt: 'A golden crown.',
          isMysteryCard: false
        } as any,
        onUpdateAICard: (u) => updates.push(u)
      }),
      true
    );
    assert.equal(updates.length, 1);
    assert.deepEqual(updates[0].newState.burnRitual, {
      kind: 'distill',
      essenceSlug: 'solar_relic',
      essenceName: 'Solar Relic',
      quantity: 2,
      iconKey: 'solar_relic'
    });
    assert.equal(scheduled[0].delay, AI_CARD_DISTILL_RITUAL_MS);

    scheduled[0].fn();
    assert.equal(updates.length, 2);
    assert.equal(updates[1].newState.isDistilled, true);
    assert.equal(updates[1].newState.isBurning, false);

    // Trailing socket ai_card_burned must NOT overwrite authoritative HTTP distill yield
    const httpUpdates: Array<{ cardId: number; newState: Record<string, unknown> }> = [];
    const authoritativeYield = {
      kind: 'distill' as const,
      essenceSlug: 'solar_relic' as const,
      essenceName: 'Solar Relic',
      quantity: 3,
      iconKey: 'solar_relic' as const
    };
    assert.equal(
      queueCanonicalAICardBurnTransition({
        cardId: 903,
        card: {
          id: 903,
          isBurned: 1,
          isDistilled: true,
          level: 5,
          quality: 'legendary'
        } as any,
        onUpdateAICard: (u) => httpUpdates.push(u),
        ritual: authoritativeYield
      }),
      true
    );
    // Trailing socket broadcast arrives with ritual: undefined
    assert.equal(
      queueCanonicalAICardBurnTransition({
        cardId: 903,
        card: {
          id: 903,
          isBurned: 1,
          isDistilled: true,
          level: 5,
          quality: 'legendary'
        } as any,
        onUpdateAICard: (u) => httpUpdates.push(u)
      }),
      true
    );
    // No redundant burnRitual overwrite emitted; completion keeps authoritative quantity: 3
    assert.equal(httpUpdates.length, 1);
    scheduled[1].fn();
    assert.equal(httpUpdates.length, 2);
    assert.deepEqual(httpUpdates[1].newState.lastRitualResult, authoritativeYield);
  } finally {
    globalThis.setTimeout = originalSetTimeout;
    globalThis.clearTimeout = originalClearTimeout;
  }
});
