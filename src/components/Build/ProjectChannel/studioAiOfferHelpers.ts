import type {
  TeamBatteryOffer,
  TeamBatteryOfferReceipt,
  TeamBatteryOffersViewerPayload
} from './types';

export interface BuiltInAskPayerChoice {
  key: string;
  batteryOfferId: number | null;
  label: string;
  subtitle: string;
  disabled: boolean;
}

export function computeBatteryOfferUnitsFromPercent({
  percent,
  baseBatteryUnits,
  giveableUnits
}: {
  percent: number;
  baseBatteryUnits: number;
  giveableUnits: number;
}): number {
  const safeBase = Math.max(0, Math.floor(Number(baseBatteryUnits || 0)));
  const safeGiveable = Math.max(0, Math.floor(Number(giveableUnits || 0)));
  const clampedPercent = Math.max(1, Math.min(100, Math.floor(Number(percent || 0))));
  if (safeBase <= 0 || safeGiveable <= 0) return 0;
  const rawUnits = Math.max(1, Math.floor((safeBase * clampedPercent) / 100));
  return Math.min(rawUnits, safeGiveable, safeBase);
}

export function formatOfferEnergySummary({
  units,
  baseBatteryUnits
}: {
  units: number;
  baseBatteryUnits: number;
}): string {
  const safeUnits = Math.max(0, Math.floor(Number(units || 0)));
  const safeBase = Math.max(1, Math.floor(Number(baseBatteryUnits || 1)));
  const pct = Math.max(0, Math.min(100, Math.round((safeUnits / safeBase) * 100)));
  return `${pct}% (${safeUnits.toLocaleString('en-US')} units)`;
}

/**
 * Enforces strict client-side defense-in-depth privacy & branch exclusion:
 * - Branch subchannels (`activeSubchannelId > 0`) NEVER expose Main battery offers.
 * - Founder sees ONLY offers made to them (`ownerUserId === viewerUserId`).
 * - Donor sees ONLY their own offer (`donorUserId === viewerUserId`).
 * - Unrelated teammates see zero offers.
 */
export function filterVisibleBatteryOffersForViewer({
  payload,
  viewerUserId,
  ownerUserId,
  activeSubchannelId = 0
}: {
  payload?: TeamBatteryOffersViewerPayload | null;
  viewerUserId: number;
  ownerUserId: number;
  activeSubchannelId?: number;
}): TeamBatteryOffer[] {
  if (!payload || Number(activeSubchannelId || 0) > 0) return [];
  const viewer = Number(viewerUserId || 0);
  const owner = Number(ownerUserId || 0);
  if (viewer <= 0 || owner <= 0) return [];
  const all = Array.isArray(payload.offers) ? payload.offers : [];
  if (viewer === owner) {
    return all.filter((offer) => Number(offer.ownerUserId) === owner);
  }
  return all.filter(
    (offer) =>
      Number(offer.donorUserId) === viewer &&
      Number(offer.ownerUserId) === owner
  );
}

/**
 * Enforces strict private receipt visibility (ONLY donor and founder on Main).
 */
export function filterVisibleBatteryReceiptsForViewer({
  payload,
  viewerUserId,
  ownerUserId,
  activeSubchannelId = 0
}: {
  payload?: TeamBatteryOffersViewerPayload | null;
  viewerUserId: number;
  ownerUserId: number;
  activeSubchannelId?: number;
}): TeamBatteryOfferReceipt[] {
  if (!payload || Number(activeSubchannelId || 0) > 0) return [];
  const viewer = Number(viewerUserId || 0);
  const owner = Number(ownerUserId || 0);
  if (viewer <= 0 || owner <= 0) return [];
  const receipts = Array.isArray(payload.recentReceipts)
    ? payload.recentReceipts
    : [];
  return receipts.filter(
    (receipt) =>
      Number(receipt.ownerUserId) === owner &&
      (viewer === owner || Number(receipt.donorUserId) === viewer)
  );
}

/**
 * Builds founder-only explicit payer options for a Built-in Lumine Ask on Main.
 * Disabled/empty in branch subchannels and for non-founders.
 */
export function buildBuiltInAskPayerChoices({
  batteryOffers,
  isFounder,
  activeSubchannelId = 0,
  viewerUserId = 0,
  ownerUserId = 0
}: {
  batteryOffers?: TeamBatteryOffersViewerPayload | null;
  isFounder: boolean;
  activeSubchannelId?: number;
  viewerUserId?: number;
  ownerUserId?: number;
}): BuiltInAskPayerChoice[] {
  if (!isFounder || Number(activeSubchannelId || 0) > 0) {
    return [];
  }
  const effectiveOwnerId = ownerUserId || viewerUserId;
  const visibleOffers = filterVisibleBatteryOffersForViewer({
    payload: batteryOffers,
    viewerUserId: effectiveOwnerId,
    ownerUserId: effectiveOwnerId,
    activeSubchannelId: 0
  }).filter((offer) => offer.status === 'active');

  if (visibleOffers.length === 0) {
    return [];
  }

  return [
    {
      key: 'owner',
      batteryOfferId: null,
      label: 'Built-in Lumine · My battery',
      subtitle: 'Uses your own AI Energy for this request only',
      disabled: false
    },
    ...visibleOffers.map((offer) => ({
      key: `offer-${offer.id}`,
      batteryOfferId: offer.id,
      label: `Built-in Lumine · @${offer.donorUsername}’s offer`,
      subtitle:
        offer.availableEnergyUnits > 0
          ? `Up to ${offer.availablePercent}% (${offer.availableEnergyUnits.toLocaleString('en-US')} units) left · Main only`
          : 'Unavailable right now',
      disabled: offer.availableEnergyUnits <= 0
    }))
  ];
}
