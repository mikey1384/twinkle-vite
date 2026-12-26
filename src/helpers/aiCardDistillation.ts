import type { SatchelRarity } from '~/components/Satchel/itemArt';

// The three tradable top catalysts. Their guides and Forge callouts predate
// the 2.7.66 compound yields, so they keep their own narrower type.
export type DistillableEssenceSlug =
  | 'rare_spark'
  | 'elite_prism'
  | 'solar_relic';

// Every material a distilled card can credit (API 2.7.66, yieldVersion 2).
export type DistillMaterialSlug =
  | 'solar_relic'
  | 'elite_prism'
  | 'rare_spark'
  | 'parchment_essence'
  | 'ink_dust';

export type DistillColorLabel =
  | 'Blue'
  | 'Pink'
  | 'Orange'
  | 'Magenta'
  | 'Gold'
  | 'Black';
export type DistillQualityLabel =
  | 'Common'
  | 'Superior'
  | 'Rare'
  | 'Elite'
  | 'Legendary';

export interface DistillMaterial {
  itemSlug: DistillMaterialSlug;
  itemName: string;
  rarity: SatchelRarity;
  iconKey: DistillMaterialSlug;
  quantity: number;
}

export interface DistillCreditedMaterial extends DistillMaterial {
  // Balance right after the original grant (historical on a replay).
  newBalance?: number;
  // Current holding, read from the Satchel snapshot returned with the grant.
  heldNow?: number;
}

// The server's preview (card.distillationYield), normalized for the UI.
export interface DistillationPreview {
  yieldVersion: typeof DISTILL_YIELD_VERSION;
  colorLabel: DistillColorLabel;
  qualityLabel: DistillQualityLabel;
  items: DistillMaterial[];
}

// Spectator presentation only (see getAICardDistillationYield).
export interface AICardDistillationYield extends DistillMaterial {
  colorLabel: DistillColorLabel;
  qualityLabel: DistillQualityLabel;
  items: DistillMaterial[];
}

export const DISTILL_YIELD_VERSION = 2;

// Highest tier first: the wire order for compound yields.
const MATERIAL_META: Record<
  DistillMaterialSlug,
  { itemName: string; plural: string; rarity: SatchelRarity; rank: number }
> = {
  solar_relic: {
    itemName: 'Solar Relic',
    plural: 'Solar Relics',
    rarity: 'legendary',
    rank: 0
  },
  elite_prism: {
    itemName: 'Elite Prism',
    plural: 'Elite Prisms',
    rarity: 'epic',
    rank: 1
  },
  rare_spark: {
    itemName: 'Rare Spark',
    plural: 'Rare Sparks',
    rarity: 'rare',
    rank: 2
  },
  parchment_essence: {
    itemName: 'Parchment Essence',
    plural: 'Parchment Essence',
    rarity: 'common',
    rank: 3
  },
  ink_dust: {
    itemName: 'Ink Dust',
    plural: 'Ink Dust',
    rarity: 'common',
    rank: 4
  }
};

const COLOR_LABEL_BY_LEVEL: Record<number, DistillColorLabel> = {
  1: 'Blue',
  2: 'Pink',
  3: 'Orange',
  4: 'Magenta',
  5: 'Gold',
  6: 'Black'
};

const QUALITY_LABELS: Record<string, DistillQualityLabel> = {
  common: 'Common',
  superior: 'Superior',
  rare: 'Rare',
  elite: 'Elite',
  legendary: 'Legendary'
};

const COLOR_LABELS = new Set<string>(Object.values(COLOR_LABEL_BY_LEVEL));
const QUALITY_LABEL_SET = new Set<string>(Object.values(QUALITY_LABELS));

export const DISTILLED_ESSENCE_GUIDES: Record<
  DistillableEssenceSlug,
  {
    itemName: string;
    qualityLabel: string;
    shortRule: string;
    detailRule: string;
  }
> = {
  rare_spark: {
    itemName: 'Rare Spark',
    qualityLabel: 'Rare',
    shortRule:
      'Distill many Rare, Elite or Legendary AI Cards (each card shows its exact yield) — or refine one in the Forge',
    detailRule:
      'Open any owned, unlisted AI Card and tap Distill to see its exact materials (0 Coins, no Burn XP). Rare Sparks also come from Solo Arena drops and the Forge’s Rare Spark refinement.'
  },
  elite_prism: {
    itemName: 'Elite Prism',
    qualityLabel: 'Elite',
    shortRule:
      'Distill an Elite Magenta, Gold or Black, or a Legendary Pink, Orange or Gold AI Card — or refine 7 Rare Sparks in the Forge',
    detailRule:
      'Open any owned, unlisted AI Card and tap Distill to see its exact materials (0 Coins, no Burn XP). Elite Prisms also come from higher-tier Solo Arena drops and the Forge’s Elite Prism refinement.'
  },
  solar_relic: {
    itemName: 'Solar Relic',
    qualityLabel: 'Legendary',
    shortRule:
      'Distill a Legendary Magenta, Gold or Black AI Card — or refine 5 Elite Prisms in the Forge',
    detailRule:
      'Open any owned, unlisted AI Card and tap Distill to see its exact materials (0 Coins, no Burn XP). Solar Relics also come from top-tier Solo Arena drops and the Forge’s Solar Relic refinement.'
  }
};

export function isDistilledEssenceSlug(
  slug: string | undefined | null
): slug is DistillableEssenceSlug {
  return (
    slug === 'rare_spark' ||
    slug === 'elite_prism' ||
    slug === 'solar_relic'
  );
}

export function isDistillMaterialSlug(
  slug: unknown
): slug is DistillMaterialSlug {
  return typeof slug === 'string' && slug in MATERIAL_META;
}

export function distillMaterialLabel({
  itemSlug,
  itemName,
  quantity
}: {
  itemSlug: string;
  itemName?: string;
  quantity: number;
}) {
  const meta = isDistillMaterialSlug(itemSlug)
    ? MATERIAL_META[itemSlug]
    : null;
  const name =
    quantity === 1
      ? String(itemName || meta?.itemName || itemSlug)
      : meta?.plural || String(itemName || itemSlug);
  return `${quantity.toLocaleString('en-US')} ${name}`;
}

// "4 Rare Sparks + 30 Ink Dust"
export function formatDistillItems(
  items: Array<{ itemSlug: string; itemName?: string; quantity: number }>
) {
  return items.map(distillMaterialLabel).join(' + ');
}

function normalizeMaterial(raw: unknown): DistillCreditedMaterial | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  const itemSlug = record.itemSlug;
  if (!isDistillMaterialSlug(itemSlug)) return null;
  const quantity = Math.floor(Number(record.quantity));
  if (!Number.isFinite(quantity) || quantity <= 0) return null;
  const meta = MATERIAL_META[itemSlug];
  const itemName =
    typeof record.itemName === 'string' && record.itemName.trim()
      ? record.itemName.trim()
      : meta.itemName;
  const material: DistillCreditedMaterial = {
    itemSlug,
    itemName,
    rarity:
      typeof record.rarity === 'string' && record.rarity
        ? (record.rarity as SatchelRarity)
        : meta.rarity,
    iconKey: isDistillMaterialSlug(record.iconKey) ? record.iconKey : itemSlug,
    quantity
  };
  const newBalance = Number(record.newBalance);
  if (record.newBalance != null && Number.isFinite(newBalance)) {
    material.newBalance = newBalance;
  }
  return material;
}

// `items ?? [top-level]`, each material once, in the supplied order.
function normalizeMaterialList(raw: Record<string, unknown>) {
  const source = Array.isArray(raw.items) && raw.items.length
    ? raw.items
    : [raw];
  const seen = new Set<string>();
  const result: DistillCreditedMaterial[] = [];
  for (const entry of source) {
    const material = normalizeMaterial(entry);
    if (!material || seen.has(material.itemSlug)) continue;
    seen.add(material.itemSlug);
    result.push(material);
  }
  return result;
}

// Server preview → UI preview. Null (no Distill button) when the server
// withheld it: retired card, image in generation, unrevealed Total Mystery,
// or an unknown tier. The client never infers eligibility on its own.
//
// Confirmation authorizes an irreversible grant, so only a complete v2
// preview qualifies: an explicit `yieldVersion: 2` and a non-empty `items[]`
// whose every entry is a known material, each listed once. An unversioned,
// v1 or v3 preview, or one with only top-level fields, is never upgraded to
// v2 here (the single-item fallback belongs to settled grants only).
export function normalizeDistillationPreview(
  raw: unknown
): DistillationPreview | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  if (record.yieldVersion !== DISTILL_YIELD_VERSION) return null;
  if (!Array.isArray(record.items) || !record.items.length) return null;
  const colorLabel = String(record.colorLabel || '');
  const qualityLabel = String(record.qualityLabel || '');
  if (!COLOR_LABELS.has(colorLabel) || !QUALITY_LABEL_SET.has(qualityLabel)) {
    return null;
  }
  const items: DistillMaterial[] = [];
  const seen = new Set<string>();
  for (const entry of record.items) {
    const material = normalizeMaterial(entry);
    if (!material || seen.has(material.itemSlug)) return null;
    seen.add(material.itemSlug);
    const { newBalance: _newBalance, heldNow: _heldNow, ...item } = material;
    items.push(item);
  }
  return {
    yieldVersion: DISTILL_YIELD_VERSION,
    colorLabel: colorLabel as DistillColorLabel,
    qualityLabel: qualityLabel as DistillQualityLabel,
    items
  };
}

// Settled grant (POST /chat/aiCard/distill → yield). During a staggered
// rollout an older response has no `items`; its top-level fields stand in.
export function getSettledDistillItems(
  settled: unknown
): DistillCreditedMaterial[] {
  if (!settled || typeof settled !== 'object' || Array.isArray(settled)) {
    return [];
  }
  return normalizeMaterialList(settled as Record<string, unknown>);
}

// Current holdings for each credited material, from the response's Satchel
// snapshot. A duplicate replays the historical grant (its newBalance is the
// balance right after that grant), so only the snapshot is "held now". A
// material absent from a valid snapshot is held at 0.
export function withCurrentHoldings(
  items: DistillCreditedMaterial[],
  satchel: unknown
): DistillCreditedMaterial[] {
  const held = readSnapshotQuantities(satchel);
  if (!held) return items;
  return items.map((item) => ({ ...item, heldNow: held.get(item.itemSlug) ?? 0 }));
}

export function readSnapshotQuantities(
  satchel: unknown
): Map<string, number> | null {
  const list = (satchel as { items?: unknown } | null)?.items;
  if (!Array.isArray(list)) return null;
  const held = new Map<string, number>();
  for (const entry of list) {
    const slug = (entry as { itemSlug?: unknown })?.itemSlug;
    const quantity = Number((entry as { quantity?: unknown })?.quantity);
    if (typeof slug === 'string' && Number.isFinite(quantity)) {
      held.set(slug, (held.get(slug) || 0) + quantity);
    }
  }
  return held;
}

// Exact API 2.7.66 table (twinkle-api/helpers/inventory/cardDistillation.ts),
// in wire order. Used ONLY to present a distill another viewer saw over the
// burn_ai_card socket, where no preview or grant reaches this tab, and to name
// example cards for a missing material (describeDistillExamples). The owner's
// button, confirmation and reveal always use the server's own quantities.
type Quantities = Partial<Record<DistillMaterialSlug, number>>;
const QUANTITIES_BY_LEVEL: Record<number, Record<string, Quantities>> = {
  1: {
    common: { ink_dust: 3 },
    superior: { ink_dust: 6 },
    rare: { parchment_essence: 1, ink_dust: 18 },
    elite: { rare_spark: 1 },
    legendary: { rare_spark: 4 }
  },
  2: {
    common: { ink_dust: 8 },
    superior: { parchment_essence: 1, ink_dust: 16 },
    rare: { parchment_essence: 4, ink_dust: 55 },
    elite: { rare_spark: 3 },
    legendary: { elite_prism: 1, rare_spark: 5 }
  },
  3: {
    common: { ink_dust: 12 },
    superior: { parchment_essence: 2, ink_dust: 24 },
    rare: { rare_spark: 1 },
    elite: { rare_spark: 4, ink_dust: 30 },
    legendary: { elite_prism: 2, rare_spark: 3 }
  },
  4: {
    common: { parchment_essence: 1, ink_dust: 18 },
    superior: { parchment_essence: 3, ink_dust: 35 },
    rare: { rare_spark: 1, ink_dust: 45 },
    elite: { elite_prism: 1 },
    legendary: { solar_relic: 1 }
  },
  5: {
    common: { parchment_essence: 3, ink_dust: 40 },
    superior: { rare_spark: 1, ink_dust: 15 },
    rare: { rare_spark: 4 },
    elite: { elite_prism: 2, rare_spark: 3 },
    legendary: { solar_relic: 2, elite_prism: 1 }
  },
  6: {
    common: { parchment_essence: 3, ink_dust: 35 },
    superior: { rare_spark: 1 },
    rare: { rare_spark: 1, ink_dust: 40 },
    elite: { elite_prism: 2 },
    legendary: { solar_relic: 2 }
  }
};

// The two ordinary cards that give most of a material, with everything each
// one yields. Rare and better cards, and Black cards, are never suggested as
// fuel: "Distill a Common Gold AI Card (3 Parchment Essence + 40 Ink Dust) or
// a Superior Magenta one (…)".
export function describeDistillExamples(
  itemSlug: DistillMaterialSlug
): string | null {
  const total = (items: DistillMaterial[]) =>
    items.reduce((sum, item) => sum + item.quantity, 0);
  const examples = [1, 2, 3, 4, 5]
    .flatMap((level) =>
      ['common', 'superior'].flatMap((quality) => {
        const card = getAICardDistillationYield({ level, quality });
        const gives = card?.items.find((item) => item.itemSlug === itemSlug);
        return card && gives ? [{ card, quantity: gives.quantity }] : [];
      })
    )
    .sort(
      (a, b) => b.quantity - a.quantity || total(b.card.items) - total(a.card.items)
    )
    .slice(0, 2)
    .map(({ card }, index) =>
      `a ${card.qualityLabel} ${card.colorLabel} ${index ? 'one' : 'AI Card'} (${formatDistillItems(card.items)})`
    );
  return examples.length ? `Distill ${examples.join(' or ')}` : null;
}

export function getAICardDistillationYield({
  level,
  quality
}: {
  level: number;
  quality: string;
}): AICardDistillationYield | null {
  const normalizedLevel = Math.floor(Number(level));
  const normalizedQuality = String(quality || '').trim().toLowerCase();
  const colorLabel = COLOR_LABEL_BY_LEVEL[normalizedLevel];
  const qualityLabel = QUALITY_LABELS[normalizedQuality];
  const quantities = QUANTITIES_BY_LEVEL[normalizedLevel]?.[normalizedQuality];
  if (!colorLabel || !qualityLabel || !quantities) return null;
  const items = (Object.keys(quantities) as DistillMaterialSlug[])
    .sort((a, b) => MATERIAL_META[a].rank - MATERIAL_META[b].rank)
    .map((itemSlug) => ({
      itemSlug,
      itemName: MATERIAL_META[itemSlug].itemName,
      rarity: MATERIAL_META[itemSlug].rarity,
      iconKey: itemSlug,
      quantity: quantities[itemSlug] as number
    }));
  return { ...items[0], colorLabel, qualityLabel, items };
}
