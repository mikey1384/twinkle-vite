import type { AuctionHouseBuyOrder, MyAuctionHousePayload } from './types';

type RefundBatch = Pick<MyAuctionHousePayload, 'coins' | 'refundedCoins' | 'hasMoreExpiredBuyOrders'>;

// Both the activity read and the reclaim endpoint can refund a batch. After
// draining a continuation, read activity again for the updated order history.
export async function loadSettledTradeActivity({
  readActivity,
  reclaim,
  applyCoins,
  isCurrent
}: {
  readActivity: () => Promise<MyAuctionHousePayload>;
  reclaim: () => Promise<RefundBatch>;
  applyCoins: (coins: number) => void;
  isCurrent: () => boolean;
}) {
  let refundedCoins = 0;
  const reclaimedItems: MyAuctionHousePayload['reclaimedItems'] = [];
  function reconcile(batch: RefundBatch) {
    if (typeof batch.coins === 'number') applyCoins(batch.coins);
    refundedCoins += batch.refundedCoins ?? 0;
  }

  while (isCurrent()) {
    const activity = await readActivity();
    if (!isCurrent()) return null;
    reconcile(activity);
    reclaimedItems.push(...(activity.reclaimedItems || []));
    if (!activity.hasMoreExpiredBuyOrders) {
      return { activity, refundedCoins, reclaimedItems };
    }
    let batch: RefundBatch;
    do {
      batch = await reclaim();
      if (!isCurrent()) return null;
      reconcile(batch);
    } while (batch.hasMoreExpiredBuyOrders);
  }
  return null;
}

export function buyOrderQuantityLabel(order: Pick<AuctionHouseBuyOrder, 'status' | 'qtyTotal' | 'qtyRemaining'>) {
  if (order.status === 'active') return `${order.qtyRemaining} of ${order.qtyTotal} still wanted`;
  if (order.status === 'filled') return `${order.qtyTotal} filled`;
  return `${order.qtyTotal} originally requested`;
}

// Plain-words summary of what a settled read handed back to the member.
export function describeSettledTrades({
  reclaimedItems,
  refundedCoins
}: {
  reclaimedItems: MyAuctionHousePayload['reclaimedItems'];
  refundedCoins: number;
}) {
  const notes: string[] = [];
  if (reclaimedItems.length > 0) {
    const summary = reclaimedItems
      .map((r) => `${r.quantity}× ${r.itemName}`)
      .join(', ');
    notes.push(`Returned expired listings to your Satchel: ${summary}.`);
  }
  if (refundedCoins > 0) {
    notes.push(
      `Refunded ${refundedCoins.toLocaleString('en-US')} Coins from expired buy orders.`
    );
  }
  return notes.join(' ');
}
