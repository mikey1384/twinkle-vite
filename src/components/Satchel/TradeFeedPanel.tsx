import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { css, cx } from '@emotion/css';
import Button from '~/components/Button';
import FilterBar from '~/components/FilterBar';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import UsernameText from '~/components/Texts/UsernameText';
import MarketCardArt from '~/containers/Explore/Discover/MarketCardArt';
import { useAppContext, useKeyContext } from '~/contexts';
import { trackEvent } from '~/helpers/analytics';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { timeSince } from '~/helpers/timeStampHelpers';
import {
  categoryFilterBarCls,
  marketCategoryBarMobileCls,
  type AuctionCategory
} from './AuctionHousePanel';
import { getSatchelIconUri } from './itemArt';
import MaterialRecipePopover from './MaterialRecipePopover';
import { buildOwnedBySlug } from './recipeProgress';
import {
  describeFeedRow,
  feedAction,
  feedItemName,
  feedPrice,
  type TradeFeedItem,
  type TradeFeedPage,
  type TradeFeedRow
} from './tradeFeed';
import useMaterialCatalog from './useMaterialCatalog';
import type { CatalogRecipe, SatchelItem } from './types';

type FeedFilter = 'all' | AuctionCategory;

const FILTERS: Array<{ key: FeedFilter; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'materials', label: 'Materials' },
  { key: 'ai_cards', label: 'AI Cards' },
  { key: 'project_shares', label: 'Shares' }
];
const REFRESH_MS = 60_000;
// The same pause as the member names beside it.
const CARD_HOVER_MS = 500;

interface FeedState extends TradeFeedPage {
  pagesLoaded: number;
}

// Coming back to the feed shows what was there at once, then refreshes it.
let lastFeed: { userId: number; filter: FeedFilter; feed: FeedState } | null =
  null;

export default function TradeFeedPanel({
  satchelItems,
  recipes,
  onBuyMaterial,
  onSellMaterial,
  onInspectCard,
  onOpenShares,
  onOpenMyTrades
}: {
  satchelItems: SatchelItem[];
  recipes: CatalogRecipe[];
  onBuyMaterial: (itemSlug: string) => void;
  onSellMaterial: (itemSlug: string) => void;
  onInspectCard: (cardId: number) => void;
  onOpenShares: (project?: { buildId: number; title: string }) => void;
  onOpenMyTrades: () => void;
}) {
  const userId = Number(useKeyContext((v) => v.myState.userId)) || 0;
  const loadTradeFeed = useAppContext((v) => v.requestHelpers.loadTradeFeed);
  const { commodityBySlug, loadCatalog } = useMaterialCatalog(userId);
  const ownedBySlug = useMemo(
    () => buildOwnedBySlug(satchelItems),
    [satchelItems]
  );
  const [filter, setFilter] = useState<FeedFilter>(() =>
    lastFeed?.userId === userId ? lastFeed.filter : 'all'
  );
  const [feed, setFeed] = useState<FeedState | null>(() =>
    lastFeed?.userId === userId ? lastFeed.feed : null
  );
  const [failed, setFailed] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [newer, setNewer] = useState<FeedState | null>(null);
  const requestRef = useRef(0);
  const feedRef = useRef(feed);
  feedRef.current = feed;
  const loadingMoreRef = useRef(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    if (!userId || loadingMoreRef.current) return;
    const request = ++requestRef.current;
    try {
      const page: TradeFeedPage = await loadTradeFeed({ category: filter });
      if (request !== requestRef.current) return;
      const next = { ...page, pagesLoaded: 1 };
      const shown = feedRef.current;
      // Never pull rows out from under someone who has scrolled on.
      if (shown && shown.pagesLoaded > 1) {
        if (shown.rows[0]?.id !== next.rows[0]?.id) setNewer(next);
      } else {
        setFeed(next);
      }
      setFailed(false);
    } catch {
      // A quiet refresh that fails leaves the rows already there alone.
      if (request === requestRef.current && !feedRef.current) setFailed(true);
    }
  }, [filter, loadTradeFeed, userId]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, REFRESH_MS);
    return () => {
      requestRef.current++;
      window.clearInterval(timer);
    };
  }, [refresh]);

  useEffect(() => {
    if (feed) lastFeed = { userId, filter, feed };
  }, [feed, filter, userId]);

  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      className={rootCls}
      data-testid="trade-feed"
    >
      <div role="tablist" aria-label="Show in the feed">
        <FilterBar
          bordered
          className={cx(categoryFilterBarCls, marketCategoryBarMobileCls)}
          style={{ marginBottom: 0 }}
        >
          {FILTERS.map(({ key, label }) => (
            <nav
              key={key}
              role="tab"
              tabIndex={0}
              aria-selected={filter === key}
              className={filter === key ? 'active' : ''}
              onClick={() => handleFilter(key)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleFilter(key);
                }
              }}
            >
              {label}
            </nav>
          ))}
        </FilterBar>
      </div>

      {newer && (
        <div className={centerCls}>
          <Button size="sm" icon="arrow-up" onClick={handleShowNewer}>
            Show new activity
          </Button>
        </div>
      )}

      {feed ? (
        feed.rows.length ? (
          <ul className={listCls}>{feed.rows.map(renderRow)}</ul>
        ) : feed.nextCursor ? null : (
          <div className={emptyCls}>
            <p>Nothing here yet.</p>
            <p>New sales, listings and wanted posts will show up here.</p>
          </div>
        )
      ) : failed ? null : (
        <Loading />
      )}

      {failed && (
        <div className={emptyCls} role="alert">
          <p>
            {feed
              ? 'Couldn’t load more activity.'
              : 'Couldn’t load the Trade feed.'}
          </p>
          <Button
            variant="outline"
            onClick={feed?.nextCursor ? handleMore : refresh}
          >
            Try again
          </Button>
        </div>
      )}

      {feed?.nextCursor && !failed && (
        <div className={centerCls}>
          <Button variant="outline" loading={loadingMore} onClick={handleMore}>
            Show more
          </Button>
        </div>
      )}
    </div>
  );

  function handleFilter(next: FeedFilter) {
    if (next === filter) return;
    requestRef.current++;
    loadingMoreRef.current = false;
    setLoadingMore(false);
    setFeed(null);
    setNewer(null);
    setFailed(false);
    setFilter(next);
  }

  function handleShowNewer() {
    // Anything still loading belongs to the list this replaces.
    requestRef.current++;
    loadingMoreRef.current = false;
    setLoadingMore(false);
    setFailed(false);
    setFeed(newer);
    setNewer(null);
    rootRef.current?.focus({ preventScroll: true });
  }

  async function handleMore() {
    if (!feed?.nextCursor || loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    const request = ++requestRef.current;
    setLoadingMore(true);
    setFailed(false);
    try {
      const page: TradeFeedPage = await loadTradeFeed({
        category: filter,
        cursor: feed.nextCursor
      });
      if (request !== requestRef.current) return;
      const seen = new Set(feed.rows.map((row) => row.id));
      setFeed({
        rows: [...feed.rows, ...page.rows.filter((row) => !seen.has(row.id))],
        nextCursor: page.nextCursor,
        pagesLoaded: feed.pagesLoaded + 1
      });
    } catch {
      if (request === requestRef.current) setFailed(true);
    } finally {
      if (request === requestRef.current) {
        loadingMoreRef.current = false;
        setLoadingMore(false);
      }
    }
  }

  function handleOpen(row: TradeFeedRow, item: TradeFeedItem) {
    trackEvent('trade_action', { action: `feed_${row.kind}` });
    if (item.aiCard) return onInspectCard(item.aiCard.cardId);
    if (!item.itemSlug) {
      return onOpenShares(
        item.buildId ? { buildId: item.buildId, title: item.label } : undefined
      );
    }
    if (row.count === 1 && row.member.id === userId && row.kind !== 'sale') {
      return onOpenMyTrades();
    }
    if (row.kind === 'wanted' && row.member.id !== userId && canSell(item)) {
      return onSellMaterial(item.itemSlug);
    }
    onBuyMaterial(item.itemSlug);
  }

  function canSell(item: TradeFeedItem) {
    return satchelItems.some(
      (owned) =>
        owned.itemSlug === item.itemSlug &&
        owned.tradable &&
        owned.availableQuantity > 0
    );
  }

  // Hover or tap a material for its card, like the member names.
  function renderMaterial(
    item: TradeFeedItem,
    children: React.ReactNode,
    trigger: Pick<
      React.ComponentProps<typeof MaterialRecipePopover>,
      'as' | 'className' | 'tabbable'
    >
  ) {
    const itemSlug = item.itemSlug || '';
    const owned = satchelItems.find((each) => each.itemSlug === itemSlug);
    const known = commodityBySlug[itemSlug] || owned;
    return (
      <MaterialRecipePopover
        item={{
          ...known,
          rarity: item.rarity || known?.rarity || 'common',
          itemSlug,
          name: known?.name || item.label,
          iconKey: item.iconKey || known?.iconKey || itemSlug
        }}
        recipes={recipes}
        ownedBySlug={ownedBySlug}
        ownedItem={owned}
        hoverDelayMs={CARD_HOVER_MS}
        onWanted={loadCatalog}
        {...trigger}
        ariaLabel={
          trigger.as === 'hover' ? undefined : `${known?.name || item.label} details`
        }
      >
        {children}
      </MaterialRecipePopover>
    );
  }

  function renderRow(row: TradeFeedRow) {
    const [item] = row.items;
    const single = row.count === 1;
    const { verb, what, detail, showPartner } = describeFeedRow(row, userId);
    const action = feedAction(row, userId, canSell(item));
    return (
      <li key={row.id} className={rowCls} data-kind={row.kind}>
        {item.itemSlug ? (
          renderMaterial(item, <ItemArt item={item} />, {
            className: artTriggerCls,
            tabbable: false
          })
        ) : (
          <ItemArt item={item} />
        )}
        <div className="copy">
          <div className="line">
            <UsernameText
              color="#0f172a"
              user={row.member as any}
              displayedName={row.member.id === userId ? 'You' : undefined}
            />{' '}
            {verb}{' '}
            {isOneMaterial(row) ? (
              renderMaterial(item, what, { as: 'text', className: nameCls })
            ) : (
              <b>{what}</b>
            )}
          </div>
          <div className="detail">
            {detail}
            {showPartner && row.partner && (
              <>
                {row.kind === 'sale' ? ' from ' : ' to '}
                <UsernameText
                  color="#475569"
                  user={row.partner as any}
                  displayedName={row.partner.id === userId ? 'you' : undefined}
                />
              </>
            )}
            {detail || (showPartner && row.partner) ? ' · ' : ''}
            {timeSince(row.createdAt)}
          </div>
          {!single && (
            <div className="items">
              {row.items.map((each, i) => {
                const pill = (
                  <button
                    key={i}
                    type="button"
                    aria-label={`${feedItemName(each)}, ${feedPrice(each)}`}
                    onClick={() => handleOpen(row, each)}
                  >
                    <span>{feedItemName(each)}</span>
                    <Icon icon="coins" style={{ color: '#d97706' }} />
                    {addCommasToNumber(each.priceCoins)}
                  </button>
                );
                return each.itemSlug ? (
                  <React.Fragment key={i}>
                    {renderMaterial(each, pill, {
                      as: 'hover',
                      className: 'pill'
                    })}
                  </React.Fragment>
                ) : (
                  pill
                );
              })}
              {row.count > row.items.length && (
                <span className="rest">
                  and {addCommasToNumber(row.count - row.items.length)} more
                </span>
              )}
            </div>
          )}
        </div>
        {single && (
          <Button
            size="sm"
            className="act"
            aria-label={`${action.label}: ${row.member.username}, ${what}`}
            variant={action.strong ? 'solid' : 'outline'}
            onClick={() => handleOpen(row, item)}
          >
            {action.label}
          </Button>
        )}
      </li>
    );
  }
}

// "8 Ink Dust", even when it went at several prices.
function isOneMaterial(row: TradeFeedRow) {
  const slug = row.items[0].itemSlug;
  return (
    !!slug &&
    row.count === row.items.length &&
    row.items.every((item) => item.itemSlug === slug)
  );
}

function ItemArt({ item }: { item: TradeFeedItem }) {
  if (item.aiCard) {
    return (
      <div className="art card">
        <MarketCardArt card={item.aiCard} width={44} />
      </div>
    );
  }
  const src = item.itemSlug
    ? getSatchelIconUri(item.iconKey || item.itemSlug)
    : item.thumbnailUrl;
  return (
    <div className="art">
      {src ? <img src={src} alt="" /> : <Icon icon="chart-pie" />}
    </div>
  );
}

const focusRing = `
  &:focus-visible {
    outline: 2px solid var(--tw-accent, #418ceb);
    outline-offset: 2px;
    border-radius: 4px;
  }
`;

const nameCls = css`
  font-weight: 700;
  cursor: pointer;
  touch-action: manipulation;
  ${focusRing}
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      text-decoration: underline;
      text-underline-offset: 3px;
    }
  }
`;

const artTriggerCls = css`
  flex: 0 0 44px;
  align-self: flex-start;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
  ${focusRing}
`;

const rootCls = css`
  &:focus {
    outline: none;
  }
`;

const listCls = css`
  list-style: none;
  margin: 12px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const centerCls = css`
  display: flex;
  justify-content: center;
  margin-top: 14px;
`;

const emptyCls = css`
  padding: 32px 16px;
  text-align: center;
  color: #475569;
  font-size: 15px;
  line-height: 1.5;
  p {
    margin: 0 0 8px;
  }
`;

const rowCls = css`
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  padding: 12px;
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: 12px;
  background: #ffffff;

  .art {
    flex: 0 0 44px;
    width: 44px;
    height: 44px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 10px;
    overflow: hidden;
    background: #f1f5f9;
    color: #64748b;
    font-size: 18px;
    align-self: flex-start;
  }
  .art img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .art.card {
    height: auto;
    border-radius: 4px;
    background: none;
  }
  .copy {
    flex: 1 1 0;
    min-width: 0;
  }
  .line,
  .detail {
    overflow-wrap: anywhere;
  }
  .line {
    color: #0f172a;
    font-size: 15px;
    line-height: 1.4;
  }
  .detail {
    margin-top: 2px;
    color: #475569;
    font-size: 13px;
    line-height: 1.45;
  }
  .items {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin-top: 8px;
  }
  .items .pill {
    display: inline-flex;
    max-width: 100%;
  }
  .items button {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    max-width: 100%;
    min-height: 40px;
    padding: 0 12px;
    border: 1px solid #cbd5e1;
    border-radius: 10px;
    background: #ffffff;
    color: #0f172a;
    font-family: inherit;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
  }
  .items button span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .items button:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 2px;
  }
  @media (hover: hover) and (pointer: fine) {
    .items button:hover {
      border-color: #94a3b8;
    }
  }
  .rest {
    color: #475569;
    font-size: 13px;
  }
  .act {
    flex-shrink: 0;
    min-height: 44px;
    white-space: nowrap;
  }
  @media (max-width: 480px) {
    gap: 10px;
    padding: 10px;
    .act {
      padding-inline: 10px;
      font-size: 13px;
    }
  }
  /* The narrowest phones: names get the full width, the button goes under. */
  @media (max-width: 374px) {
    flex-wrap: wrap;
    .copy {
      flex-basis: calc(100% - 54px);
    }
    .act {
      margin-left: 54px;
    }
  }
`;
