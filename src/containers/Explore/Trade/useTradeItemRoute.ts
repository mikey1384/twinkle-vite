import { useCallback, useEffect, useRef } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import type { TradeRouteState } from '~/components/Satchel/TwinkleTradeWorkspace';
import { buildTradeSearchParams, parseTradeSearchParams } from './queryParams';

// The material open on a phone lives in the URL as its own history entry, so
// the browser's Back returns to the list (and its scroll position) and a link
// can open a material directly.
//
// Tabs and categories replace each other: they are one place. Leaving an open
// material keeps its entry, so Back returns to it and never to a duplicate.
// The feed keeps its entry too: Back from what it opened returns to it, and so
// does pressing its tab.
export function useTradeItemRoute() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { item, tab } = parseTradeSearchParams(searchParams);
  const openItemSlug = item ?? null;
  const onFeed = tab === 'feed';
  const openedFromList = Boolean(location.state?.openedFromTradeList);
  const openedFromFeed = Boolean(location.state?.openedFromTradeFeed);
  // The material already asked for, until the URL catches up with it.
  const askedItemRef = useRef(openItemSlug);
  useEffect(() => {
    askedItemRef.current = openItemSlug;
  }, [location.key, openItemSlug]);

  const onOpenItemChange = useCallback(
    (item: string | null) => {
      if (item === openItemSlug || (item && item === askedItemRef.current)) {
        return;
      }
      if (!item && openedFromList) {
        navigate(-1);
        return;
      }
      setSearchParams(
        buildTradeSearchParams({
          tab: 'auction',
          category: 'materials',
          item
        }),
        openItemSlug || !item
          ? { replace: true, state: location.state }
          : { state: { openedFromTradeList: true } }
      );
    },
    [navigate, setSearchParams, openItemSlug, openedFromList, location.state]
  );

  const onTradeRouteChange = useCallback(
    (next: TradeRouteState) => {
      if (
        openItemSlug &&
        next.tab === 'auction' &&
        next.category === 'materials'
      ) {
        onOpenItemChange(null);
        return;
      }
      if (next.tab === 'feed') {
        if (onFeed) return;
        if (openedFromFeed) {
          navigate(-1);
          return;
        }
      }
      askedItemRef.current = next.item ?? null;
      setSearchParams(buildTradeSearchParams(next), {
        replace: !openItemSlug && !onFeed,
        // Swapping tabs keeps one entry, so it is still one Back from the feed.
        state:
          onFeed || (openedFromFeed && !openItemSlug)
            ? { openedFromTradeFeed: true }
            : null
      });
    },
    [
      navigate,
      onFeed,
      onOpenItemChange,
      openItemSlug,
      openedFromFeed,
      setSearchParams
    ]
  );

  return { openItemSlug, onOpenItemChange, onTradeRouteChange };
}
