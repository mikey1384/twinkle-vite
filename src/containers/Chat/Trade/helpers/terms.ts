import { batteryAmountText } from '~/helpers/battery';
import type {
  TradeBundle,
  TradeMaterial,
  TradeProjectShare,
  TradeTerms
} from '../types';

export function emptyBundle(): TradeBundle {
  return {
    coins: 0,
    battery: 0,
    cardIds: [],
    groupIds: [],
    builds: [],
    materials: [],
    projectShares: []
  };
}

export function parseTradeCoins(input: string) {
  const text = input.trim();
  if (!text) return { amount: 0, error: '' };
  if (!/^\d+$/.test(text) && !/^\d{1,3}(,\d{3})+$/.test(text)) {
    return {
      amount: 0,
      error: 'Use whole coins, such as 1,500. No decimals or minus signs.'
    };
  }
  const amount = Number(text.replaceAll(',', ''));
  if (!Number.isSafeInteger(amount) || amount > 999_999_999) {
    return { amount: 0, error: 'Enter no more than 999,999,999 coins.' };
  }
  return { amount, error: '' };
}

export function hasTradeAssets(bundle: TradeBundle) {
  return Boolean(
    bundle.coins ||
      bundle.battery ||
      bundle.cardIds.length ||
      bundle.groupIds.length ||
      bundle.builds.length ||
      bundle.materials?.length ||
      bundle.projectShares?.length
  );
}

export function summarizeBundle(bundle: TradeBundle) {
  const parts: string[] = [];
  if (bundle.coins) parts.push(`${bundle.coins.toLocaleString('en-US')} coins`);
  if (bundle.battery) parts.push(batteryAmountText(bundle.battery));
  for (const [count, label] of [
    [bundle.cardIds.length, 'card'],
    [bundle.groupIds.length, 'group'],
    [bundle.builds.length, 'app']
  ] as const) {
    if (count) parts.push(`${count} ${label}${count === 1 ? '' : 's'}`);
  }
  if (bundle.materials?.length) {
    const mats = bundle.materials.filter((m) => Number(m.quantity) > 0);
    if (mats.length === 1) {
      const m = mats[0];
      const name = m.name || m.itemSlug.replace(/_/g, ' ');
      parts.push(`${Number(m.quantity).toLocaleString('en-US')} ${name}`);
    } else if (mats.length > 1) {
      const total = mats.reduce((sum, m) => sum + Number(m.quantity || 0), 0);
      parts.push(`${total.toLocaleString('en-US')} materials`);
    }
  }
  if (bundle.projectShares?.length) {
    const shares = bundle.projectShares.filter((s) => Number(s.shares) > 0);
    if (shares.length === 1) {
      const s = shares[0];
      const name = s.title || `Project #${s.buildId}`;
      parts.push(
        `${Number(s.shares).toLocaleString('en-US')} ${name} shares`
      );
    } else if (shares.length > 1) {
      const total = shares.reduce((sum, s) => sum + Number(s.shares || 0), 0);
      parts.push(`${total.toLocaleString('en-US')} project shares`);
    }
  }
  return parts.join(' + ') || 'Nothing';
}

function normalizeProjectSharesList(raw: unknown): TradeProjectShare[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry: any) => {
      const buildId = Math.floor(Number(entry?.buildId) || 0);
      const shares = Math.max(0, Math.floor(Number(entry?.shares) || 0));
      return {
        buildId,
        shares,
        ...(entry?.title ? { title: String(entry.title) } : {}),
        ...(entry?.thumbnailUrl !== undefined
          ? { thumbnailUrl: entry.thumbnailUrl ?? null }
          : {}),
        ...(entry?.isPublic !== undefined
          ? { isPublic: Boolean(entry.isPublic) }
          : {}),
        ...(entry?.founderUserId !== undefined
          ? { founderUserId: Number(entry.founderUserId) }
          : {}),
        ...(entry?.founderUsername !== undefined
          ? { founderUsername: entry.founderUsername ?? null }
          : {}),
        ...(entry?.founderPct !== undefined
          ? { founderPct: Number(entry.founderPct) }
          : {}),
        ownershipPct:
          entry?.ownershipPct !== undefined
            ? Number(entry.ownershipPct)
            : Number(((shares / 1000) * 100).toFixed(1)),
        ...(entry?.unavailable ? { unavailable: true } : {})
      };
    })
    .filter((s) => s.buildId > 0 && s.shares > 0)
    .sort((a, b) => a.buildId - b.buildId);
}

function normalizeMaterialsList(raw: unknown): TradeMaterial[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry: any) => ({
      itemSlug: String(entry?.itemSlug || '').trim(),
      quantity: Math.max(0, Math.floor(Number(entry?.quantity) || 0)),
      ...(entry?.name ? { name: String(entry.name) } : {}),
      ...(entry?.category ? { category: String(entry.category) } : {}),
      ...(entry?.rarity ? { rarity: String(entry.rarity) } : {}),
      ...(entry?.iconKey ? { iconKey: String(entry.iconKey) } : {}),
      ...(entry?.flavorText ? { flavorText: String(entry.flavorText) } : {}),
      ...(entry?.tradable !== undefined
        ? { tradable: Boolean(entry.tradable) }
        : {}),
      ...(entry?.unavailable ? { unavailable: true } : {})
    }))
    .filter((m) => m.itemSlug && m.quantity > 0)
    .sort((a, b) => a.itemSlug.localeCompare(b.itemSlug));
}

export function normalizeBundle(bundle: any): TradeBundle {
  return {
    coins: Number(bundle?.coins) || 0,
    battery: Number(bundle?.battery) || 0,
    cardIds: [
      ...(bundle?.cardIds || bundle?.cards?.map((card: any) => card.id) || [])
    ],
    groupIds: [
      ...(bundle?.groupIds ||
        bundle?.groups?.map((group: any) => group.id) ||
        [])
    ],
    builds: bundle?.buildIds?.length
      ? bundle.buildIds.map(
          (id: number) =>
            bundle.builds?.find(
              (build: any) => Number(build.id) === Number(id)
            ) || { id, title: `App #${id}`, unavailable: true }
        )
      : [...(bundle?.builds || [])],
    materials: normalizeMaterialsList(bundle?.materials),
    projectShares: normalizeProjectSharesList(bundle?.projectShares),
    burnSummary: bundle?.burnSummary,
    cards: bundle?.cards || [],
    groups: bundle?.groups || []
  };
}

export function getViewerTradeTerms(
  transaction: any,
  viewerId: number
): TradeTerms {
  const offer = normalizeBundle(transaction.offer);
  const want = normalizeBundle(transaction.want);
  return Number(transaction.from) === Number(viewerId)
    ? { give: offer, receive: want }
    : { give: want, receive: offer };
}

export function isInterestOnlyTrade(transaction: any) {
  return (
    transaction?.type === 'trade' &&
    !hasTradeAssets(normalizeBundle(transaction.offer))
  );
}

export function tradeTermsKey(transaction: any) {
  const keys = (bundle: any) => {
    const normalized = normalizeBundle(bundle);
    return [
      normalized.coins,
      normalized.battery,
      [...normalized.cardIds].sort((a, b) => a - b),
      [...normalized.groupIds].sort((a, b) => a - b),
      normalized.builds.map((build) => Number(build.id)).sort((a, b) => a - b),
      (normalized.materials || []).map((m) => `${m.itemSlug}:${m.quantity}`),
      (normalized.projectShares || []).map((s) => `${s.buildId}:${s.shares}`)
    ];
  };
  return JSON.stringify([
    transaction?.id,
    transaction?.from,
    transaction?.to,
    transaction?.type,
    keys(transaction?.offer),
    keys(transaction?.want)
  ]);
}
