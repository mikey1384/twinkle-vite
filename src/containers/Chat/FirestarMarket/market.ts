import {
  runBuildRuntimeCoinRequest,
  type BuildRuntimeCoinDeps
} from '../../Build/PreviewPanel/helpers/buildRuntimeCoins';

export interface Point { x: number; z: number }
export type View = Point & { scale: number };
export interface Box {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  region: string;
}
export interface Plot {
  key: string;
  area: Box;
  mine: boolean;
  offers: boolean;
  owner: string | null;
  name: string | null;
}
export interface MapPage {
  box: Box;
  plots: Plot[];
  blocked: Record<string, string>;
}
export interface Region {
  id: string;
  name: string;
  location: string;
  starter: boolean;
}
export interface Market {
  version: number;
  reviewId: number;
  regions: Region[];
  maxCoordinate: number;
  plotSize: number;
  batchMaxItems: number;
  offerLimit: number;
  plotCoins: number;
  extra: number;
}
export type Mode = 'buy' | 'offer';
export type Cell = Point & {
  key: string;
  status: 'open' | 'mine' | 'held' | 'blocked';
  label: string;
  plots: Plot[];
};
export interface Scope { userId: number; channelId: number }

export function pageBox(center: Point, region: string, market: Market): Box {
  const size = market.plotSize;
  const low = Math.ceil(-market.maxCoordinate / size);
  const high = Math.floor((market.maxCoordinate + 1) / size) - 16;
  const start = (n: number) =>
    Math.max(low, Math.min(high, Math.floor(n) - 8)) * size;
  const x0 = start(center.x),
    z0 = start(center.z);
  return { region, x0, z0, x1: x0 + 16 * size - 1, z1: z0 + 16 * size - 1 };
}

export function tiles(page: MapPage, size: number): Cell[] {
  const cells: Cell[] = [];
  const { box } = page;
  for (let x = box.x0; x <= box.x1; x += size) {
    for (let z = box.z0; z <= box.z1; z += size) {
      const key = `${box.region}:${x}:${z}`;
      // A held plot can straddle or fit entirely inside a standard square.
      const plots = page.plots.filter(
        ({ area }) =>
          area.x0 < x + size &&
          area.z0 < z + size &&
          area.x1 >= x &&
          area.z1 >= z
      );
      const label = plots
        .map((p) =>
          [p.mine ? 'Yours' : p.owner || 'Held', p.name]
            .filter(Boolean)
            .join(' · ')
        )
        .join(', ');
      cells.push({
        x: x / size,
        z: z / size,
        key,
        plots,
        status: plots.length
          ? plots.every((p) => p.mine)
            ? 'mine'
            : 'held'
          : page.blocked[key]
            ? 'blocked'
            : 'open',
        label: label || page.blocked[key] || 'Unclaimed'
      });
    }
  }
  return cells;
}

export function keysFor(cell: Cell, mode: Mode) {
  return mode === 'offer'
    ? cell.plots.filter((p) => !p.mine && p.offers).map((p) => p.key)
    : cell.status === 'open'
      ? [cell.key]
      : [];
}

export function selectRange(
  current: string[],
  cells: Cell[],
  mode: Mode,
  start: Point,
  end: Point
) {
  const included = cells.filter(
    (c) =>
      c.x >= Math.min(start.x, end.x) &&
      c.x <= Math.max(start.x, end.x) &&
      c.z >= Math.min(start.z, end.z) &&
      c.z <= Math.max(start.z, end.z)
  );
  const keys = new Set(included.flatMap((c) => keysFor(c, mode)));
  const next = new Set(current);
  const remove = Array.from(keys).every((k) => next.has(k));
  for (const key of keys) {
    if (remove) next.delete(key);
    else next.add(key);
  }
  return Array.from(next);
}

export function anchored(
  view: View,
  point: Point,
  target: Point,
  scale: number
) {
  return {
    x: view.x + point.x / view.scale - target.x / scale,
    z: view.z + point.z / view.scale - target.z / scale,
    scale
  };
}

export function purchaseLimit(market: Market, region: Region) {
  return Math.min(market.batchMaxItems, market.extra + Number(region.starter));
}

export function purchaseIntent(
  keys: string[],
  market: Market,
  region: Region,
  requestId: string
) {
  if (
    !keys.length ||
    keys.length > purchaseLimit(market, region) ||
    keys.some((k) => !k.startsWith(region.id + ':')) ||
    new Set(keys).size !== keys.length
  )
    throw new Error('Check your selection again.');
  return {
    requestId,
    items: keys.map((key, i) => ({
      key,
      priceId: i === 0 && region.starter ? 'starter' : 'plot'
    }))
  };
}

export async function purchase(
  intent: ReturnType<typeof purchaseIntent>,
  userId: number,
  request: BuildRuntimeCoinDeps['request'],
  confirm: BuildRuntimeCoinDeps['confirm']
) {
  const result = await runBuildRuntimeCoinRequest(
    'coins:purchase-batch',
    intent,
    {
      live: true,
      appKey: '363',
      confirm,
      newRequestId: () => {
        throw new Error('Reopen the map and try again.');
      },
      request: async (op, params) => {
        const response = await request(op, params);
        if (response?.mode !== 'live')
          throw new Error('Refresh the map to check this purchase.');
        if (
          op === 'quote-batch' &&
          !response.alreadyCharged &&
          response.available !== false &&
          (!response.available ||
            response.itemCount !== intent.items.length ||
            !Number.isSafeInteger(response.totalCoins) ||
            response.totalCoins < 0 ||
            !Array.isArray(response.builders) ||
            !Array.isArray(response.summaryGroups))
        )
          throw new Error('The price could not be checked. Please retry.');
        return response;
      }
    }
  );
  if (
    !Array.isArray(result.receipts) ||
    result.receipts.length !== intent.items.length ||
    !Number.isSafeInteger(result.balances?.coins) ||
    !Number.isSafeInteger(result.totalCoins) ||
    !intent.items.every(({ key, priceId }, i) => {
      const receipt = result.receipts[i];
      return (
        receipt?.key === key &&
        receipt.priceId === priceId &&
        receipt.buyer?.id === userId &&
        receipt.id > 0 &&
        !receipt.preview &&
        receipt.kind === 'purchase'
      );
    })
  )
    throw new Error('Check your receipts before trying again.');
  return {
    coins: result.balances.coins as number,
    total: result.totalCoins as number
  };
}

export function ownedCard(card: any, userId: number, cardId: number) {
  return (
    !!card &&
    Number(card.id) === cardId &&
    Number(card.ownerId) === userId &&
    Number(card.isLive) === 1 &&
    Number(card.isBurned) === 0
  );
}
