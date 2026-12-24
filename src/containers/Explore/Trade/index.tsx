import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ErrorBoundary from '~/components/ErrorBoundary';
import TwinkleTradeWorkspace, {
  type TradeRouteState
} from '~/components/Satchel/TwinkleTradeWorkspace';
import type { TradeMarketSummaryPayload } from '~/components/Satchel/types';
import { useAppContext, useKeyContext } from '~/contexts';
import { reportFeatureHealth } from '~/helpers/featureHealthBeacon';
import DiscoverMarketReport from '../Discover/DiscoverMarketReport';
import { buildTradeSearchParams, parseTradeSearchParams } from './queryParams';
import { useTradeItemRoute } from './useTradeItemRoute';

export default function Trade() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { openItemSlug, onOpenItemChange } = useTradeItemRoute();
  const userId = useKeyContext((v) => v.myState.userId);
  const loadTradeMarketSummary = useAppContext(
    (v) => v.requestHelpers.loadTradeMarketSummary
  );
  const [signedOutMarket, setSignedOutMarket] =
    useState<TradeMarketSummaryPayload | null>(null);
  const [signedOutMarketStatus, setSignedOutMarketStatus] = useState<
    'loading' | 'ready' | 'unavailable'
  >('loading');

  const { tab, category } = useMemo(
    () => parseTradeSearchParams(searchParams),
    [searchParams]
  );

  // When a signed-out visitor lands on /trade, still show the live public
  // Market Report below the sign-in callout (zero 401s).
  useEffect(() => {
    if (userId) return;
    let cancelled = false;
    setSignedOutMarketStatus('loading');
    loadTradeMarketSummary()
      .then((payload: TradeMarketSummaryPayload) => {
        if (cancelled) return;
        setSignedOutMarket(payload || null);
        setSignedOutMarketStatus(payload ? 'ready' : 'unavailable');
      })
      .catch(() => {
        if (!cancelled) {
          setSignedOutMarket(null);
          setSignedOutMarketStatus('unavailable');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [userId, loadTradeMarketSummary]);

  const handleRouteStateChange = useCallback(
    (next: TradeRouteState) => {
      if (next.tab !== tab) {
        reportFeatureHealth({
          feature: 'explore_engagement',
          outcome: 'subtab_switch',
          detail: `trade_${next.tab}`,
          attemptKey: `trade_tab:${next.tab}:${Date.now()}`
        });
      }
      if (next.tab === 'auction' && next.category !== category) {
        reportFeatureHealth({
          feature: 'explore_engagement',
          outcome: 'subtab_switch',
          detail: `trade_cat_${next.category}`,
          attemptKey: `trade_cat:${next.category}:${Date.now()}`
        });
      }
      const nextParams = buildTradeSearchParams({
        tab: next.tab,
        category: next.category
      });
      setSearchParams(nextParams, { replace: true });
    },
    [tab, category, setSearchParams]
  );

  return (
    <ErrorBoundary componentPath="Explore/Trade">
      <div data-testid="explore-trade-page">
        <TwinkleTradeWorkspace
          mode="page"
          isActive
          initialTab={tab}
          initialAuctionCategory={category}
          onRouteStateChange={handleRouteStateChange}
          openItemSlug={openItemSlug}
          onOpenItemChange={onOpenItemChange}
        />
        {!userId ? (
          <div style={{ marginTop: '20px' }}>
            <DiscoverMarketReport
              summary={signedOutMarket}
              status={signedOutMarketStatus}
              hideOpenTradeButton
            />
          </div>
        ) : null}
      </div>
    </ErrorBoundary>
  );
}
