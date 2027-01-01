import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppContext } from '~/contexts';
import type {
  AuctionHouseCommoditiesPayload,
  AuctionHouseCommodity
} from './types';

const FRESH_MS = 60_000;

// Every tradable material, owned or not, with what the Auction House has now.
// Read only once a member asks for a material's card, then kept for a minute.
export default function useMaterialCatalog(userId: number) {
  const loadAuctionHouseCommodities = useAppContext(
    (v) => v.requestHelpers.loadAuctionHouseCommodities
  );
  const [commodityBySlug, setCommodityBySlug] = useState<
    Record<string, AuctionHouseCommodity>
  >({});
  const askedAtRef = useRef(0);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadCatalog = useCallback(async () => {
    if (!userId || Date.now() - askedAtRef.current < FRESH_MS) return;
    askedAtRef.current = Date.now();
    try {
      const payload: AuctionHouseCommoditiesPayload =
        await loadAuctionHouseCommodities();
      if (!mountedRef.current) return;
      setCommodityBySlug(
        Object.fromEntries(
          (payload?.commodities || []).map((each) => [each.itemSlug, each])
        )
      );
    } catch {
      // The card still shows the usual price; the next hover asks again.
      askedAtRef.current = 0;
    }
  }, [loadAuctionHouseCommodities, userId]);

  return { commodityBySlug, loadCatalog };
}
