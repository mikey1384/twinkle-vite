// Word Master Bonus Chance (API 2.7.68): one fixed-odds 500-Coin spin per
// word. The server owns the outcome, the item, the wallet and the Satchel
// balance; this module only renders what it says.
//
// Contract: work/feat-20261209-2768-honest-roulette/API-RESULT.md
//   GET /chat/vocabulary/bonus/odds  -> VocabRouletteOdds (version 2)
//   GET /chat/vocabulary/bonus?word= -> outcome, message, coins, materialGrant

export type VocabRouletteOutcome =
  | 'better_luck'
  | 'coins_500'
  | 'coins_1000'
  | 'ink_dust'
  | 'material'
  | 'ai_card';

export const VOCAB_ROULETTE_OUTCOMES: readonly VocabRouletteOutcome[] = [
  'better_luck',
  'coins_500',
  'coins_1000',
  'ink_dust',
  'material',
  'ai_card'
];

export type BlackCardQuality = 'common' | 'superior' | 'rare' | 'elite';

export interface VocabRouletteMaterialOdds {
  itemSlug: string;
  quantity: number;
  // Unconditional per-spin basis points (the 12 entries fill the 800 bps
  // Forge Materials wedge; never multiply by 8% again).
  bps: number;
}

export interface VocabRouletteOdds {
  version: number;
  wager: number;
  outcomesBps: Record<VocabRouletteOutcome, number>;
  inkDust: { min: number; max: number };
  materials: VocabRouletteMaterialOdds[];
  // Conditional on a Black AI Card win.
  blackCardQualityBps: Record<BlackCardQuality, number>;
}

export type MaterialRarity =
  | 'poor'
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary';

export interface MaterialGrant {
  itemSlug: string;
  itemName: string;
  rarity: MaterialRarity;
  iconKey: string;
  quantity: number;
  // Absolute owned quantity after the grant (server-owned); null when the
  // response did not carry a valid count.
  balanceAfter: number | null;
}

// The canonical v2 table, shown while GET /odds loads or if it fails. It is
// byte-for-byte the API's twinkle-api/constants/vocabRoulette.ts.
export const CANONICAL_VOCAB_ROULETTE_ODDS: VocabRouletteOdds = {
  version: 2,
  wager: 500,
  outcomesBps: {
    better_luck: 3400,
    coins_500: 2200,
    coins_1000: 1800,
    ink_dust: 1600,
    material: 800,
    ai_card: 200
  },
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

// Display names and rarities from the Satchel item catalog
// (twinkle-api item_definitions). The odds body only carries slugs.
export const VOCAB_ROULETTE_MATERIAL_INFO: Record<
  string,
  { name: string; rarity: MaterialRarity }
> = {
  parchment_essence: { name: 'Parchment Essence', rarity: 'common' },
  silent_letter_fossil: { name: 'Silent-Letter Fossil', rarity: 'uncommon' },
  root_word_amber: { name: 'Root-Word Amber', rarity: 'uncommon' },
  bound_ink_ingot: { name: 'Bound Ink Ingot', rarity: 'uncommon' },
  mythic_vowel_shard: { name: 'Mythic Vowel Shard', rarity: 'rare' },
  syntax_crystal: { name: 'Syntax Crystal', rarity: 'rare' },
  rare_spark: { name: 'Rare Spark', rarity: 'rare' },
  boss_lexicon_core: { name: 'Boss Lexicon Core', rarity: 'epic' },
  arcane_lexicon_seal: { name: 'Arcane Lexicon Seal', rarity: 'rare' },
  elite_prism: { name: 'Elite Prism', rarity: 'epic' },
  prismatic_lexicon_heart: { name: 'Prismatic Lexicon Heart', rarity: 'legendary' },
  solar_relic: { name: 'Solar Relic', rarity: 'legendary' }
};

export function getMaterialInfo(itemSlug: string) {
  return (
    VOCAB_ROULETTE_MATERIAL_INFO[itemSlug] || {
      name: itemSlug
        .split('_')
        .filter(Boolean)
        .map((part) => part[0].toUpperCase() + part.slice(1))
        .join(' '),
      rarity: 'common' as MaterialRarity
    }
  );
}

// Rare, Epic and Legendary drops get the golden burst.
export function isCelebratedRarity(rarity: string | undefined) {
  return rarity === 'rare' || rarity === 'epic' || rarity === 'legendary';
}

export interface BonusOutcomeMeta {
  // Legend / odds pill name
  label: string;
  // Compact wedge label (fits a ~29° wedge on a 260px wheel)
  wheelLabel: string;
  fill: string;
  labelColor: string;
  // Number of wedges this outcome gets on the 11-segment wheel
  wedges: number;
}

export const BONUS_OUTCOME_META: Record<VocabRouletteOutcome, BonusOutcomeMeta> = {
  better_luck: {
    label: 'Too Bad',
    wheelLabel: 'Too Bad',
    fill: '#475569',
    labelColor: '#f1f5f9',
    wedges: 3
  },
  coins_500: {
    label: '500 Coins',
    wheelLabel: '500',
    fill: '#0ea5e9',
    labelColor: '#ffffff',
    wedges: 2
  },
  coins_1000: {
    label: '1,000 Coins',
    wheelLabel: '1,000',
    fill: '#f59e0b',
    labelColor: '#3b2300',
    wedges: 2
  },
  ink_dust: {
    label: 'Ink Dust',
    wheelLabel: 'Dust',
    fill: '#7c3aed',
    labelColor: '#ffffff',
    wedges: 2
  },
  material: {
    label: 'Forge Materials',
    wheelLabel: 'Loot',
    fill: '#059669',
    labelColor: '#ffffff',
    wedges: 1
  },
  ai_card: {
    label: 'Black AI Card',
    wheelLabel: '✦',
    fill: '#16131f',
    labelColor: '#ffd34d',
    wedges: 1
  }
};

// Clockwise from 12 o'clock. No two neighbours (including the wrap from the
// last wedge back to the first) share an outcome.
export const BONUS_WHEEL_LAYOUT: readonly VocabRouletteOutcome[] = [
  'better_luck',
  'coins_500',
  'ink_dust',
  'coins_1000',
  'better_luck',
  'material',
  'coins_500',
  'ink_dust',
  'better_luck',
  'coins_1000',
  'ai_card'
];

export interface BonusWheelSegment {
  key: VocabRouletteOutcome;
  label: string;
  legendLabel: string;
  weight: number;
  gradient: readonly [string, string];
  color: string;
  labelColor: string;
  rim?: string;
}

// Each outcome's total area is split evenly over its wedges, so the wheel's
// areas are the honest odds (the ✦ notch is exactly 2% of the circle).
export function buildBonusWheelSegments(
  odds: VocabRouletteOdds = CANONICAL_VOCAB_ROULETTE_ODDS
): BonusWheelSegment[] {
  const counts = BONUS_WHEEL_LAYOUT.reduce(
    (acc, key) => ({ ...acc, [key]: (acc[key] || 0) + 1 }),
    {} as Partial<Record<VocabRouletteOutcome, number>>
  );
  return BONUS_WHEEL_LAYOUT.map((key) => {
    const meta = BONUS_OUTCOME_META[key];
    return {
      key,
      label: meta.wheelLabel,
      legendLabel: meta.label,
      weight: odds.outcomesBps[key] / (counts[key] || 1),
      gradient: [meta.fill, meta.fill] as const,
      color: meta.fill,
      labelColor: meta.labelColor,
      ...(key === 'ai_card' ? { rim: '#f5c542' } : {})
    };
  });
}

function trimZeros(value: number, digits: number) {
  return String(Number(value.toFixed(digits)));
}

// Outcome pills: 3400 -> "34%", 250 -> "2.5%".
export function formatOutcomePercent(bps: number) {
  return `${trimZeros(Math.max(0, Number(bps) || 0) / 100, 2)}%`;
}

// Drop table rows always carry two decimals: 250 -> "2.50%", 3 -> "0.03%".
export function formatDropPercent(bps: number) {
  return `${(Math.max(0, Number(bps) || 0) / 100).toFixed(2)}%`;
}

export function formatInkDustRange(odds: VocabRouletteOdds) {
  return `${odds.inkDust.min}–${odds.inkDust.max}`;
}

export function getOutcomeOddsPills(
  odds: VocabRouletteOdds = CANONICAL_VOCAB_ROULETTE_ODDS
) {
  return VOCAB_ROULETTE_OUTCOMES.map((key) => ({
    key,
    label:
      key === 'ink_dust'
        ? `Ink Dust (${formatInkDustRange(odds)})`
        : BONUS_OUTCOME_META[key].label,
    percent: formatOutcomePercent(odds.outcomesBps[key]),
    color: BONUS_OUTCOME_META[key].fill
  }));
}

export function getMaterialDropRows(
  odds: VocabRouletteOdds = CANONICAL_VOCAB_ROULETTE_ODDS
) {
  return odds.materials.map((entry) => {
    const info = getMaterialInfo(entry.itemSlug);
    return {
      itemSlug: entry.itemSlug,
      name: info.name,
      rarity: info.rarity,
      quantity: entry.quantity,
      percent: formatDropPercent(entry.bps)
    };
  });
}

export function getBlackCardQualityLine(
  odds: VocabRouletteOdds = CANONICAL_VOCAB_ROULETTE_ODDS
) {
  const names: Record<BlackCardQuality, string> = {
    common: 'Common',
    superior: 'Superior',
    rare: 'Rare',
    elite: 'Elite'
  };
  return (Object.keys(names) as BlackCardQuality[])
    .map(
      (quality) =>
        `${names[quality]} ${formatOutcomePercent(odds.blackCardQualityBps[quality])}`
    )
    .join(' · ');
}

function nonNegativeInteger(value: unknown) {
  const n = Number(value);
  return value !== null &&
    value !== undefined &&
    value !== '' &&
    Number.isSafeInteger(n) &&
    n >= 0
    ? n
    : null;
}

// A malformed, partial or older odds body never reaches the wheel or the
// Drop Table: anything that is not a complete, self-consistent v2+ table
// falls back to the canonical constants as a whole (never a mix that could
// show invented odds). Complete means:
// - six outcomes in whole basis points summing to 10,000;
// - a material table whose every entry is valid (none dropped), with no
//   duplicate items, the expected entry count for v2, and bps summing to
//   exactly the Forge Materials outcome;
// - four Black card qualities summing to 10,000, a valid wager, and an Ink
//   Dust range with min <= max.
export function normalizeVocabRouletteOdds(raw: any): VocabRouletteOdds {
  const canonical = CANONICAL_VOCAB_ROULETTE_ODDS;
  if (!raw || typeof raw !== 'object' || !(Number(raw.version) >= 2)) {
    return canonical;
  }
  const version = Number(raw.version);
  const outcomesBps = {} as Record<VocabRouletteOutcome, number>;
  let total = 0;
  for (const key of VOCAB_ROULETTE_OUTCOMES) {
    const bps = nonNegativeInteger(raw.outcomesBps?.[key]);
    if (bps === null) return canonical;
    outcomesBps[key] = bps;
    total += bps;
  }
  if (total !== 10000) return canonical;

  if (!Array.isArray(raw.materials) || raw.materials.length === 0) {
    return canonical;
  }
  if (
    version === canonical.version &&
    raw.materials.length !== canonical.materials.length
  ) {
    return canonical;
  }
  const materials: VocabRouletteMaterialOdds[] = [];
  const seen = new Set<string>();
  let materialTotal = 0;
  for (const entry of raw.materials) {
    const itemSlug = typeof entry?.itemSlug === 'string' ? entry.itemSlug : '';
    const quantity = nonNegativeInteger(entry?.quantity);
    const bps = nonNegativeInteger(entry?.bps);
    if (!itemSlug || seen.has(itemSlug) || !quantity || bps === null) {
      return canonical;
    }
    seen.add(itemSlug);
    materials.push({ itemSlug, quantity, bps });
    materialTotal += bps;
  }
  if (materialTotal !== outcomesBps.material) return canonical;

  const quality = {} as Record<BlackCardQuality, number>;
  let qualityTotal = 0;
  for (const key of ['common', 'superior', 'rare', 'elite'] as BlackCardQuality[]) {
    const bps = nonNegativeInteger(raw.blackCardQualityBps?.[key]);
    if (bps === null) return canonical;
    quality[key] = bps;
    qualityTotal += bps;
  }
  if (qualityTotal !== 10000) return canonical;

  const wager = nonNegativeInteger(raw.wager);
  const min = nonNegativeInteger(raw.inkDust?.min);
  const max = nonNegativeInteger(raw.inkDust?.max);
  if (!wager || min === null || max === null || max < min) return canonical;

  return {
    version,
    wager,
    outcomesBps,
    inkDust: { min, max },
    materials,
    blackCardQualityBps: quality
  };
}

const RARITIES: readonly MaterialRarity[] = [
  'poor',
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary'
];

export function normalizeMaterialGrant(raw: any): MaterialGrant | null {
  if (!raw || typeof raw !== 'object') return null;
  const itemSlug = String(raw.itemSlug || '');
  const quantity = Number(raw.quantity);
  if (!itemSlug || !(quantity > 0)) return null;
  const rarity = RARITIES.includes(raw.rarity)
    ? (raw.rarity as MaterialRarity)
    : getMaterialInfo(itemSlug).rarity;
  return {
    itemSlug,
    itemName: String(raw.itemName || getMaterialInfo(itemSlug).name),
    rarity,
    iconKey: String(raw.iconKey || itemSlug),
    quantity,
    // Shown only when the server sent a real owned count: an omitted or
    // malformed value is unknown (null), never "Now in Satchel: 0".
    balanceAfter: nonNegativeInteger(raw.balanceAfter)
  };
}

export interface VocabRouletteSpinResult {
  coins?: number;
  message?: string;
  outcome?: string;
  materialGrant: MaterialGrant | null;
  partOfSpeechOrder?: string[];
  partOfSpeeches?: any;
  alreadyExists: boolean;
  wordId?: number;
  wordLevel?: number;
  battleLocked: boolean;
}

// The spin body exactly as the API sent it (coins is the absolute post-spin
// wallet; materialGrant is set on ink_dust and material, null otherwise).
export function toVocabRouletteSpinResult(data: any): VocabRouletteSpinResult {
  const body = data || {};
  return {
    coins: typeof body.coins === 'number' ? body.coins : undefined,
    message: body.message,
    outcome: body.outcome,
    materialGrant: normalizeMaterialGrant(body.materialGrant),
    partOfSpeechOrder: body.partOfSpeechOrder,
    partOfSpeeches: body.partOfSpeeches,
    alreadyExists: Boolean(body.alreadyExists),
    wordId: body.wordId,
    wordLevel: body.wordLevel,
    // battleLocked: the spinner still has to battle this word, so the word
    // modal offers "Next · Battle <word>" (Option A, 12-08).
    battleLocked: Boolean(body.battleLocked)
  };
}

export function isVocabRouletteOutcome(key: unknown): key is VocabRouletteOutcome {
  return VOCAB_ROULETTE_OUTCOMES.includes(key as VocabRouletteOutcome);
}

// A failed spin leaves the wheel unspun; this is the line shown above it.
// `error` is the AppContext handleError rejection ({status, message, code}).
export function describeBonusSpinError(
  error: any,
  wager = CANONICAL_VOCAB_ROULETTE_ODDS.wager
) {
  const status = Number(error?.status) || 0;
  const code = String(error?.code || '');
  const message = String(error?.message || '').trim();
  if (status === 426 || code === 'client_refresh_required') {
    return 'Please refresh Twinkle before spinning Bonus Chance.';
  }
  if (code === 'insufficient_coins') {
    return message || `You need ${wager.toLocaleString('en-US')} Coins to spin the wheel.`;
  }
  if (status === 409) {
    return message || 'Word definition generation already in progress. Please retry.';
  }
  if (status === 503) {
    return message || 'Bonus Chance is unavailable right now. Please try again later.';
  }
  return message || 'Something went wrong. Please try again.';
}
