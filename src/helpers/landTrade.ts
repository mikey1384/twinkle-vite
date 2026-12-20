export interface Plot {
  key: string;
  priceId: string;
  holderId: number;
  receiptId: number;
  owner: string;
  min: number;
  max: number;
}
export type Bid = Plot & { value: string };
interface Member { id: number; username: string }
export interface Offer {
  id: number;
  key: string;
  coins: number;
  status: string;
  offerer: Member;
  holder: Member;
  takeoverAt: number;
  lapsesAt: number;
  canTakeOver: boolean;
}
export interface Trade { role: 'owner' | 'buyer'; offers: Offer[] }
export type Decision = 'sell' | 'keep' | 'withdraw' | 'takeover';
export function validBid(p: Bid) {
  const coins = Number(p.value);
  return (
    /^\d+$/.test(p.value) &&
    Number.isSafeInteger(coins) &&
    coins >= p.min &&
    coins <= p.max
  );
}
export function bidPayload(p: Bid) {
  if (!validBid(p)) throw new Error('Check each price.');
  return {
    key: p.key,
    priceId: p.priceId,
    coins: Number(p.value),
    expected: { holderId: p.holderId, receiptId: p.receiptId }
  };
}
export function plotLabel(key: string) {
  const [region, ...parts] = key.split(':');
  const [x, z, right = x + 15, bottom = z + 15] = parts.map(Number);
  const place =
    region === 'mountains1'
      ? 'Main'
      : region === 'fw3'
        ? 'Previous world'
        : region.replace(/-fw3$/, '').replaceAll('-', ' ');
  return `${place} · ${right - x + 1} × ${bottom - z + 1} at (${x}, ${z})`;
}
