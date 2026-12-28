import React, { useEffect, useRef, useState } from 'react';
import UsernameText from '~/components/Texts/UsernameText';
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
import { formatTimeRemaining } from './auctionHouseMath';
import { beginTradeRequest } from './auctionHouseMarket';
import TradeFold from './TradeFold';
import TradeReceipt, {
  REPEATED_TRADE_RECEIPT,
  type TradeReceiptInfo
} from './TradeReceipt';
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

// The one project a feed post or a link was about.
export interface FocusProject {
  buildId: number;
  title?: string;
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
  disabled,
  showBids = false
}: {
  disabled: boolean;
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
        disabled={disabled}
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
            disabled,
            label: (
              <>
                <span className={projectOptionCls}>
                  {holding.title}
                  <small>
                    {showBids
                      ? `Best offer · ${addCommasToNumber(holding.bestBidUnitPriceCoins || 0)} Coins per share`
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
  focusProject,
  onProjectFocused,
  onCoinsSynced
}: {
  focusProject?: FocusProject | null;
  onProjectFocused?: () => void;
  onCoinsSynced?: (coins: number) => void;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const twinkleCoins = useKeyContext((v) => v.myState.twinkleCoins) ?? 0;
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
  const [refreshed, setRefreshed] = useState(false);
  const [boughtLotIds, setBoughtLotIds] = useState<number[]>([]);
  const [openLotId, setOpenLotId] = useState<number | null>(null);
  const [howOpen, setHowOpen] = useState(false);
  const [focusNote, setFocusNote] = useState('');
  // Each answer shows where the tap happened: on the lot, by the member's own
  // orders, or in the open form.
  const [receipt, setReceipt] = useState<
    (TradeReceiptInfo & { place: string; index?: number }) | null
  >(null);
  const [actionError, setActionError] = useState<{
    place: string;
    index?: number;
    message: string;
  } | null>(null);
  const [busyKey, setBusyKey] = useState('');
  const busyRef = useRef(false);
  const loadSeqRef = useRef(0);
  const aliveRef = useRef(true);
  const coinsRef = useRef(twinkleCoins);
  coinsRef.current = twinkleCoins;
  const errorRef = useRef<HTMLDivElement>(null);
  useRevealOnChange(errorRef, actionError || loadError);
  useEffect(() => {
    if (!refreshed) return;
    const timer = setTimeout(() => setRefreshed(false), 2500);
    return () => clearTimeout(timer);
  }, [refreshed]);

  // List My Shares modal state
  const [listModalOpen, setListModalOpen] = useState(false);
  const [selectedBuildId, setSelectedBuildId] = useState<number>(0);
  const [listSharesInput, setListSharesInput] = useState('10');
  const [listPriceInput, setListPriceInput] = useState('');
  const [listModalError, setListModalError] = useState('');

  // Place Bid modal state
  const [bidListing, setBidListing] =
    useState<ProjectShareAuctionListing | null>(null);
  const [bidSharesInput, setBidSharesInput] = useState('10');
  const [bidPriceInput, setBidPriceInput] = useState('100');
  const [bidModalError, setBidModalError] = useState('');

  // Instant Sell to Best Bid modal state
  const [sellBidTarget, setSellBidHolding] =
    useState<ProjectShareHolding | null>(null);
  const [sellBidSharesInput, setSellBidSharesInput] = useState('10');
  const [sellBidModalError, setSellBidModalError] = useState('');

  function syncCoins(coins?: number) {
    if (typeof coins === 'number' && Number.isFinite(coins)) {
      // A refresh that starts before the next render must compare against this.
      coinsRef.current = coins;
      onCoinsSynced?.(coins);
      void applyCanonicalCoinsAndReconcile({
        coins,
        loadCoins,
        onSetUserState,
        userId
      });
    }
  }

  async function refreshMarket(announce = false) {
    const seq = ++loadSeqRef.current;
    const coinsAtStart = coinsRef.current;
    setLoading(true);
    setRefreshed(false);
    setLoadError('');
    try {
      const payload: ProjectSharesAuctionPayload =
        await loadAuctionHouseProjectShares();
      if (seq !== loadSeqRef.current || !aliveRef.current) return;
      setData(payload);
      // Coins may have moved in a trade whose answer never arrived. A balance
      // that changed while this was loading is newer, so it stays.
      if (
        userId &&
        coinsRef.current === coinsAtStart &&
        payload?.myCoins !== coinsAtStart
      ) {
        syncCoins(payload?.myCoins);
      }
      if (announce) setRefreshed(true);
    } catch (error: any) {
      if (seq !== loadSeqRef.current) return;
      setLoadError(
        error?.response?.data?.error ||
          error?.message ||
          'Could not load Project Shares right now.'
      );
    } finally {
      if (seq === loadSeqRef.current) setLoading(false);
    }
  }

  // One trade at a time. An answer that never arrived keeps its request ID,
  // so trying the same trade again can't make it happen twice.
  async function runTrade<T>({
    key,
    place,
    index,
    request,
    send,
    receiptFor,
    fallback
  }: {
    key: string;
    place: string;
    index?: number;
    request?: ReturnType<typeof beginTradeRequest>;
    send: () => Promise<T>;
    receiptFor: (result: T) => TradeReceiptInfo;
    fallback: string;
  }) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusyKey(key);
    setReceipt(null);
    setActionError(null);
    try {
      const result = await send();
      request?.settle();
      setReceipt({
        ...((result as { duplicate?: boolean } | null)?.duplicate
          ? REPEATED_TRADE_RECEIPT
          : receiptFor(result)),
        place,
        index
      });
    } catch (error: any) {
      const refused = request ? request.reject(error) : true;
      const message =
        error?.response?.data?.error || error?.message || fallback;
      // The member may have closed this lot while waiting for the answer.
      if (place.startsWith('lot:')) setOpenLotId(Number(place.slice(4)));
      setActionError({
        place,
        index,
        message: refused
          ? message
          : `${message} We can’t tell if it went through. Check your balance and tap Refresh before trying again.`
      });
    } finally {
      if (aliveRef.current) await refreshMarket();
      busyRef.current = false;
      setBusyKey('');
    }
  }

  useEffect(() => {
    aliveRef.current = true;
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
      aliveRef.current = false;
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Open the project they tapped, at its cheapest lot, once the list is here.
  useEffect(() => {
    if (!focusProject || !data) return;
    const lots = data.listings.filter(
      (l) => l.buildId === focusProject.buildId
    );
    const others = lots.filter((l) => !l.isMine);
    const [lot] = (others.length ? others : lots).sort(
      (a, b) => a.unitPriceCoins - b.unitPriceCoins
    );
    if (lot) {
      setFocusNote('');
      setExpandedHistoryListingId(null);
      setOpenLotId(lot.id);
      requestAnimationFrame(() =>
        document
          .querySelector(`[aria-controls="share-lot-${lot.id}"]`)
          ?.scrollIntoView({ block: 'center' })
      );
    } else {
      setFocusNote(
        `No shares of ${focusProject.title || 'that project'} for sale right now.`
      );
    }
    onProjectFocused?.();
  }, [focusProject, data, onProjectFocused]);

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

  async function handleBuyNow(lot: ProjectShareAuctionListing, index: number) {
    if (!userId || busyRef.current) return;
    const request = beginTradeRequest(
      userId,
      'sharebuy',
      `lot${lot.id}`,
      lot.sharesRemaining,
      lot.totalPriceCoins
    );
    await runTrade({
      key: `buy:${lot.id}`,
      place: `lot:${lot.id}`,
      index,
      request,
      send: async () => {
        const res = await buyAuctionHouseProjectShares({
          listingId: lot.id,
          shares: lot.sharesRemaining,
          maxTotalCoins: lot.totalPriceCoins,
          clientRequestId: request.id
        });
        syncCoins(res?.buyerCoins);
        // The server confirmed the sale: the receipt takes this lot's place.
        setBoughtLotIds((ids) => [...ids, lot.id]);
        return res;
      },
      receiptFor: () => ({
        title: 'Purchase complete',
        message: `Bought ${lot.sharesRemaining} shares of ${lot.title} for ${addCommasToNumber(lot.totalPriceCoins)} Coins.`
      }),
      fallback: 'Could not complete that purchase.'
    });
  }

  async function handleCancelListing(lot: ProjectShareAuctionListing) {
    await runTrade({
      key: `cancel-list:${lot.id}`,
      place: 'orders',
      send: () => cancelAuctionHouseProjectShareListing(lot.id),
      receiptFor: () => ({
        title: 'Listing cancelled',
        message: `Your ${lot.title} shares are back with you.`
      }),
      fallback: 'Could not cancel that listing.'
    });
  }

  async function handleCancelBid(bid: ProjectShareAuctionBid) {
    await runTrade({
      key: `cancel-bid:${bid.id}`,
      place: 'orders',
      send: async () => {
        const res = await cancelAuctionHouseProjectShareBid(bid.id);
        syncCoins(res?.buyerCoins);
        return res;
      },
      receiptFor: () => ({
        title: 'Offer cancelled',
        message: `Your Coins for ${bid.title} are back in your balance.`
      }),
      fallback: 'Could not cancel that offer.'
    });
  }

  async function handleSubmitListing(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || !selectedHolding || !canList || loading || busyRef.current)
      return;
    const { buildId, title, availableShares } = selectedHolding;
    const shares = Number(listSharesInput);
    const unitPriceCoins = Number(listPriceInput);
    if (!Number.isInteger(shares) || shares <= 0 || shares > availableShares) {
      setListModalError(
        `Choose a whole number between 1 and ${availableShares} available shares.`
      );
      return;
    }
    if (!Number.isInteger(unitPriceCoins) || unitPriceCoins <= 0) {
      setListModalError('Enter a whole Coin price per share.');
      return;
    }
    setListModalError('');
    const request = beginTradeRequest(
      userId,
      'sharelist',
      `app${buildId}`,
      shares,
      unitPriceCoins
    );
    await runTrade({
      key: 'list-submit',
      place: 'list',
      request,
      send: () =>
        listAuctionHouseProjectShares({
          buildId,
          shares,
          unitPriceCoins,
          clientRequestId: request.id
        }),
      receiptFor: () => ({
        title: 'Up for sale',
        message: `${shares} shares of ${title} at ${addCommasToNumber(unitPriceCoins)} Coins each. You can cancel any time.`
      }),
      fallback: 'Could not create that listing.'
    });
  }

  async function handleSubmitBid(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || !bidListing || busyRef.current) return;
    const { buildId, title } = bidListing;
    const shares = Number(bidSharesInput);
    const unitPriceCoins = Number(bidPriceInput);
    if (
      !Number.isInteger(shares) ||
      shares <= 0 ||
      !Number.isInteger(unitPriceCoins) ||
      unitPriceCoins <= 0
    ) {
      setBidModalError(
        'Enter whole numbers for shares and Coin price per share.'
      );
      return;
    }
    setBidModalError('');
    const request = beginTradeRequest(
      userId,
      'sharebid',
      `app${buildId}`,
      shares,
      unitPriceCoins
    );
    await runTrade({
      key: 'bid-submit',
      place: 'bid',
      request,
      send: async () => {
        const res = await createAuctionHouseProjectShareBid({
          buildId,
          shares,
          unitPriceCoins,
          clientRequestId: request.id
        });
        syncCoins(res?.buyerCoins);
        return res;
      },
      receiptFor: () => ({
        title: 'Offer posted',
        message: `${shares} shares of ${title} at ${addCommasToNumber(unitPriceCoins)} Coins each. ${addCommasToNumber(shares * unitPriceCoins)} Coins are set aside until it fills, you cancel, or it expires.`
      }),
      fallback: 'Could not post that offer.'
    });
  }

  async function handleSubmitSellToBid(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || !sellBidHolding || !canSellNow || busyRef.current) return;
    const { buildId, title } = sellBidHolding;
    const maxFillable = Math.min(
      sellBidHolding.availableShares,
      sellBidHolding.bestBidShares || sellBidHolding.availableShares
    );
    const shares = Number(sellBidSharesInput);
    const minUnitPriceCoins = sellBidHolding.bestBidUnitPriceCoins || 1;
    if (!Number.isInteger(shares) || shares <= 0 || shares > maxFillable) {
      setSellBidModalError(
        `Choose a whole number between 1 and ${maxFillable} shares.`
      );
      return;
    }
    setSellBidModalError('');
    const request = beginTradeRequest(
      userId,
      'sharesell',
      `app${buildId}`,
      shares,
      minUnitPriceCoins
    );
    await runTrade({
      key: 'sell-bid-submit',
      place: 'sell',
      request,
      send: async () => {
        const res = await instantSellAuctionHouseProjectShares({
          buildId,
          shares,
          minUnitPriceCoins,
          clientRequestId: request.id
        });
        syncCoins(res?.sellerCoins);
        return res;
      },
      receiptFor: (res) => ({
        title: 'Sold',
        message: `Sold ${res?.filledShares ?? shares} shares of ${title} for ${addCommasToNumber(res?.totalCoins ?? 0)} Coins.`
      }),
      fallback: 'Could not sell to active offers.'
    });
  }

  const holdings = data?.myHoldings || [];
  const sellableBidHoldings = holdings.filter(
    (h) =>
      h.availableShares > 0 &&
      typeof h.bestBidUnitPriceCoins === 'number' &&
      h.bestBidUnitPriceCoins > 0 &&
      (h.bestBidShares || 0) > 0
  );
  // Always the newest offer for the chosen app, not the one from when the form
  // opened. An app that's gone from the list has nothing left to sell.
  const sellBidHolding = sellBidTarget && {
    ...sellBidTarget,
    availableShares: 0,
    bestBidUnitPriceCoins: null,
    bestBidShares: 0,
    ...holdings.find((h) => h.buildId === sellBidTarget.buildId)
  };
  const canSellNow = sellableBidHoldings.some(
    (h) => h.buildId === sellBidTarget?.buildId
  );
  // A retry can remove or reorder projects. Never switch a listing to
  // another project without the seller's choice.
  const selectedHolding = holdings.find((h) => h.buildId === selectedBuildId);
  const canList =
    selectedHolding?.eligibleToList &&
    !checkFailed(selectedHolding) &&
    selectedHolding.availableShares > 0;
  // A bought lot never comes back, even if a slow list still has it.
  const listings = (data?.listings || []).filter(
    (l) => !boughtLotIds.includes(l.id)
  );
  const myBids = data?.myBids || [];
  const myListings = data?.myListings || [];
  const bestWanted = [...sellableBidHoldings].sort(
    (a, b) => (b.bestBidUnitPriceCoins || 0) - (a.bestBidUnitPriceCoins || 0)
  )[0];
  const minPlayers = data?.minDistinctPlayers ?? 5;

  function chooseListHolding(holding?: ProjectShareHolding) {
    clearAnswers();
    setListModalError('');
    setSelectedBuildId(holding?.buildId || 0);
    setListSharesInput(
      String(Math.max(1, Math.min(10, holding?.availableShares || 10)))
    );
    // What someone will really pay, or nothing: a made-up price sells too low.
    setListPriceInput(String(holding?.bestBidUnitPriceCoins || ''));
  }

  function openListForm() {
    chooseListHolding(selectedHolding || holdings[0]);
    setListModalOpen(true);
  }

  function openSellForm(target: ProjectShareHolding) {
    clearAnswers();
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
  }

  function openOfferForm(lot: ProjectShareAuctionListing) {
    clearAnswers();
    setBidModalError('');
    setBidListing(lot);
    setBidSharesInput(String(lot.sharesRemaining));
    setBidPriceInput(String(Math.max(1, lot.unitPriceCoins - 10)));
  }

  // A form stays open until its trade is answered, so the answer is seen.
  // Once it is, Done works right away, even while the market refreshes.
  function closeForm(close: () => void) {
    if (busyRef.current && !receipt && !actionError) return;
    clearAnswers();
    close();
  }
  const waitingForAnswer = Boolean(busyKey) && !receipt && !actionError;
  const closeListForm = () => closeForm(() => setListModalOpen(false));
  const closeOfferForm = () => closeForm(() => setBidListing(null));
  const closeSellForm = () => closeForm(() => setSellBidHolding(null));

  function clearAnswers() {
    setReceipt(null);
    setActionError(null);
  }

  function receiptAt(place: string, onDone = clearAnswers) {
    return receipt?.place === place ? (
      <TradeReceipt receipt={receipt} coins={twinkleCoins} onDone={onDone} />
    ) : null;
  }

  function errorAt(place: string, formError = '') {
    const message =
      formError || (actionError?.place === place ? actionError.message : '');
    return message ? (
      <div ref={errorRef} className={errorBannerCls} role="alert">
        <span>{message}</span>
      </div>
    ) : null;
  }

  function renderLot(lot: ProjectShareAuctionListing, index: number) {
    const place = `lot:${lot.id}`;
    const isOpen = openLotId === lot.id;
    const missingCoins = lot.totalPriceCoins - twinkleCoins;
    const noticeInfo = getAuctionHouseShareholderNotice(lot.allowShareholderAsk);
    const historyOpen = expandedHistoryListingId === lot.id;
    const shareHasChart = (expandedShareHistory.data?.series?.length ?? 0) >= 2;
    return (
      <article className={lotCardCls}>
        <button
          type="button"
          className="lot-row"
          aria-expanded={isOpen}
          aria-controls={`share-lot-${lot.id}`}
          onClick={() => {
            if (receipt?.place === place || actionError?.place === place) {
              clearAnswers();
            }
            setExpandedHistoryListingId(null);
            setOpenLotId(isOpen ? null : lot.id);
          }}
        >
          <span className="lot-thumb">
            {lot.thumbnailUrl ? (
              <img src={lot.thumbnailUrl} alt="" />
            ) : (
              <Icon icon="laptop-code" />
            )}
          </span>
          <span className="lot-copy">
            <strong>{lot.title}</strong>
            <small>
              {lot.sharesRemaining} shares ·{' '}
              {addCommasToNumber(lot.unitPriceCoins)} Coins each
            </small>
          </span>
          <span className="lot-price">
            {lot.isMine && <em>Yours</em>}
            {addCommasToNumber(lot.totalPriceCoins)} Coins
          </span>
          <Icon icon={isOpen ? 'chevron-up' : 'chevron-down'} />
        </button>
        <div id={`share-lot-${lot.id}`} className="lot-body" hidden={!isOpen}>
          {isOpen && (
            <>
              <dl className="lot-facts">
                <div>
                  <dt>You get</dt>
                  <dd>{lot.ownershipPct}% of the app</dd>
                </div>
                <div>
                  <dt>Players</dt>
                  <dd>{addCommasToNumber(lot.distinctPlayers)}</dd>
                </div>
                <div>
                  <dt>10 shares earned</dt>
                  <dd>
                    {addCommasToNumber(lot.payoutPer10Shares30d)} Coins in 30
                    days
                  </dd>
                </div>
              </dl>
                <>
                  <div className="lot-actions">
                    {lot.isMine ? (
                      <Button
                        variant="outline"
                        color="darkerGray"
                        tone="flat"
                        uppercase={false}
                        loading={busyKey === `cancel-list:${lot.id}`}
                        disabled={Boolean(busyKey)}
                        onClick={() => void handleCancelListing(lot)}
                      >
                        Cancel my listing
                      </Button>
                    ) : (
                      <>
                        <Button
                          variant="solid"
                          tone="flat"
                          color="logoBlue"
                          uppercase={false}
                          agentOwnTap
                          loading={busyKey === `buy:${lot.id}`}
                          disabled={Boolean(busyKey) || missingCoins > 0}
                          onClick={() => void handleBuyNow(lot, index)}
                        >
                          Buy {lot.sharesRemaining} shares ·{' '}
                          {addCommasToNumber(lot.totalPriceCoins)} Coins
                        </Button>
                        {Number(lot.founderUserId) !== Number(userId) && (
                          <Button
                            variant="outline"
                            color="darkerGray"
                            tone="flat"
                            uppercase={false}
                            disabled={Boolean(busyKey)}
                            onClick={() => openOfferForm(lot)}
                          >
                            Make an offer
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                  {!lot.isMine && (
                    <p className="lot-balance">
                      {missingCoins > 0
                        ? `You need ${addCommasToNumber(missingCoins)} more Coins.`
                        : `Your balance: ${addCommasToNumber(twinkleCoins)} Coins`}
                    </p>
                  )}
                </>
              {errorAt(place)}
              <div className="lot-more">
                Sold by{' '}
                {lot.sellerUsername ? (
                  <UsernameText
                    plain
                    user={{ id: lot.sellerUserId, username: lot.sellerUsername }}
                  />
                ) : (
                  `Member #${lot.sellerUserId}`
                )}{' '}
                ({formatRoleBadge(lot.sellerRoleLabel)}). The founder owns{' '}
                {lot.founderPct}% of the shares.
                {lot.bestBidUnitPriceCoins != null &&
                  ` Best offer so far: ${addCommasToNumber(lot.bestBidUnitPriceCoins)} Coins each.`}
              </div>
              <div
                className="lot-shareholder-notice"
                data-enabled={noticeInfo.enabled ? 'true' : 'false'}
                data-testid={`project-share-ask-notice-${lot.id}`}
              >
                <strong>
                  <Icon icon={noticeInfo.enabled ? 'sparkles' : 'lock'} />
                  {noticeInfo.label}
                </strong>
                <p>{noticeInfo.detail}</p>
              </div>
              <TradeFold
                title="Price history"
                summary={
                  <MarketSparkline
                    points={sparklinesByBuildId[lot.buildId]}
                    width={54}
                    height={18}
                    ariaLabel={`${lot.title} 7-day share price trend`}
                  />
                }
                open={historyOpen}
                onToggle={() =>
                  setExpandedHistoryListingId(historyOpen ? null : lot.id)
                }
              >
                <div
                  className={shareHistoryWrapCls}
                  data-testid={`project-share-history-panel-${lot.id}`}
                >
                  {expandedShareHistory.error && !expandedShareHistory.data && (
                    <p>Could not load price history. Please try again later.</p>
                  )}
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
                  {shareHasChart && (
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
                  )}
                </div>
              </TradeFold>
              <Link className="play-link" to={`/app/${lot.buildId}`}>
                <Icon icon="play" /> Play this app first
              </Link>
            </>
          )}
        </div>
      </article>
    );
  }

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

  // A lot that was bought, by this member or someone else, leaves the market.
  // Its answer keeps the lot's place.
  const answer = receipt || actionError;
  const goneLotAnswer =
    answer?.place.startsWith('lot:') &&
    !listings.some((l) => `lot:${l.id}` === answer.place)
      ? receiptAt(answer.place) || errorAt(answer.place)
      : null;
  const goneLotIndex = goneLotAnswer
    ? Math.min(answer?.index ?? 0, listings.length)
    : -1;

  // One keyed list, so the answer stays put when lots around it change.
  const lotRows = listings.map((lot, index) => (
    <React.Fragment key={`lot:${lot.id}`}>{renderLot(lot, index)}</React.Fragment>
  ));
  if (goneLotAnswer) {
    lotRows.splice(
      goneLotIndex,
      0,
      <React.Fragment key="answer">{goneLotAnswer}</React.Fragment>
    );
  }

  return (
    <div className={rootCls}>
      <div className={topRowCls}>
        <Button
          variant="solid"
          tone="flat"
          color="logoBlue"
          uppercase={false}
          disabled={Boolean(busyKey)}
          onClick={openListForm}
        >
          <Icon icon="tag" />
          <span style={{ marginLeft: '0.5rem' }}>Sell my shares</span>
        </Button>
        <Button
          variant="outline"
          color="darkerGray"
          tone="flat"
          uppercase={false}
          disabled={loading}
          onClick={() => void refreshMarket(true)}
        >
          <Icon
            icon={loading ? 'spinner' : refreshed ? 'check' : 'sync'}
            spin={loading}
          />
          <span style={{ marginLeft: '0.5rem' }}>
            {loading ? 'Refreshing...' : refreshed ? 'Up to date' : 'Refresh'}
          </span>
        </Button>
      </div>

      <span className={srOnlyCls} role="status">
        {refreshed ? 'Project Shares are up to date' : ''}
      </span>

      <p className={introCls}>
        Buy a piece of a Twinkle app. When it earns Creator Royalties, you get a
        share.
      </p>

      {bestWanted && (
        <button
          type="button"
          className={wantedRowCls}
          disabled={Boolean(busyKey)}
          onClick={() => openSellForm(bestWanted)}
        >
          <span>
            <strong>Someone wants your shares</strong>
            <small>
              {bestWanted.title} ·{' '}
              {addCommasToNumber(bestWanted.bestBidUnitPriceCoins || 0)} Coins
              each
            </small>
          </span>
          <span className="wanted-go">Sell now</span>
        </button>
      )}

      {loadError && (
        <div ref={errorRef} className={errorBannerCls} role="alert">
          <span>{loadError}</span>
          <Button
            size="sm"
            variant="outline"
            color="darkerGray"
            uppercase={false}
            onClick={() => void refreshMarket(true)}
          >
            Try again
          </Button>
        </div>
      )}

      {receiptAt('orders')}
      {errorAt('orders')}
      {(myBids.length > 0 || myListings.length > 0) && (
        <section className={ordersCls} aria-label="Your open orders">
          <h4>Your open orders</h4>
          {myBids.map((bid) => (
            <div className="order-row" key={`bid:${bid.id}`}>
              <div className="order-copy">
                <strong>
                  Buying {bid.sharesRemaining} shares of {bid.title}
                </strong>
                <span>
                  {addCommasToNumber(bid.unitPriceCoins)} Coins each ·{' '}
                  {addCommasToNumber(bid.escrowedCoins)} set aside ·{' '}
                  {formatTimeRemaining(bid.expiresAt)}
                </span>
              </div>
              <Button
                variant="outline"
                color="darkerGray"
                tone="flat"
                size="sm"
                uppercase={false}
                loading={busyKey === `cancel-bid:${bid.id}`}
                disabled={Boolean(busyKey)}
                aria-label={`Cancel offer for ${bid.title}`}
                onClick={() => void handleCancelBid(bid)}
              >
                Cancel
              </Button>
            </div>
          ))}
          {myListings.map((lot) => (
            <div className="order-row" key={`lot:${lot.id}`}>
              <div className="order-copy">
                <strong>
                  Selling {lot.sharesRemaining} shares of {lot.title}
                </strong>
                <span>
                  {addCommasToNumber(lot.unitPriceCoins)} Coins each ·{' '}
                  {formatTimeRemaining(lot.expiresAt)}
                </span>
              </div>
              <Button
                variant="outline"
                color="darkerGray"
                tone="flat"
                size="sm"
                uppercase={false}
                loading={busyKey === `cancel-list:${lot.id}`}
                disabled={Boolean(busyKey)}
                aria-label={`Cancel listing for ${lot.title}`}
                onClick={() => void handleCancelListing(lot)}
              >
                Cancel
              </Button>
            </div>
          ))}
        </section>
      )}

      {focusNote && (
        <div className={emptyCardCls} role="status">
          {focusNote}
        </div>
      )}

      {listings.length === 0 && !goneLotAnswer ? (
        <div className={emptyCardCls}>
          <Icon icon="chart-pie" size="2x" />
          <strong>No shares for sale right now</strong>
          <p>Check back later, or sell some of yours.</p>
        </div>
      ) : (
        <div className={lotListCls}>
          {lotRows}
        </div>
      )}

      <TradeFold
        title="How Project Shares work"
        open={howOpen}
        onToggle={() => setHowOpen((open) => !open)}
      >
        <ul className={howListCls}>
          <li>Every app is split into 1,000 shares. You pay with Twinkle Coins, and there is no fee.</li>
          <li>Shares earn automatic Creator Royalties when their app does.</li>
          <li>Every app for sale here is live with at least {minPlayers} players.</li>
          <li>The founder always keeps at least 510 shares, so they stay in charge.</li>
          <li>Creators can sell up to 490 shares.</li>
        </ul>
      </TradeFold>

      {listModalOpen && (
        <Modal
          modalKey="ListProjectSharesModal"
          isOpen
          size="md"
          modalLevel={2}
          title="Sell my shares"
          onClose={closeListForm}
        >
          {receiptAt('list', closeListForm) || (
          <form className={modalFormCls} onSubmit={handleSubmitListing}>
            {errorAt(
              'list',
              listModalError ||
                (selectedHolding && checkFailed(selectedHolding) ? loadError : '')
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
                  disabled={Boolean(busyKey)}
                  holdings={holdings}
                  selected={selectedHolding}
                  onSelect={chooseListHolding}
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
                              `${selectedHolding.escrowedShares} already for sale`,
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
                              placeholder="Your price"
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
                          </strong>
                          . No fee. You can cancel any time.
                        </p>
                        {sellableBidHoldings.includes(selectedHolding) && (
                          <div className="holding-summary">
                            <span>
                              Someone will pay{' '}
                              {addCommasToNumber(
                                selectedHolding.bestBidUnitPriceCoins || 0
                              )}{' '}
                              Coins a share right now.
                            </span>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              color="darkerGray"
                              tone="flat"
                              style={{ marginTop: '0.6rem', minHeight: '44px' }}
                              uppercase={false}
                              disabled={Boolean(busyKey)}
                              onClick={() => {
                                setListModalOpen(false);
                                openSellForm(selectedHolding);
                              }}
                            >
                              Sell to them
                            </Button>
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}

                <div className="modal-actions">
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={waitingForAnswer}
                    onClick={closeListForm}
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
                    disabled={!canList || loading || Boolean(busyKey)}
                  >
                    Put up for sale
                  </Button>
                </div>
              </>
            )}
          </form>
          )}
        </Modal>
      )}

      {bidListing && (
        <Modal
          modalKey="BidProjectSharesModal"
          isOpen
          size="sm"
          modalLevel={2}
          title={`Make an offer · ${bidListing.title}`}
          onClose={closeOfferForm}
        >
          {receiptAt('bid', closeOfferForm) || (
          <form className={modalFormCls} onSubmit={handleSubmitBid}>
            {errorAt('bid', bidModalError)}
            <p className="calc-note">
              When someone sells at your price, the shares are yours. Your Coins
              are set aside until then, and come back if you cancel or it expires. No
              fee.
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
              Coins set aside:{' '}
              <strong>
                {addCommasToNumber(
                  Math.max(0, Math.floor(Number(bidSharesInput) || 0)) *
                    Math.max(0, Math.floor(Number(bidPriceInput) || 0))
                )}{' '}
                Coins
              </strong>{' '}
              (buying now costs{' '}
              {addCommasToNumber(bidListing.unitPriceCoins)} each).
            </p>
            <div className="modal-actions">
              <Button
                type="button"
                variant="ghost"
                disabled={waitingForAnswer}
                onClick={closeOfferForm}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="solid"
                tone="raised"
                color="logoBlue"
                uppercase={false}
                agentOwnTap
                loading={busyKey === 'bid-submit'}
                disabled={Boolean(busyKey)}
              >
                Post offer
              </Button>
            </div>
          </form>
          )}
        </Modal>
      )}

      {sellBidHolding && (
        <Modal
          modalKey="SellToBestBidModal"
          isOpen
          size="sm"
          modalLevel={2}
          title={`Sell now · ${sellBidHolding.title}`}
          onClose={closeSellForm}
        >
          {receiptAt('sell', closeSellForm) || (
          <form className={modalFormCls} onSubmit={handleSubmitSellToBid}>
            {errorAt('sell', sellBidModalError)}
            {!canSellNow && !busyKey && (
              <p className="calc-note" role="status">
                {sellBidHolding.bestBidShares && !sellBidHolding.availableShares
                  ? 'You have no shares of this app free to sell right now.'
                  : 'No one is asking for these shares right now.'}
              </p>
            )}
            {sellableBidHoldings.length > (canSellNow ? 1 : 0) && (
              <ProjectPicker
                disabled={Boolean(busyKey)}
                showBids
                holdings={sellableBidHoldings}
                selected={sellBidHolding}
                onSelect={openSellForm}
              />
            )}
            <div className="holding-summary">
              <div>
                <strong>
                  Best offer:{' '}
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
              You get{' '}
              <strong>
                {addCommasToNumber(sellBidHolding.bestBidUnitPriceCoins || 0)}{' '}
                Coins
              </strong>{' '}
              for each share. Total:{' '}
              <strong>
                {addCommasToNumber(
                  Math.max(0, Math.floor(Number(sellBidSharesInput) || 0)) *
                    (sellBidHolding.bestBidUnitPriceCoins || 0)
                )}{' '}
                Coins
              </strong>
              . No fee.
            </p>
            <div className="modal-actions">
              <Button
                type="button"
                variant="ghost"
                disabled={waitingForAnswer}
                onClick={closeSellForm}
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
                disabled={!canSellNow || Boolean(busyKey)}
              >
                Sell now
              </Button>
            </div>
          </form>
          )}
        </Modal>
      )}
    </div>
  );
}

const rootCls = css`
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
`;

const loadingWrapCls = css`
  padding: 3rem 1rem;
  display: flex;
  justify-content: center;
`;

const topRowCls = css`
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  button {
    min-height: 44px;
    @media (max-width: 359px) {
      flex: 1 1 0;
      padding-inline: 8px !important;
      white-space: nowrap;
    }
  }
`;

const srOnlyCls = css`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`;

const introCls = css`
  margin: 0;
  font-size: 14px;
  line-height: 1.45;
  color: #475569;
`;

const wantedRowCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  min-height: 56px;
  padding: 10px 14px;
  border: 1px solid #86efac;
  border-radius: 12px;
  background: #f0fdf4;
  color: #14532d;
  font: inherit;
  text-align: left;
  cursor: pointer;
  strong,
  small {
    display: block;
    overflow-wrap: anywhere;
  }
  strong {
    font-size: 14px;
  }
  small {
    font-size: 13px;
  }
  .wanted-go {
    flex-shrink: 0;
    font-size: 14px;
    font-weight: 700;
    color: #15803d;
  }
  &:focus-visible {
    outline: 2px solid #15803d;
    outline-offset: 2px;
  }
`;

const ordersCls = css`
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  background: #ffffff;
  padding: 10px 14px 4px;
  h4 {
    margin: 0 0 2px;
    font-size: 13px;
    font-weight: 700;
    color: #475569;
  }
  .order-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 8px 0;
  }
  .order-row + .order-row {
    border-top: 1px solid #e2e8f0;
  }
  .order-copy {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  strong {
    font-size: 14px;
    color: #0f172a;
  }
  .order-copy span {
    font-size: 13px;
    color: #64748b;
  }
  button {
    flex-shrink: 0;
    min-height: 44px;
  }
`;

const howListCls = css`
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 14px;
  line-height: 1.45;
  color: #475569;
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
  scroll-margin: 76px 0 96px;
  button {
    min-height: 44px;
  }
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
  gap: 8px;
`;

const lotCardCls = css`
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  min-width: 0;
  .lot-row {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    min-height: 68px;
    padding: 10px 14px;
    border: 0;
    border-radius: 12px;
    background: transparent;
    color: #0f172a;
    font: inherit;
    text-align: left;
    cursor: pointer;
    &:focus-visible {
      outline: 2px solid var(--tw-accent, #418ceb);
      outline-offset: -2px;
    }
    > svg {
      flex-shrink: 0;
      font-size: 12px;
      color: #64748b;
    }
  }
  .lot-thumb {
    display: grid;
    place-items: center;
    flex: 0 0 auto;
    width: 64px;
    height: 44px;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    overflow: hidden;
    background: #eff6ff;
    color: #2563eb;
    font-size: 18px;
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }
  .lot-copy {
    flex: 1 1 auto;
    min-width: 0;
    strong,
    small {
      display: block;
      overflow-wrap: anywhere;
    }
    strong {
      font-size: 15px;
    }
    small {
      margin-top: 2px;
      font-size: 13px;
      color: #64748b;
    }
  }
  .lot-price {
    flex-shrink: 0;
    font-size: 14px;
    font-weight: 700;
    color: #78350f;
    text-align: right;
    em {
      display: block;
      font-size: 12px;
      font-style: normal;
      color: #64748b;
    }
  }
  /* A long price never squeezes the app's name on a phone. */
  @media (max-width: 480px) {
    .lot-row {
      display: grid;
      grid-template-columns: 64px minmax(0, 1fr) auto;
      gap: 4px 12px;
    }
    .lot-thumb {
      grid-row: 1 / 3;
    }
    .lot-price {
      grid-area: 2 / 2;
      text-align: left;
      em {
        display: inline;
        margin-right: 6px;
      }
    }
    .lot-row > svg {
      grid-area: 1 / 3 / 3 / 4;
    }
  }
  .lot-body:not([hidden]) {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 4px 14px 14px;
  }
  .lot-facts {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
    margin: 0;
    padding-top: 12px;
    border-top: 1px solid #e2e8f0;
    dt {
      font-size: 12.5px;
      color: #64748b;
    }
    dd {
      margin: 2px 0 0;
      font-size: 14px;
      font-weight: 700;
      color: #0f172a;
    }
  }
  .lot-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    button {
      flex: 1 1 160px;
      min-height: 48px;
    }
  }
  .lot-balance,
  .lot-more,
  .lot-shareholder-notice p {
    margin: 0;
    font-size: 13px;
    line-height: 1.45;
    color: #64748b;
  }
  .lot-shareholder-notice {
    font-size: 13px;
    > strong {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      margin-bottom: 2px;
      color: ${Color.darkerGray()};
    }
    &[data-enabled='true'] > strong {
      color: ${Color.darkerOceanBlue()};
    }
  }
  .play-link {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 44px;
    border: 1px solid #cbd5e1;
    border-radius: 10px;
    color: #1e293b;
    font-size: 14px;
    font-weight: 700;
    text-decoration: none;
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
      min-height: 44px;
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
    button {
      min-height: 44px;
    }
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
    button {
      min-height: 44px;
    }
  }
`;

const shareHistoryWrapCls = css`
  @media (max-width: 860px) {
    [role='group'] button {
      min-width: 44px;
      min-height: 44px;
    }
  }
  display: flex;
  flex-direction: column;
  gap: 8px;
`;
