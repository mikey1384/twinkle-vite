import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { Link } from 'react-router-dom';
import Button from '~/components/Button';
import DropdownButton from '~/components/Buttons/DropdownButton';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import Modal from '~/components/Modal';
import { useAppContext, useKeyContext } from '~/contexts';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { applyCanonicalCoinsAndReconcile } from '~/helpers/canonicalUserCoins';
import MarketPriceChart from '~/components/Market/MarketPriceChart';
import MarketPriceGuide from '~/components/Market/MarketPriceGuide';
import MarketSparkline from '~/components/Market/MarketSparkline';
import type { MarketHistoryWindow } from '~/components/Market/types';
import { useMarketPriceHistory } from '~/components/Market/useMarketPriceHistory';
import { useRevealOnChange } from './useRevealOnChange';
import { getAuctionHouseShareholderNotice } from '~/components/Build/ProjectChannel/shareholderAskHelpers';
import { Color } from '~/constants/css';
import type { TradeMarketSummaryPayload } from './types';

export interface ProjectShareAuctionListing {
  id: number;
  buildId: number;
  title: string;
  thumbnailUrl?: string | null;
  founderUserId: number;
  founderUsername?: string | null;
  founderPct: number;
  sellerUserId: number;
  sellerUsername?: string | null;
  sellerRoleLabel: string;
  sharesTotal: number;
  sharesRemaining: number;
  ownershipPct: number;
  unitPriceCoins: number;
  totalPriceCoins: number;
  distinctPlayers: number;
  dividends30dCoins: number;
  payoutPer10Shares30d: number;
  bestBidUnitPriceCoins: number | null;
  bestBidShares?: number;
  expiresAt: number;
  createdAt: number;
  isMine: boolean;
  allowShareholderAsk?: boolean;
}

export interface ProjectShareAuctionBid {
  id: number;
  buildId: number;
  title: string;
  thumbnailUrl?: string | null;
  sharesTotal: number;
  sharesRemaining: number;
  unitPriceCoins: number;
  escrowedCoins: number;
  expiresAt: number;
}

export interface ProjectShareHolding {
  buildId: number;
  title: string;
  thumbnailUrl?: string | null;
  isFounder: boolean;
  founderFloorShares: number;
  shares: number;
  escrowedShares: number;
  availableShares: number;
  roleLabel: string;
  distinctPlayers: number;
  eligibleToList: boolean;
  eligibilityCheckFailed?: boolean;
  ineligibleReasons: string[];
  bestBidUnitPriceCoins?: number | null;
  bestBidShares?: number;
}

export interface ProjectSharesAuctionPayload {
  feeRatePercent: number;
  minDistinctPlayers: number;
  myCoins: number;
  listings: ProjectShareAuctionListing[];
  myListings: ProjectShareAuctionListing[];
  myBids: ProjectShareAuctionBid[];
  myHoldings: ProjectShareHolding[];
}

function formatRoleBadge(role: string) {
  if (role === 'founder') return 'Founder';
  if (role === 'team') return 'Team';
  return 'Backer';
}

function checkFailed(holding: ProjectShareHolding) {
  // Older servers returned no reasons when the check itself failed.
  return (
    holding.eligibilityCheckFailed ||
    (!holding.eligibleToList && !holding.ineligibleReasons.length)
  );
}

function listingNote(holding: ProjectShareHolding) {
  if (checkFailed(holding)) return 'Couldn’t check eligibility';
  if (!holding.eligibleToList) return holding.ineligibleReasons[0];
  if (!holding.availableShares) return 'No shares available to list';
  return `${holding.availableShares} available · ${addCommasToNumber(holding.distinctPlayers)} players`;
}

function ProjectPicker({
  holdings,
  selected,
  onSelect,
  showBids = false
}: {
  holdings: ProjectShareHolding[];
  selected?: ProjectShareHolding;
  onSelect: (holding: ProjectShareHolding) => void;
  showBids?: boolean;
}) {
  return (
    <div className="field" role="group" aria-label="Project">
      <span>Project</span>
      <DropdownButton
        stretch
        icon=""
        text={selected?.title || 'Choose a project'}
        trailingIcon="chevron-down"
        buttonStyle={{
          justifyContent: 'space-between',
          textAlign: 'left',
          whiteSpace: 'normal',
          overflowWrap: 'anywhere',
          paddingBlock: '0.7rem'
        }}
        listStyle={{ width: 'calc(100vw - 32px)' }}
        menuProps={holdings.map((holding) => {
          const active = holding.buildId === selected?.buildId;
          return {
            label: (
              <>
                <span className={projectOptionCls}>
                  {holding.title}
                  <small>
                    {showBids
                      ? `Best bid · ${addCommasToNumber(holding.bestBidUnitPriceCoins || 0)} Coins per share`
                      : listingNote(holding)}
                  </small>
                </span>
                {active && <Icon icon="check" />}
              </>
            ),
            style: active
              ? {
                  background: 'var(--tw-accent-soft, #eff6ff)',
                  color: 'var(--tw-accent-ink, #1d4ed8)'
                }
              : undefined,
            onClick: () => onSelect(holding)
          };
        })}
      />
    </div>
  );
}

export default function ProjectSharesAuctionTab({
  onCoinsSynced
}: {
  onCoinsSynced?: (coins: number) => void;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const loadCoins = useAppContext((v) => v.requestHelpers.loadCoins);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const loadAuctionHouseProjectShares = useAppContext(
    (v) => v.requestHelpers.loadAuctionHouseProjectShares
  );
  const listAuctionHouseProjectShares = useAppContext(
    (v) => v.requestHelpers.listAuctionHouseProjectShares
  );
  const buyAuctionHouseProjectShares = useAppContext(
    (v) => v.requestHelpers.buyAuctionHouseProjectShares
  );
  const cancelAuctionHouseProjectShareListing = useAppContext(
    (v) => v.requestHelpers.cancelAuctionHouseProjectShareListing
  );
  const createAuctionHouseProjectShareBid = useAppContext(
    (v) => v.requestHelpers.createAuctionHouseProjectShareBid
  );
  const cancelAuctionHouseProjectShareBid = useAppContext(
    (v) => v.requestHelpers.cancelAuctionHouseProjectShareBid
  );
  const instantSellAuctionHouseProjectShares = useAppContext(
    (v) => v.requestHelpers.instantSellAuctionHouseProjectShares
  );
  const loadTradeMarketSummary = useAppContext(
    (v) => v.requestHelpers.loadTradeMarketSummary
  );

  const [data, setData] = useState<ProjectSharesAuctionPayload | null>(null);
  const [sparklinesByBuildId, setSparklinesByBuildId] = useState<
    Record<number, number[]>
  >({});
  const [expandedHistoryListingId, setExpandedHistoryListingId] = useState<
    number | null
  >(null);
  const [historyWindow, setHistoryWindow] =
    useState<MarketHistoryWindow>('30d');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [busyKey, setBusyKey] = useState('');
  const feedbackRef = useRef<HTMLDivElement>(null);
  useRevealOnChange(feedbackRef, actionError || notice || loadError);

  // List My Shares modal state
  const [listModalOpen, setListModalOpen] = useState(false);
  const [selectedBuildId, setSelectedBuildId] = useState<number>(0);
  const [listSharesInput, setListSharesInput] = useState('10');
  const [listPriceInput, setListPriceInput] = useState('100');
  const [listModalError, setListModalError] = useState('');

  // Place Bid modal state
  const [bidListing, setBidListing] =
    useState<ProjectShareAuctionListing | null>(null);
  const [bidSharesInput, setBidSharesInput] = useState('10');
  const [bidPriceInput, setBidPriceInput] = useState('100');
  const [bidModalError, setBidModalError] = useState('');

  // Instant Sell to Best Bid modal state
  const [sellBidHolding, setSellBidHolding] =
    useState<ProjectShareHolding | null>(null);
  const [sellBidSharesInput, setSellBidSharesInput] = useState('10');
  const [sellBidModalError, setSellBidModalError] = useState('');

  function syncCoins(coins?: number) {
    if (typeof coins === 'number' && Number.isFinite(coins)) {
      onCoinsSynced?.(coins);
      void applyCanonicalCoinsAndReconcile({
        coins,
        loadCoins,
        onSetUserState,
        userId
      });
    }
  }

  async function refreshMarket() {
    setLoading(true);
    setLoadError('');
    try {
      const payload: ProjectSharesAuctionPayload =
        await loadAuctionHouseProjectShares();
      setData(payload);
    } catch (error: any) {
      setLoadError(
        error?.response?.data?.error ||
          error?.message ||
          'Could not load Project Shares right now.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refreshMarket();
    let cancelled = false;
    loadTradeMarketSummary()
      .then((summary: TradeMarketSummaryPayload) => {
        if (cancelled) return;
        const map: Record<number, number[]> = {};
        for (const mover of summary?.projectShares?.topMovers || []) {
          if (mover.sparkline && mover.sparkline.length >= 2) {
            map[mover.buildId] = mover.sparkline;
          }
        }
        setSparklinesByBuildId(map);
      })
      .catch(() => {
        // Optional 7d sparklines degrade cleanly
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const expandedHistoryLot = (data?.listings || []).find(
    (l) => l.id === expandedHistoryListingId
  );
  const expandedHistoryBuildId = expandedHistoryLot?.buildId ?? null;

  const expandedShareHistory = useMarketPriceHistory(
    expandedHistoryBuildId
      ? {
          assetType: 'project_share',
          buildId: expandedHistoryBuildId,
          window: historyWindow
        }
      : null,
    { enabled: Boolean(expandedHistoryBuildId) }
  );

  async function handleBuyNow(lot: ProjectShareAuctionListing) {
    if (busyKey) return;
    setBusyKey(`buy:${lot.id}`);
    setNotice('');
    setActionError('');
    try {
      const res = await buyAuctionHouseProjectShares({
        listingId: lot.id,
        shares: lot.sharesRemaining,
        maxTotalCoins: lot.totalPriceCoins,
        clientRequestId: `ah-share-buy:${userId}:${lot.id}:${Date.now()}`
      });
      syncCoins(res?.buyerCoins);
      setNotice(
        `Bought ${lot.sharesRemaining} shares of ${lot.title} for ${addCommasToNumber(lot.totalPriceCoins)} Coins (0% fee).`
      );
      await refreshMarket();
    } catch (error: any) {
      setActionError(
        error?.response?.data?.error ||
          error?.message ||
          'Could not complete that purchase.'
      );
    } finally {
      setBusyKey('');
    }
  }

  async function handleCancelListing(listingId: number) {
    if (busyKey) return;
    setBusyKey(`cancel-list:${listingId}`);
    setNotice('');
    setActionError('');
    try {
      await cancelAuctionHouseProjectShareListing(listingId);
      setNotice('Listing cancelled and your escrowed shares were returned.');
      await refreshMarket();
    } catch (error: any) {
      setActionError(
        error?.response?.data?.error ||
          error?.message ||
          'Could not cancel that listing.'
      );
    } finally {
      setBusyKey('');
    }
  }

  async function handleCancelBid(bidId: number) {
    if (busyKey) return;
    setBusyKey(`cancel-bid:${bidId}`);
    setNotice('');
    setActionError('');
    try {
      const res = await cancelAuctionHouseProjectShareBid(bidId);
      syncCoins(res?.buyerCoins);
      setNotice('Bid cancelled and your escrowed Coins were returned.');
      await refreshMarket();
    } catch (error: any) {
      setActionError(
        error?.response?.data?.error ||
          error?.message ||
          'Could not cancel that bid.'
      );
    } finally {
      setBusyKey('');
    }
  }

  async function handleSubmitListing(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedHolding || !canList || loading || busyKey) return;
    const shares = Number(listSharesInput);
    const unitPriceCoins = Number(listPriceInput);
    if (
      !Number.isInteger(shares) ||
      shares <= 0 ||
      shares > selectedHolding.availableShares
    ) {
      setListModalError(
        `Choose a whole number between 1 and ${selectedHolding.availableShares} available shares.`
      );
      return;
    }
    if (!Number.isInteger(unitPriceCoins) || unitPriceCoins <= 0) {
      setListModalError('Enter a whole Coin price per share.');
      return;
    }
    setBusyKey('list-submit');
    setNotice('');
    setListModalError('');
    try {
      await listAuctionHouseProjectShares({
        buildId: selectedHolding.buildId,
        shares,
        unitPriceCoins,
        clientRequestId: `ah-share-list:${userId}:${selectedHolding.buildId}:${Date.now()}`
      });
      setListModalOpen(false);
      setNotice(
        `Listed ${shares} shares of ${selectedHolding.title} at ${addCommasToNumber(unitPriceCoins)} Coins/share (0% fee).`
      );
      await refreshMarket();
    } catch (error: any) {
      setListModalError(
        error?.response?.data?.error ||
          error?.message ||
          'Could not create that listing.'
      );
    } finally {
      setBusyKey('');
    }
  }

  async function handleSubmitBid(e: React.FormEvent) {
    e.preventDefault();
    if (!bidListing || busyKey) return;
    const shares = Number(bidSharesInput);
    const unitPriceCoins = Number(bidPriceInput);
    if (
      !Number.isInteger(shares) ||
      shares <= 0 ||
      !Number.isInteger(unitPriceCoins) ||
      unitPriceCoins <= 0
    ) {
      setBidModalError('Enter whole numbers for shares and Coin price per share.');
      return;
    }
    setBusyKey('bid-submit');
    setNotice('');
    setBidModalError('');
    try {
      const res = await createAuctionHouseProjectShareBid({
        buildId: bidListing.buildId,
        shares,
        unitPriceCoins,
        clientRequestId: `ah-share-bid:${userId}:${bidListing.buildId}:${Date.now()}`
      });
      syncCoins(res?.buyerCoins);
      setBidListing(null);
      setNotice(
        `Placed escrowed bid for ${shares} shares of ${bidListing.title} (${addCommasToNumber(shares * unitPriceCoins)} Coins held in escrow).`
      );
      await refreshMarket();
    } catch (error: any) {
      setBidModalError(
        error?.response?.data?.error ||
          error?.message ||
          'Could not place that bid.'
      );
    } finally {
      setBusyKey('');
    }
  }

  async function handleSubmitSellToBid(e: React.FormEvent) {
    e.preventDefault();
    if (!sellBidHolding || busyKey) return;
    const maxFillable = Math.min(
      sellBidHolding.availableShares,
      sellBidHolding.bestBidShares || sellBidHolding.availableShares
    );
    const shares = Number(sellBidSharesInput);
    if (!Number.isInteger(shares) || shares <= 0 || shares > maxFillable) {
      setSellBidModalError(
        `Choose a whole number between 1 and ${maxFillable} shares.`
      );
      return;
    }
    setBusyKey('sell-bid-submit');
    setNotice('');
    setSellBidModalError('');
    try {
      const res = await instantSellAuctionHouseProjectShares({
        buildId: sellBidHolding.buildId,
        shares,
        minUnitPriceCoins: sellBidHolding.bestBidUnitPriceCoins || 1,
        clientRequestId: `ah-share-sell:${userId}:${sellBidHolding.buildId}:${Date.now()}`
      });
      syncCoins(res?.sellerCoins);
      setSellBidHolding(null);
      setNotice(
        `Sold ${res?.filledShares ?? shares} shares of ${sellBidHolding.title} to active bids for ${addCommasToNumber(res?.totalCoins ?? 0)} Coins (0% fee).`
      );
      await refreshMarket();
    } catch (error: any) {
      setSellBidModalError(
        error?.response?.data?.error ||
          error?.message ||
          'Could not sell to active bids.'
      );
    } finally {
      setBusyKey('');
    }
  }

  const holdings = data?.myHoldings || [];
  const sellableBidHoldings = holdings.filter(
    (h) =>
      h.availableShares > 0 &&
      typeof h.bestBidUnitPriceCoins === 'number' &&
      h.bestBidUnitPriceCoins > 0 &&
      (h.bestBidShares || 0) > 0
  );
  // A retry can remove or reorder projects. Never switch a listing to
  // another project without the seller's choice.
  const selectedHolding = holdings.find((h) => h.buildId === selectedBuildId);
  const canList =
    selectedHolding?.eligibleToList &&
    !checkFailed(selectedHolding) &&
    selectedHolding.availableShares > 0;
  const listings = data?.listings || [];
  const myBids = data?.myBids || [];

  if (loading && !data) {
    return (
      <div className={loadingWrapCls}>
        <Loading text="Loading Project Shares..." />
      </div>
    );
  }

  if (loadError && !data) {
    return (
      <div className={errorBannerCls} role="alert">
        <span>{loadError}</span>
        <Button
          size="sm"
          variant="outline"
          color="darkerGray"
          onClick={() => void refreshMarket()}
        >
          Try again
        </Button>
      </div>
    );
  }

  return (
    <div className={rootCls}>
      <div className={bannerHeaderCls}>
        <div className="banner-copy">
          <div className="banner-title-row">
            <h3>Project Shares</h3>
            <span className="pill pill--green">
              0% fee · Virtual Twinkle Coins
            </span>
          </div>
          <p>
            Back published Twinkle apps with virtual Coins and earn automatic
            Creator Royalties. Every listed app is live with at least{' '}
            {data?.minDistinctPlayers ?? 5} players and a locked Founder Seat
            (510+).
          </p>
        </div>
        <div className="banner-actions">
          <Button
            variant="solid"
            tone="raised"
            color="logoBlue"
            size="sm"
            uppercase={false}
            onClick={() => {
              setListModalError('');
              setSelectedBuildId(selectedHolding?.buildId || holdings[0]?.buildId || 0);
              setListModalOpen(true);
            }}
          >
            <Icon icon="tag" />
            <span style={{ marginLeft: '0.5rem' }}>List My Shares</span>
          </Button>
          {sellableBidHoldings.length > 0 && (
            <Button
              className={sellBestBidBtnCls}
              variant="outline"
              color="green"
              size="sm"
              uppercase={false}
              onClick={() => {
                const target = sellableBidHoldings[0];
                setSellBidModalError('');
                setSellBidHolding(target);
                setSellBidSharesInput(
                  String(
                    Math.min(
                      target.availableShares,
                      target.bestBidShares || target.availableShares
                    )
                  )
                );
              }}
            >
              <Icon icon="coins" />
              <span style={{ marginLeft: '0.5rem' }}>Sell to Best Bid</span>
            </Button>
          )}
          <Button
            variant="outline"
            color="darkerGray"
            tone="flat"
            size="sm"
            uppercase={false}
            disabled={loading}
            onClick={() => void refreshMarket()}
          >
            <Icon icon={loading ? 'spinner' : 'sync'} spin={loading} />
            <span style={{ marginLeft: '0.5rem' }}>
              {loading ? 'Refreshing...' : 'Refresh'}
            </span>
          </Button>
        </div>
      </div>

      <div ref={feedbackRef} className={feedbackCls}>
        {notice && (
          <div className={noticeBannerCls} role="status">
            <Icon icon="circle-check" />
            <span>{notice}</span>
          </div>
        )}
        {actionError && (
          <div className={errorBannerCls} role="alert">
            <Icon icon="exclamation-circle" />
            <span>{actionError}</span>
          </div>
        )}
        {loadError && (
          <div className={errorBannerCls} role="alert">
            <span>{loadError}</span>
          </div>
        )}
      </div>

      {listings.length === 0 ? (
        <div className={emptyCardCls}>
          <Icon icon="chart-pie" size="2x" />
          <strong>No Project Share lots listed right now</strong>
          <p>
            Creators with a live published app ({data?.minDistinctPlayers ?? 5}+
            players) can list up to 490 shares while keeping their locked 510+
            Founder Seat.
          </p>
        </div>
      ) : (
        <div className={lotListCls}>
          {listings.map((lot) => (
            <article className={lotCardCls} key={lot.id}>
              <div className="lot-top">
                <div className="lot-thumb">
                  {lot.thumbnailUrl ? (
                    <img src={lot.thumbnailUrl} alt={lot.title} />
                  ) : (
                    <div className="lot-thumb-fallback">
                      <Icon icon="laptop-code" />
                    </div>
                  )}
                  <span className="lot-players">
                    {addCommasToNumber(lot.distinctPlayers)} players
                  </span>
                </div>
                <div className="lot-main">
                  <div className="lot-head">
                    <h4 className="lot-title">{lot.title}</h4>
                    <div className={lotPriceRightCls}>
                      <MarketSparkline
                        points={sparklinesByBuildId[lot.buildId]}
                        width={54}
                        height={18}
                        ariaLabel={`${lot.title} 7-day share price trend`}
                      />
                      <span className="lot-price">
                        <Icon icon="coins" />{' '}
                        {addCommasToNumber(lot.totalPriceCoins)} Coins
                      </span>
                    </div>
                  </div>
                  <div className="lot-sub">
                    <strong>{lot.sharesRemaining} shares</strong> (
                    {lot.ownershipPct}%) ·{' '}
                    {addCommasToNumber(lot.unitPriceCoins)} Coins/share · Seller:{' '}
                    {lot.sellerUsername || `Member #${lot.sellerUserId}`} (
                    {formatRoleBadge(lot.sellerRoleLabel)})
                  </div>
                  <div className="lot-chips">
                    <span className="pill pill--gold">
                      Creator Royalties (30d):{' '}
                      {addCommasToNumber(lot.payoutPer10Shares30d)} Coins / 10
                      sh
                    </span>
                    <span className="pill pill--green">
                      <Icon icon="lock" /> Founder Seat {lot.founderPct}% (510+)
                    </span>
                    {lot.bestBidUnitPriceCoins != null && (
                      <span className="pill pill--blue">
                        Top bid:{' '}
                        {addCommasToNumber(lot.bestBidUnitPriceCoins)} Coins/sh
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {(() => {
                const noticeInfo = getAuctionHouseShareholderNotice(
                  lot.allowShareholderAsk
                );
                return (
                  <div
                    className="lot-shareholder-notice"
                    data-enabled={noticeInfo.enabled ? 'true' : 'false'}
                    data-testid={`project-share-ask-notice-${lot.id}`}
                  >
                    <strong>
                      <Icon
                        icon={noticeInfo.enabled ? 'sparkles' : 'lock'}
                      />
                      {noticeInfo.label}
                    </strong>
                    <p>{noticeInfo.detail}</p>
                  </div>
                );
              })()}

              <div className="lot-actions">
                <div className="lot-primary-group">
                  {lot.isMine ? (
                    <Button
                      variant="outline"
                      color="orange"
                      size="sm"
                      uppercase={false}
                      loading={busyKey === `cancel-list:${lot.id}`}
                      onClick={() => void handleCancelListing(lot.id)}
                    >
                      Cancel My Listing
                    </Button>
                  ) : (
                    <>
                      <Button
                        variant="solid"
                        tone="raised"
                        color="logoBlue"
                        size="sm"
                        uppercase={false}
                        loading={busyKey === `buy:${lot.id}`}
                        disabled={Boolean(busyKey)}
                        onClick={() => void handleBuyNow(lot)}
                      >
                        Buy Now · {addCommasToNumber(lot.totalPriceCoins)} Coins
                      </Button>
                      {Number(lot.founderUserId) !== Number(userId) && (
                        <Button
                          variant="outline"
                          color="darkerGray"
                          size="sm"
                          uppercase={false}
                          disabled={Boolean(busyKey)}
                          onClick={() => {
                            setBidModalError('');
                            setBidListing(lot);
                            setBidSharesInput(String(lot.sharesRemaining));
                            setBidPriceInput(
                              String(Math.max(1, lot.unitPriceCoins - 10))
                            );
                          }}
                        >
                          Place Bid (Escrow)
                        </Button>
                      )}
                    </>
                  )}
                </div>
                <div className="lot-link-group">
                  <button
                    type="button"
                    className={historyToggleBtnCls}
                    aria-expanded={expandedHistoryListingId === lot.id}
                    data-testid={`project-share-history-toggle-${lot.id}`}
                    onClick={() =>
                      setExpandedHistoryListingId((prev) =>
                        prev === lot.id ? null : lot.id
                      )
                    }
                  >
                    <Icon icon="chart-line" />
                    <span>
                      {expandedHistoryListingId === lot.id
                        ? 'Hide history'
                        : 'Price history'}
                    </span>
                  </button>
                  <Link className="play-link" to={`/app/${lot.buildId}`}>
                    <Icon icon="play" />
                    <span>Play</span>
                  </Link>
                </div>
              </div>
              {expandedHistoryListingId === lot.id ? (
                (() => {
                  const shareHasChart =
                    (expandedShareHistory.data?.series?.length ?? 0) >= 2;
                  return (
                    <div
                      className={shareHistoryWrapCls}
                      data-testid={`project-share-history-panel-${lot.id}`}
                    >
                      <MarketPriceGuide
                        data={expandedShareHistory.data}
                        loading={expandedShareHistory.loading}
                        subjectLabel={`${lot.title} share`}
                        unitLabel="Coins/sh"
                        askPrice={lot.unitPriceCoins}
                        window={!shareHasChart ? historyWindow : undefined}
                        onWindowChange={
                          !shareHasChart ? setHistoryWindow : undefined
                        }
                        compact
                      />
                      {shareHasChart ? (
                        <MarketPriceChart
                          series={expandedShareHistory.data?.series || []}
                          window={historyWindow}
                          onWindowChange={setHistoryWindow}
                          loading={
                            expandedShareHistory.loading &&
                            !expandedShareHistory.data
                          }
                          title={`${lot.title} share price`}
                          unitLabel="Coins/sh"
                          compact
                        />
                      ) : null}
                    </div>
                  );
                })()
              ) : null}
            </article>
          ))}
        </div>
      )}

      {myBids.length > 0 && (
        <section className={bidsBoxCls} aria-label="Your escrowed bids">
          <h4>Your Escrowed Bids ({myBids.length})</h4>
          <div className="bids-list">
            {myBids.map((bid) => (
              <div className="bid-row" key={bid.id}>
                <div>
                  <strong>{bid.title}</strong>
                  <div className="bid-sub">
                    {bid.sharesRemaining} shares @{' '}
                    {addCommasToNumber(bid.unitPriceCoins)} Coins/share ·{' '}
                    {addCommasToNumber(bid.escrowedCoins)} Coins in escrow
                  </div>
                </div>
                <Button
                  variant="outline"
                  color="orange"
                  size="sm"
                  uppercase={false}
                  loading={busyKey === `cancel-bid:${bid.id}`}
                  onClick={() => void handleCancelBid(bid.id)}
                >
                  Cancel &amp; Refund
                </Button>
              </div>
            ))}
          </div>
        </section>
      )}

      {listModalOpen && (
        <Modal
          modalKey="ListProjectSharesModal"
          isOpen
          size="md"
          modalLevel={2}
          title="List Project Shares (0% Fee)"
          onClose={() => !busyKey && setListModalOpen(false)}
        >
          <form className={modalFormCls} onSubmit={handleSubmitListing}>
            {listModalError && (
              <div className={errorBannerCls} role="alert">
                <Icon icon="exclamation-circle" />
                <span>{listModalError}</span>
              </div>
            )}
            {holdings.length === 0 ? (
              <div className={emptyCardCls}>
                <strong>You do not hold any Project Shares yet</strong>
                <p>
                  Publish an app in Build Studio (
                  {data?.minDistinctPlayers ?? 5}+ players) or buy shares from
                  other creators to start trading.
                </p>
              </div>
            ) : (
              <>
                <ProjectPicker
                  holdings={holdings}
                  selected={selectedHolding}
                  onSelect={(holding) => {
                    setListModalError('');
                    setSelectedBuildId(holding.buildId);
                  }}
                />
                {selectedHolding && (
                  <>
                    <div className="holding-summary">
                      <div>
                        <strong>
                          {addCommasToNumber(selectedHolding.shares)} shares owned (
                          {(selectedHolding.shares / 10).toFixed(1)}%)
                        </strong>
                        <span>
                          {[
                            selectedHolding.isFounder &&
                              `${selectedHolding.founderFloorShares} locked for the founder`,
                            selectedHolding.escrowedShares > 0 &&
                              `${selectedHolding.escrowedShares} in escrow`,
                            canList &&
                              `${selectedHolding.availableShares} available to list`
                          ].filter(Boolean).join(' · ')}
                        </span>
                      </div>
                    </div>

                    {checkFailed(selectedHolding) ? (
                      <div className="eligibility-notice" role="status">
                        <strong>We couldn’t check this project.</strong>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          loading={loading}
                          onClick={() => void refreshMarket()}
                        >
                          Try again
                        </Button>
                      </div>
                    ) : !canList ? (
                      <div className="eligibility-notice" role="status">
                        {selectedHolding.ineligibleReasons.length
                          ? selectedHolding.ineligibleReasons.map((reason) => (
                              <div key={reason}>{reason}</div>
                            ))
                          : listingNote(selectedHolding)}
                      </div>
                    ) : (
                      <>
                        <div className="field-row">
                          <label className="field">
                            <span>Shares to list</span>
                            <input
                              type="number"
                              min={1}
                              max={Math.max(1, selectedHolding.availableShares)}
                              value={listSharesInput}
                              onChange={(e) =>
                                setListSharesInput(e.target.value)
                              }
                            />
                          </label>
                          <label className="field">
                            <span>Coins per share</span>
                            <input
                              type="number"
                              min={1}
                              value={listPriceInput}
                              onChange={(e) =>
                                setListPriceInput(e.target.value)
                              }
                            />
                          </label>
                        </div>
                        <p className="calc-note">
                          Total lot price:{' '}
                          <strong>
                            {addCommasToNumber(
                              Math.max(0, Math.floor(Number(listSharesInput) || 0)) *
                                Math.max(0, Math.floor(Number(listPriceInput) || 0))
                            )}{' '}
                            Coins
                          </strong>{' '}
                          · 0% fee · Shares stay safely in escrow until sold or
                          cancelled.
                        </p>
                      </>
                    )}
                  </>
                )}

                <div className="modal-actions">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setListModalOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="solid"
                    tone="raised"
                    color="logoBlue"
                    uppercase={false}
                    loading={busyKey === 'list-submit'}
                    disabled={!canList || loading}
                  >
                    List Shares
                  </Button>
                </div>
              </>
            )}
          </form>
        </Modal>
      )}

      {bidListing && (
        <Modal
          modalKey="BidProjectSharesModal"
          isOpen
          size="sm"
          modalLevel={2}
          title={`Place Escrowed Bid · ${bidListing.title}`}
          onClose={() => !busyKey && setBidListing(null)}
        >
          <form className={modalFormCls} onSubmit={handleSubmitBid}>
            {bidModalError && (
              <div className={errorBannerCls} role="alert">
                <Icon icon="exclamation-circle" />
                <span>{bidModalError}</span>
              </div>
            )}
            <p className="calc-note">
              Your virtual Twinkle Coins stay safely in Auction House escrow
              until filled or cancelled (0% fee).
            </p>
            <div className="field-row">
              <label className="field">
                <span>Shares</span>
                <input
                  type="number"
                  min={1}
                  max={490}
                  value={bidSharesInput}
                  onChange={(e) => setBidSharesInput(e.target.value)}
                />
              </label>
              <label className="field">
                <span>Coins per share</span>
                <input
                  type="number"
                  min={1}
                  value={bidPriceInput}
                  onChange={(e) => setBidPriceInput(e.target.value)}
                />
              </label>
            </div>
            <p className="calc-note">
              Total Coins escrowed:{' '}
              <strong>
                {addCommasToNumber(
                  Math.max(0, Math.floor(Number(bidSharesInput) || 0)) *
                    Math.max(0, Math.floor(Number(bidPriceInput) || 0))
                )}{' '}
                Coins
              </strong>{' '}
              (Buy Now is {addCommasToNumber(bidListing.unitPriceCoins)}{' '}
              Coins/sh).
            </p>
            <div className="modal-actions">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setBidListing(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="solid"
                tone="raised"
                color="logoBlue"
                uppercase={false}
                loading={busyKey === 'bid-submit'}
              >
                Place Escrowed Bid
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {sellBidHolding && (
        <Modal
          modalKey="SellToBestBidModal"
          isOpen
          size="sm"
          modalLevel={2}
          title={`Sell to Best Bid · ${sellBidHolding.title}`}
          onClose={() => !busyKey && setSellBidHolding(null)}
        >
          <form className={modalFormCls} onSubmit={handleSubmitSellToBid}>
            {sellBidModalError && (
              <div className={errorBannerCls} role="alert">
                <Icon icon="exclamation-circle" />
                <span>{sellBidModalError}</span>
              </div>
            )}
            {sellableBidHoldings.length > 1 && (
              <ProjectPicker
                showBids
                holdings={sellableBidHoldings}
                selected={sellBidHolding}
                onSelect={(next) => {
                  setSellBidModalError('');
                  setSellBidHolding(next);
                  setSellBidSharesInput(
                    String(
                      Math.min(
                        next.availableShares,
                        next.bestBidShares || next.availableShares
                      )
                    )
                  );
                }}
              />
            )}
            <div className="holding-summary">
              <div>
                <strong>
                  Best Bid:{' '}
                  {addCommasToNumber(sellBidHolding.bestBidUnitPriceCoins || 0)}{' '}
                  Coins/share
                </strong>
                <span>
                  {sellBidHolding.bestBidShares || 0} shares requested ·{' '}
                  {sellBidHolding.availableShares} of your shares available
                  {sellBidHolding.isFounder
                    ? ` (Founder Seat ${sellBidHolding.founderFloorShares}+ locked)`
                    : ''}
                </span>
              </div>
            </div>
            <label className="field">
              <span>Shares to sell now</span>
              <input
                type="number"
                min={1}
                max={Math.min(
                  sellBidHolding.availableShares,
                  sellBidHolding.bestBidShares || sellBidHolding.availableShares
                )}
                value={sellBidSharesInput}
                onChange={(e) => {
                  setSellBidModalError('');
                  setSellBidSharesInput(e.target.value);
                }}
              />
            </label>
            <p className="calc-note">
              Instant 0%-fee payout at{' '}
              <strong>
                {addCommasToNumber(sellBidHolding.bestBidUnitPriceCoins || 0)}{' '}
                Coins/sh
              </strong>{' '}
              ≈{' '}
              <strong>
                {addCommasToNumber(
                  Math.max(0, Math.floor(Number(sellBidSharesInput) || 0)) *
                    (sellBidHolding.bestBidUnitPriceCoins || 0)
                )}{' '}
                Coins
              </strong>{' '}
              straight to your balance.
            </p>
            <div className="modal-actions">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setSellBidHolding(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="solid"
                tone="raised"
                color="green"
                uppercase={false}
                loading={busyKey === 'sell-bid-submit'}
              >
                Sell Now (0% Fee)
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

const rootCls = css`
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
  .pill {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.25rem 0.7rem;
    border-radius: 8px;
    font-size: 1.15rem;
    font-weight: 650;
    border: 1px solid #e2e8f0;
    background: #f8fafc;
    color: #334155;
  }
  .pill--gold {
    background: #fffbeb;
    border-color: #fde68a;
    color: #78350f;
  }
  .pill--green {
    background: #eaf8eb;
    border-color: #bbf7d0;
    color: #166534;
  }
  .pill--blue {
    background: #eaf3fe;
    border-color: #bfdbfe;
    color: #1d4ed8;
  }
`;

const loadingWrapCls = css`
  padding: 3rem 1rem;
  display: flex;
  justify-content: center;
`;

const bannerHeaderCls = css`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1.2rem;
  flex-wrap: wrap;
  padding: 1.4rem 1.6rem;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  .banner-copy {
    flex: 1 1 280px;
    min-width: 0;
  }
  .banner-title-row {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    flex-wrap: wrap;
    margin-bottom: 0.4rem;
  }
  h3 {
    margin: 0;
    font-size: 1.7rem;
    font-weight: 750;
    color: #0f172a;
  }
  p {
    margin: 0;
    font-size: 1.3rem;
    line-height: 1.45;
    color: #475569;
  }
  .banner-actions {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    flex-wrap: wrap;
  }
`;

const sellBestBidBtnCls = css`
  && {
    color: #15803d;
    border-color: #16a34a;
    @media (hover: hover) and (pointer: fine) {
      &:hover:not(:disabled) {
        background: #f0fdf4;
        border-color: #15803d;
        color: #14532d;
      }
    }
  }
`;

const feedbackCls = css`
  display: flex;
  flex-direction: column;
  gap: 8px;
  scroll-margin: 76px 0 96px;
  &:empty {
    display: none;
  }
`;

const noticeBannerCls = css`
  display: flex;
  align-items: center;
  gap: 0.8rem;
  padding: 1rem 1.3rem;
  border-radius: 10px;
  background: #eaf8eb;
  border: 1px solid #bbf7d0;
  color: #166534;
  font-size: 1.3rem;
  font-weight: 600;
`;

const errorBannerCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  padding: 1rem 1.3rem;
  border-radius: 10px;
  background: #fef2f2;
  border: 1px solid #fecaca;
  color: #b91c1c;
  font-size: 1.3rem;
  font-weight: 600;
`;

const emptyCardCls = css`
  padding: 2.8rem 1.6rem;
  border: 1px dashed #cbd5e1;
  border-radius: 14px;
  background: #f8fafc;
  color: #475569;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.7rem;
  strong {
    color: #0f172a;
    font-size: 1.5rem;
  }
  p {
    margin: 0;
    max-width: 44rem;
    font-size: 1.3rem;
    line-height: 1.5;
  }
`;

const lotListCls = css`
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
`;

const lotCardCls = css`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  box-shadow: 0 2px 0 #e2e8f0;
  padding: 1.4rem;
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
  .lot-top {
    display: flex;
    gap: 1.2rem;
    align-items: flex-start;
  }
  .lot-thumb {
    position: relative;
    width: 96px;
    height: 60px;
    border-radius: 10px;
    overflow: hidden;
    flex: 0 0 auto;
    border: 1px solid #e2e8f0;
    background: #eff6ff;
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
  }
  .lot-thumb-fallback {
    width: 100%;
    height: 100%;
    display: grid;
    place-items: center;
    color: #2563eb;
    font-size: 2rem;
  }
  .lot-players {
    position: absolute;
    left: 4px;
    bottom: 4px;
    background: rgba(15, 23, 42, 0.82);
    color: #ffffff;
    font-size: 1.05rem;
    font-weight: 700;
    padding: 0.15rem 0.5rem;
    border-radius: 6px;
  }
  .lot-main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }
  .lot-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.8rem;
    flex-wrap: wrap;
  }
  .lot-title {
    margin: 0;
    font-size: 1.6rem;
    font-weight: 750;
    color: #0f172a;
  }
  .lot-price {
    font-size: 1.5rem;
    font-weight: 800;
    color: #78350f;
    background: #fffbeb;
    border: 1px solid #fde68a;
    border-radius: 8px;
    padding: 0.25rem 0.75rem;
    white-space: nowrap;
  }
  .lot-sub {
    font-size: 1.25rem;
    color: #475569;
    line-height: 1.4;
  }
  .lot-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.55rem;
    margin-top: 0.2rem;
  }
  .lot-shareholder-notice {
    padding-top: 0.75rem;
    border-top: 1px solid #f1f5f9;
    font-size: 1.2rem;
    line-height: 1.45;
    color: ${Color.darkerGray()};
    > strong {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      color: ${Color.darkerGray()};
    }
    &[data-enabled='true'] > strong {
      color: ${Color.darkerOceanBlue()};
    }
    > p {
      margin: 0.25rem 0 0;
    }
  }
  .lot-actions {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.8rem;
    flex-wrap: wrap;
    padding-top: 0.9rem;
    border-top: 1px solid #f1f5f9;
  }
  .lot-shareholder-notice + .lot-actions {
    border-top: 0;
    padding-top: 0.25rem;
  }
  .lot-primary-group {
    display: flex;
    align-items: center;
    gap: 0.7rem;
    flex-wrap: wrap;
  }
  .play-link {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    padding: 0.55rem 1.1rem;
    border-radius: 10px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #1e293b;
    font-size: 1.25rem;
    font-weight: 700;
    text-decoration: none;
    @media (hover: hover) and (pointer: fine) {
      &:hover {
        background: #f8fafc;
      }
    }
  }
  @media (max-width: 520px) {
    .lot-top {
      flex-direction: column;
    }
    .lot-thumb {
      width: 100%;
      height: 120px;
    }
    .lot-primary-group {
      width: 100%;
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.6rem;
      > :only-child {
        grid-column: 1 / -1;
      }
      button {
        padding-left: 0.7rem !important;
        padding-right: 0.7rem !important;
        font-size: 1.2rem !important;
        white-space: nowrap;
      }
    }
    .lot-link-group {
      width: 100%;
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      button {
        min-height: 44px;
        justify-content: center;
        font-size: 1.25rem;
      }
    }
    .play-link {
      min-height: 44px;
      width: 100%;
      justify-content: center;
      grid-column: 1 / -1;
    }
  }
`;

const bidsBoxCls = css`
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 1.3rem 1.5rem;
  h4 {
    margin: 0 0 0.9rem;
    font-size: 1.45rem;
    font-weight: 750;
    color: #0f172a;
  }
  .bids-list {
    display: flex;
    flex-direction: column;
    gap: 0.8rem;
  }
  .bid-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    flex-wrap: wrap;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 0.9rem 1.1rem;
    strong {
      font-size: 1.35rem;
      color: #0f172a;
    }
  }
  .bid-sub {
    font-size: 1.2rem;
    color: #475569;
    margin-top: 0.2rem;
  }
`;

const projectOptionCls = css`
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
  small {
    display: block;
    font-size: max(1.2rem, 12px);
    font-weight: 500;
    color: var(--tw-ink-3, #475569);
  }
`;

const modalFormCls = css`
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
  .field {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    flex: 1;
    > span {
      font-size: 1.25rem;
      font-weight: 700;
      color: #1e293b;
    }
    input {
      width: 100%;
      min-height: 4rem;
      padding: 0.6rem 1rem;
      border-radius: 10px;
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #0f172a;
      font-size: 1.35rem;
    }
  }
  .field-row {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1rem;
  }
  .holding-summary {
    padding: 1rem 1.2rem;
    border-radius: 10px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    strong {
      display: block;
      font-size: 1.35rem;
      color: #0f172a;
    }
    span {
      display: block;
      margin-top: 0.2rem;
      font-size: 1.2rem;
      color: #475569;
    }
  }
  .eligibility-notice {
    padding: 1.1rem 1.2rem;
    border-radius: 10px;
    background: #fffbeb;
    border: 1px solid #fde68a;
    color: #78350f;
    font-size: 1.25rem;
    strong {
      display: block;
      margin-bottom: 0.4rem;
    }
  }
  .calc-note {
    margin: 0;
    font-size: 1.25rem;
    color: #475569;
    line-height: 1.45;
  }
  .modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: 0.8rem;
    padding-top: 0.6rem;
  }
`;

const lotPriceRightCls = css`
  display: inline-flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
`;

const historyToggleBtnCls = css`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, #ffffff);
  color: #334155;
  border-radius: 8px;
  padding: 5px 10px;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color 0.14s ease, color 0.14s ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      border-color: var(--tw-accent-border, #bfdbfe);
      color: var(--tw-accent-ink, #1d4ed8);
    }
  }
  @media (pointer: coarse) {
    min-height: 44px;
  }
`;

const shareHistoryWrapCls = css`
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid #eef2f6;
  display: flex;
  flex-direction: column;
  gap: 8px;
`;
