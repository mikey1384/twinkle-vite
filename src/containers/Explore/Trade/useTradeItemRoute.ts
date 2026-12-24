import { useCallback } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import type { TradeRouteState } from '~/components/Satchel/TwinkleTradeWorkspace';
import { buildTradeSearchParams, parseTradeSearchParams } from './queryParams';

// The material open on a phone lives in the URL as its own history entry, so
// the browser's Back returns to the list (and its scroll position) and a link
// can open a material directly.
//
// Tabs and categories replace each other: they are one place. Leaving an open
// material keeps its entry, so Back returns to it and never to a duplicate.
export function useTradeItemRoute() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const openItemSlug = parseTradeSearchParams(searchParams).item ?? null;
  const openedFromList = Boolean(location.state?.openedFromTradeList);

  const onOpenItemChange = useCallback(
    (item: string | null) => {
      if (item === openItemSlug) return;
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
          : { state: { ...location.state, openedFromTradeList: true } }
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
      setSearchParams(
        buildTradeSearchParams({ tab: next.tab, category: next.category }),
        { replace: !openItemSlug }
      );
    },
    [onOpenItemChange, openItemSlug, setSearchParams]
  );

  return { openItemSlug, onOpenItemChange, onTradeRouteChange };
}
