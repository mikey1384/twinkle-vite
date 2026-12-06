import type { SatchelRarity } from '~/components/Satchel/itemArt';

export type DistillableEssenceSlug =
  | 'rare_spark'
  | 'elite_prism'
  | 'solar_relic';

export interface AICardDistillationYield {
  itemSlug: DistillableEssenceSlug;
  itemName: string;
  rarity: SatchelRarity;
  iconKey: DistillableEssenceSlug;
  quantity: number;
  colorLabel: 'Orange' | 'Magenta' | 'Gold';
  qualityLabel: 'Rare' | 'Elite' | 'Legendary';
}

const COLOR_LABEL_BY_LEVEL: Record<number, 'Orange' | 'Magenta' | 'Gold'> = {
  3: 'Orange',
  4: 'Magenta',
  5: 'Gold'
};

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
      'Distill 1 Rare AI Card: Orange gives 1 · Magenta gives 2 · Gold gives 3 — or earn a rare drop from passing Solo Arena exams',
    detailRule:
      'Open any unlisted normal Rare AI Card and tap Distill (Orange gives 1, Magenta gives 2, Gold gives 3; no Burn XP, 0 Coins) — or earn a rare bonus drop by passing a Solo Arena exam.'
  },
  elite_prism: {
    itemName: 'Elite Prism',
    qualityLabel: 'Elite',
    shortRule:
      'Distill 1 Elite AI Card: Magenta gives 1 · Gold gives 2 — or earn a rare drop from passing higher-tier Solo Arena exams',
    detailRule:
      'Open any unlisted normal Elite AI Card and tap Distill (Magenta gives 1, Gold gives 2; no Burn XP, 0 Coins) — or earn a rare bonus drop by passing a Normal/Hard Solo Arena exam.'
  },
  solar_relic: {
    itemName: 'Solar Relic',
    qualityLabel: 'Legendary',
    shortRule:
      'Distill 1 Legendary AI Card: Magenta gives 1 · Gold gives 2 — or earn a rare drop from passing top-tier Solo Arena exams',
    detailRule:
      'Open any unlisted normal Legendary AI Card and tap Distill (Magenta gives 1, Gold gives 2; no Burn XP, 0 Coins) — or earn a rare bonus drop by passing a higher-tier Solo Arena exam.'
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

// Mirrors twinkle-api/helpers/inventory/cardDistillation.ts for preview UI only;
// the server enforces all eligibility, ownership, listing, and trade locks.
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
  if (!colorLabel) return null;

  if (normalizedQuality === 'rare') {
    const quantity = normalizedLevel === 3 ? 1 : normalizedLevel === 4 ? 2 : 3;
    return {
      itemSlug: 'rare_spark',
      itemName: 'Rare Spark',
      rarity: 'rare',
      iconKey: 'rare_spark',
      quantity,
      colorLabel,
      qualityLabel: 'Rare'
    };
  }

  if (
    normalizedQuality === 'elite' &&
    (normalizedLevel === 4 || normalizedLevel === 5)
  ) {
    return {
      itemSlug: 'elite_prism',
      itemName: 'Elite Prism',
      rarity: 'epic',
      iconKey: 'elite_prism',
      quantity: normalizedLevel === 4 ? 1 : 2,
      colorLabel,
      qualityLabel: 'Elite'
    };
  }

  if (
    normalizedQuality === 'legendary' &&
    (normalizedLevel === 4 || normalizedLevel === 5)
  ) {
    return {
      itemSlug: 'solar_relic',
      itemName: 'Solar Relic',
      rarity: 'legendary',
      iconKey: 'solar_relic',
      quantity: normalizedLevel === 4 ? 1 : 2,
      colorLabel,
      qualityLabel: 'Legendary'
    };
  }

  return null;
}
