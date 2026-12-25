import { actionPanel } from './actionPanel';
import { trackEvent } from '~/helpers/analytics';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Modal from '~/components/Modal';
import ModalFooter from '~/components/Modal/Footer';
import Button from '~/components/Button';
import AICard from '~/components/AICard';
import OfferModal from './OfferModal';
import UsernameText from '~/components/Texts/UsernameText';
import FilterBar from '~/components/FilterBar';
import SellModal from './SellModal';
import ConfirmModal from '~/components/Modals/ConfirmModal';
import Loading from '~/components/Loading';
import { socket } from '~/constants/sockets/api';
import {
  useAppContext,
  useChatContext,
  useKeyContext,
  useNotiContext
} from '~/contexts';
import { applyCanonicalCoinsAndReconcile } from '~/helpers/canonicalUserCoins';
import { Color, mobileMaxWidth } from '~/constants/css';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import { returnCardBurnXP } from '~/constants/defaultValues';
import { isTotalMysteryQuality } from '~/components/AICard/totalMysteryGlow';
import { getAICardDisplayWord } from '~/helpers/aiCardDisplay';
import {
  getConfirmedAICardImageTerminalState,
  getConfirmedAICardImageState,
  getViewerAICardOffer,
  normalizeAICardId
} from '~/helpers/aiCardCanonicalUpdates';
import { css } from '@emotion/css';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Icon from '~/components/Icon';
import Offers from './Offers';
import { getVisibleOfferGroups } from './Offers/helpers';
import UnlistedMenu from './UnlistedMenu';
import { DistilledCardPanel } from './DistilledYieldReveal';
import CardHistory, { AcquisitionLine } from './CardHistory';
import { useCardHistory } from './useCardHistory';
import CraftedBadge, { useCardCraftBadges } from './CraftedBadge';
import ListedMenu from './ListedMenu';
import AICardDetails from '~/components/AICardDetails';
import SaveCardControl from './SaveCardControl';
import { savedAICardsPath } from '~/contexts/Explore/savedAICards';
import { aiCardsQueryWithout } from '~/helpers/guideTour';
import ShareButton from '~/components/Buttons/ShareButton';
import MarketPriceChart from '~/components/Market/MarketPriceChart';
import MarketPriceGuide from '~/components/Market/MarketPriceGuide';
import type { MarketHistoryWindow } from '~/components/Market/types';
import { useMarketPriceHistory } from '~/components/Market/useMarketPriceHistory';
import { waitForSocketAuthReady } from '~/helpers/socketAuthReady';
import { useAgentScreenState } from '~/helpers/websiteAgentScreenState';

const cardPagerClass = css`
  display: inline-flex;
  align-items: center;
  height: var(--tw-btn-h-sm, calc(34 * var(--px)));
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: 10px;
  background: var(--tw-surface, #ffffff);
  padding: calc(2 * var(--px));
  flex: none;
`;

const cardPagerLinkClass = css`
  display: inline-flex;
  align-items: center;
  gap: calc(4 * var(--px));
  height: calc(28 * var(--px));
  padding: 0 calc(10 * var(--px));
  border-radius: 8px;
  font-family: var(--tw-font-ui);
  font-size: calc(13 * var(--px));
  font-weight: 600;
  color: var(--tw-body, #334155);
  text-decoration: none;
  white-space: nowrap;
  transition:
    background-color 0.15s var(--tw-ease),
    color 0.15s var(--tw-ease);

  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: var(--tw-well-hover, #f1f5f9);
      color: var(--tw-ink, #0f172a);
      text-decoration: none;
    }
  }

  &:focus-visible {
    outline: none;
    box-shadow: 0 0 0 3px var(--tw-accent-ring);
  }
`;

const cardPagerSepClass = css`
  width: 1px;
  height: calc(16 * var(--px));
  background: var(--tw-line, #e2e8f0);
  margin: 0 calc(1 * var(--px));
`;

type CardImageStage =
  | 'not_started'
  | 'validating_style'
  | 'prompt_ready'
  | 'calling_openai'
  | 'in_progress'
  | 'generating'
  | 'partial_image'
  | 'downloading'
  | 'uploading'
  | 'completed'
  | 'error';

interface CardImageGenStatus {
  cardId?: number;
  stage: CardImageStage;
  partialImageB64?: string;
  imageUrl?: string;
  message?: string;
}

function labelFromStage(stage: CardImageStage, callingOpenAITime: number) {
  switch (stage) {
    case 'not_started':
      return 'Generate Image';
    case 'validating_style':
      return 'Checking your vibe...';
    case 'prompt_ready':
      return 'Cooking up ideas...';
    case 'calling_openai':
    case 'in_progress':
    case 'generating':
    case 'partial_image':
      if (callingOpenAITime < 20) {
        return `Generating...`;
      } else if (callingOpenAITime < 50) {
        return `Still generating... Hang tight!`;
      } else {
        return `Still working on it...`;
      }
    case 'downloading':
      return 'Rendering pixels...';
    case 'uploading':
      return 'Finalizing...';
    case 'completed':
      return 'Finishing touches...';
    case 'error':
      return 'Try Again';
    default:
      return 'Generating...';
  }
}

// Keep the classic horizontal desktop layout (Card | Details | Menu) whenever
// the dialog has >= 66rem of content width. AICardModal trims AICardDetails'
// outer side padding and widens the dialog up to 96rem so all three columns fit
// side-by-side on desktop without squeezing Details or clipping Menu buttons.
const qualityBadges: Record<string, { ink: string; background: string; border: string }> = {
  common: { ink: '#334155', background: '#f8fafc', border: '#cbd5e1' },
  superior: { ink: '#166534', background: '#dcfce7', border: '#4ade80' },
  rare: { ink: '#1d4ed8', background: '#dbeafe', border: '#60a5fa' },
  elite: { ink: '#9a3412', background: '#ffedd5', border: '#fb923c' },
  legendary: { ink: '#92400e', background: '#fef3c7', border: '#f59e0b' },
  black: { ink: '#f8fafc', background: '#0f172a', border: '#475569' }
};

const THREE_COLUMN_MIN_WIDTH = '66rem';

export default function AICardModal({
  cardId,
  modalOverModal: _modalOverModal,
  onNavigate,
  onHide
}: {
  cardId: number;
  modalOverModal?: boolean;
  onNavigate?: (path: string) => void;
  onHide: () => any;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const { colorKey: linkColorKey } = useRoleColor('link', {
    fallback: 'logoBlue'
  });
  const { colorKey: userLinkColorKey } = useRoleColor('userLink', {
    fallback: linkColorKey || 'logoBlue'
  });
  const linkColor =
    linkColorKey && linkColorKey in Color ? linkColorKey : 'logoBlue';
  const userLinkColor =
    userLinkColorKey && userLinkColorKey in Color
      ? userLinkColorKey
      : linkColor;
  const userId = useKeyContext((v) => v.myState.userId);
  const twinkleCoins = useKeyContext((v) => v.myState.twinkleCoins);
  const signinModalShown = useKeyContext((v) => v.myState.signinModalShown);
  const deleteAICardOffer = useAppContext(
    (v) => v.requestHelpers.deleteAICardOffer
  );
  const hideAICardOffer = useAppContext(
    (v) => v.requestHelpers.hideAICardOffer
  );
  const generateAICardImage = useAppContext(
    (v) => v.requestHelpers.generateAICardImage
  );
  const loadAICardImageStatus = useAppContext(
    (v) => v.requestHelpers.loadAICardImageStatus
  );
  const getOffersForCard = useAppContext(
    (v) => v.requestHelpers.getOffersForCard
  );
  const getIncomingCardOffers = useAppContext(
    (v) => v.requestHelpers.getIncomingCardOffers
  );
  const loadAICard = useAppContext((v) => v.requestHelpers.loadAICard);
  const loadCoins = useAppContext((v) => v.requestHelpers.loadCoins);
  const onUpdateAICard = useChatContext((v) => v.actions.onUpdateAICard);
  const onLoadIncomingOffers = useChatContext(
    (v) => v.actions.onLoadIncomingOffers
  );
  const onUpdateMostRecentAICardOfferTimeStamp = useChatContext(
    (v) => v.actions.onUpdateMostRecentAICardOfferTimeStamp
  );
  const onWithdrawOutgoingOffer = useChatContext(
    (v) => v.actions.onWithdrawOutgoingOffer
  );
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const onUpdateAICardOfferCheckTimeStamp = useAppContext(
    (v) => v.user.actions.onUpdateAICardOfferCheckTimeStamp
  );
  const onUpdateTodayStats = useNotiContext(
    (v) => v.actions.onUpdateTodayStats
  );
  const card = useChatContext((v) => v.state.cardObj[cardId]);
  const myOffer = getViewerAICardOffer(card?.myOffer, userId);
  const cardRef = useRef(card);
  cardRef.current = card;
  const badge = qualityBadges[card?.quality ?? 'common'] ?? qualityBadges.common;
  const craftBadges = useCardCraftBadges(cardId);
  const [readVersion, setReadVersion] = useState(0);
  const detailKey = `${userId || 0}:${cardId}:${readVersion}`;
  const [detail, setDetail] = useState<{
    key: string;
    status: 'ready' | 'missing' | 'error';
  } | null>(null);
  const status = detail?.key === detailKey ? detail.status : 'loading';
  const loading = status === 'loading';
  const [purchaseNotice, setPurchaseNotice] = useState('');
  const [withdrawOfferId, setWithdrawOfferId] = useState<number | null>(null);
  const [usermenuShown, setUsermenuShown] = useState(false);
  const [activeTab, setActiveTab] = useState('myMenu');
  const [offerModalShown, setOfferModalShown] = useState(false);
  const [sellModalShown, setSellModalShown] = useState(false);
  const [priceHistoryOpen, setPriceHistoryOpen] = useState(false);
  const [priceHistoryWindow, setPriceHistoryWindow] =
    useState<MarketHistoryWindow>('30d');
  const [imageGenerationError, setImageGenerationError] = useState('');
  const [pendingImageRequestCardIds, setPendingImageRequestCardIds] = useState<
    Set<number>
  >(() => new Set());

  const [callingOpenAITime, setCallingOpenAITime] = useState(0);
  const [prevCardId, setPrevCardId] = useState(null);
  const [nextCardId, setNextCardId] = useState(null);
  const [offers, setOffers] = useState<any[]>([]);
  const [hiddenOfferIds, setHiddenOfferIds] = useState<number[]>([]);
  const [offersLoaded, setOffersLoaded] = useState(false);
  const [offersLoadMoreShown, setOffersLoadMoreShown] = useState(false);
  const userSwitchedTab = useRef(false);
  const isMountedRef = useRef(true);
  const flippedCard = useRef<number | null>(null);
  const cardIdRef = useRef(cardId);
  const userIdRef = useRef(userId);
  const offerReloadRequestIdRef = useRef(0);
  const pendingImageRequestCardIdsRef = useRef(new Set<number>());
  const pendingCanonicalImageReconciliationCardIdsRef = useRef(
    new Set<number>()
  );
  const canonicalImageReconciliationInFlightCardIdsRef = useRef(
    new Set<number>()
  );
  const cardOwnerId = Number(card?.ownerId || card?.owner?.id || 0) || null;
  const userIsOwner = !!userId && cardOwnerId === userId;
  cardIdRef.current = cardId;
  userIdRef.current = userId;
  const visibleOfferGroups = useMemo(
    () => getVisibleOfferGroups(offers, userIsOwner ? hiddenOfferIds : []),
    [hiddenOfferIds, offers, userIsOwner]
  );
  const highestActiveOfferPrice = useMemo(
    () =>
      offers.reduce(
        (highestPrice, offer) =>
          Math.max(highestPrice, Number(offer.price || 0)),
        0
      ),
    [offers]
  );
  const visibleSellOfferPrice = useMemo(
    () => (visibleOfferGroups.length ? visibleOfferGroups[0].price : 0),
    [visibleOfferGroups]
  );
  const cardIsLive = useMemo(() => {
    return Number(card?.isLive) === 1;
  }, [card?.isLive]);
  const isHiddenTotalMystery = useMemo(
    () =>
      isTotalMysteryQuality(card?.quality) ||
      (Boolean(card?.isTotalMystery) && Boolean(card?.isMystery)),
    [card?.quality, card?.isTotalMystery, card?.isMystery]
  );
  const classPriceHistory = useMarketPriceHistory(
    card?.id && !card.isBurned && cardIsLive && !isHiddenTotalMystery
      ? {
          assetType: 'ai_card',
          quality: card.quality || null,
          level: card.level ?? null,
          window: priceHistoryWindow
        }
      : null,
    {
      enabled: Boolean(
        card?.id && !card.isBurned && cardIsLive && !isHiddenTotalMystery
      )
    }
  );

  const generatingImage = useMemo(() => {
    return (
      pendingImageRequestCardIds.has(cardId) ||
      !!card?.imageGenerationInProgress ||
      !!card?.isImageGenerating
    );
  }, [
    cardId,
    card?.imageGenerationInProgress,
    card?.isImageGenerating,
    pendingImageRequestCardIds
  ]);
  const showMenuTabs = useMemo(() => {
    return !!card?.id && !card?.isBurned && cardIsLive && !generatingImage;
  }, [card?.id, card?.isBurned, cardIsLive, generatingImage]);
  const cardHistory = useCardHistory({
    cardId,
    marketKey: `${cardOwnerId}:${card?.isListed ? card.askPrice : ''}`,
    enabled:
      showMenuTabs &&
      status === 'ready' &&
      (userIsOwner || activeTab === 'history')
  });
  const acquisition = userIsOwner
    ? cardHistory.data?.acquisition || null
    : null;
  const progressStage: CardImageGenStatus['stage'] = useMemo(() => {
    if (card?.isImageGenerating) {
      return 'generating';
    }
    return (
      (card?.imageGenerationStage as CardImageGenStatus['stage']) ||
      'not_started'
    );
  }, [card?.imageGenerationStage, card?.isImageGenerating]);

  // The open card as its modal shows it (word, level, quality, owner, listing,
  // offers, image status), for Zero and Ciel; a hidden mystery quality stays
  // the server's "???" and no offerer is named.
  useAgentScreenState(
    'aiCard',
    card?.id
      ? {
          id: card.id,
          word: getAICardDisplayWord(card).slice(0, 500) || null,
          level: card.level ?? null,
          quality: card.quality ?? null,
          owner: card.owner?.username || null,
          ownedByYou: userIsOwner,
          burned: !!card.isBurned,
          isListed: !!card.isListed,
          askPrice: card.isListed ? (card.askPrice ?? null) : null,
          offerCount: visibleOfferGroups.reduce(
            (count, group) => count + (group.users?.length || 0),
            0
          ),
          topOfferPrice: visibleOfferGroups.length
            ? Math.max(...visibleOfferGroups.map((group) => group.price))
            : null,
          hasImage: !!card.imagePath,
          imageGeneration: generatingImage
            ? progressStage
            : imageGenerationError
              ? 'error'
              : null,
          imageGenerationError: imageGenerationError
            ? String(imageGenerationError).slice(0, 500)
            : null
        }
      : null
  );

  useEffect(() => {
    // Ensure we are in the notification room to receive stream events
    // This is idempotent and guards cases where the global socket join
    // may not have completed before opening this modal.
    isMountedRef.current = true;
    let cancelled = false;
    if (userId) {
      void enterNotificationChannel(userId);
    }
    socket.on('connect', handleTransportAvailable);
    window.addEventListener('online', handleTransportAvailable);
    return () => {
      cancelled = true;
      isMountedRef.current = false;
      socket.off('connect', handleTransportAvailable);
      window.removeEventListener('online', handleTransportAvailable);
    };

    function handleTransportAvailable() {
      if (userId) {
        void enterNotificationChannel(userId);
      }
    }

    async function enterNotificationChannel(nextUserId: number) {
      try {
        await waitForSocketAuthReady(nextUserId);
        if (cancelled) return;
        socket.emit('enter_my_notification_channel', nextUserId);
        void reconcileQueuedCanonicalImageStates();
      } catch {
        // A later online/socket-connect event retries queued reconciliation.
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const burnXP = useMemo<number | string>(() => {
    // A hidden quality's burn value would give the quality away, so show ???
    // until the card is revealed.
    if (isTotalMysteryQuality(card?.quality)) return '???';
    return returnCardBurnXP({
      cardLevel: card?.level,
      cardQuality: card?.quality
    });
  }, [card?.level, card?.quality]);

  useEffect(() => {
    setPurchaseNotice('');
    setWithdrawOfferId(null);
    setOfferModalShown(false);
    setSellModalShown(false);
    setPrevCardId(null);
    setNextCardId(null);
  }, [cardId, userId]);

  useEffect(() => {
    let cancelled = false;
    void init();
    return () => {
      cancelled = true;
    };

    async function init() {
      const prior = cardRef.current;
      try {
        const { card, prevCardId, nextCardId } = await loadAICard(cardId, userId);
        if (cancelled) return;
        if (!card) {
          setDetail({ key: detailKey, status: 'missing' });
          return;
        }
        if (Number(card.id) !== Number(cardId)) throw new Error('Unexpected card');
        // A sale or listing event during the read may already have advanced
        // the market. Read again instead of writing an older quote over it.
        const current = cardRef.current;
        if (prior && current && (
          prior.ownerId !== current.ownerId ||
          prior.isListed !== current.isListed ||
          prior.askPrice !== current.askPrice ||
          prior.isBurned !== current.isBurned ||
          prior.myOffer?.id !== current.myOffer?.id
        )) {
          setReadVersion((version) => version + 1);
          return;
        }
        setPrevCardId(prevCardId);
        setNextCardId(nextCardId);
        onUpdateAICard({
          cardId: card.id,
          newState: { ...card, myOffer: getViewerAICardOffer(card.myOffer, userId) }
        });
        setDetail({ key: detailKey, status: 'ready' });
        if (
          Number(card.ownerId) === Number(userId) &&
          Number(card.isLive) === 1 &&
          card.isImageGenerating
        ) {
          queueCanonicalImageStateReconciliation(card.id);
        }
      } catch {
        if (!cancelled) setDetail({ key: detailKey, status: 'error' });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardId, userId, detailKey]);

  useEffect(() => {
    reloadCardOffers({ showLoading: true, updateActiveTab: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardId, cardOwnerId, userId]);

  useEffect(() => {
    socket.on('ai_card_offer_posted', handleAICardOfferPosted);
    socket.on('ai_card_offer_cancelled', handleAICardOfferCancel);
    socket.on('ai_card_sold', handleAICardSold);
    socket.on('ai_card_offer_hidden', handleAICardOfferHidden);

    function handleAICardOfferPosted({ card }: { card: any }) {
      if (card?.id === cardId) {
        reloadCardOffers({ fromWriter: true });
      }
    }
    function handleAICardOfferCancel({
      cardId: eventCardId
    }: {
      cardId: number;
    }) {
      if (eventCardId === cardId) {
        reloadCardOffers({ fromWriter: true });
      }
    }
    function handleAICardOfferHidden({
      ownerId,
      cardId: eventCardId
    }: {
      ownerId: number;
      cardId: number;
    }) {
      if (ownerId === userId && eventCardId === cardId) {
        reloadCardOffers({ fromWriter: true });
      }
    }

    function handleAICardSold({ card }: { card: any }) {
      if (card?.id === cardId) {
        reloadCardOffers({ fromWriter: true });
      }
    }

    return function cleanUp() {
      socket.off('ai_card_offer_posted', handleAICardOfferPosted);
      socket.off('ai_card_offer_cancelled', handleAICardOfferCancel);
      socket.off('ai_card_sold', handleAICardSold);
      socket.off('ai_card_offer_hidden', handleAICardOfferHidden);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cardId, userId, userIsOwner]);

  useEffect(() => {
    let intervalId: ReturnType<typeof setInterval>;
    const isActiveStage = [
      'calling_openai',
      'in_progress',
      'generating',
      'partial_image'
    ].includes(progressStage);
    if (isActiveStage) {
      intervalId = setInterval(() => {
        setCallingOpenAITime((time) => time + 1);
      }, 1000);
    } else {
      setCallingOpenAITime(0);
    }
    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [progressStage]);

  // Streaming is handled globally in useAPISocket. No local socket listener needed.

  useEffect(() => {
    if (card?.imagePath) {
      setCallingOpenAITime(0);
    }
  }, [card?.imagePath]);

  useEffect(() => {
    setCallingOpenAITime(0);
    setImageGenerationError('');
  }, [cardId]);

  const rootPath = useMemo(() => {
    return location.pathname.replace(/\/$/, '');
  }, [location.pathname]);

  const buttonLabel = useMemo(
    () => labelFromStage(progressStage, callingOpenAITime),
    [progressStage, callingOpenAITime]
  );

  const detailError = status === 'error' && (
    <div role="alert" style={{ textAlign: 'center', fontSize: '1.5rem' }}>
      <p>Couldn’t load the latest card details.</p>
      <Button size="sm" onClick={() => setReadVersion((version) => version + 1)}>
        Try again
      </Button>
    </div>
  );

  return (
    <Modal
      modalKey="AICardModal"
      isOpen
      onClose={onHide}
      size="lg"
      style={{ maxWidth: 'min(96rem, 94vw)' }}
      bodyPadding="clamp(1.6rem, 2.4vw, 2.4rem)"
      closeOnBackdropClick={!(usermenuShown || signinModalShown)}
      header={
        <div>
          Card #{cardId}{' '}
          {card && !card.isBurned && (
            <div
              style={{
                display: 'inline',
                fontWeight: 'normal',
                fontSize: '1.3rem'
              }}
            >
              (owned by{' '}
              <UsernameText
                color={Color[userLinkColor]()}
                onMenuShownChange={setUsermenuShown}
                displayedName={
                  card.ownerId === userId ? 'you' : card.owner?.username
                }
                user={{
                  username: card.owner?.username,
                  id: card.ownerId
                }}
              />
              )
            </div>
          )}
        </div>
      }
    >
      <div
        className={css`
          width: 100%;
          padding-bottom: 1.6rem;
          container-type: inline-size;
          container-name: ai-card-modal;
        `}
      >
        {status === 'missing' ? (
          <h3>This card is unavailable</h3>
        ) : card ? (
          <>
          <div
            className={css`
              display: grid;
              height: auto;
              width: 100%;
              /* The menu column keeps a comfortable 24rem on wide modals so
                 List for sale / Burn / Distill never clip. */
              grid-template-columns:
                auto minmax(0, 1.15fr) minmax(24rem, 1fr);
              column-gap: 1.8rem;
              grid-row-gap: 1.8rem;
              /* Only stack the Menu underneath on narrow/mobile dialogs where
                 three side-by-side columns genuinely cannot fit. */
              @container ai-card-modal (max-width: ${THREE_COLUMN_MIN_WIDTH}) {
                grid-template-columns: auto minmax(0, 1fr);
              }
              @media (max-width: ${mobileMaxWidth}) {
                grid-template-columns: auto minmax(0, 1fr);
                column-gap: 0;
                grid-template-rows: auto auto;
              }
            `}
          >
            <div
              className={css`
                grid-column: span 1;
                grid-row: span 1;
                display: flex;
                justify-content: center;
                align-items: center;
                padding: 0.8rem 0.8rem;
                /* Bound the tilted corners inside the scrollport on tall screens. */
                .card {
                  max-width: 26rem;
                  max-height: 39rem;
                }
                @media (max-width: ${mobileMaxWidth}) {
                  grid-column: 1;
                  padding: 0.8rem 0.6rem;
                }
              `}
            >
              <AICard key={card.id} card={card} fullSize flippable touchTilt onFlipChange={flipped => {
                if (flipped && flippedCard.current !== card.id) {
                  flippedCard.current = card.id;
                  trackEvent('ai_card_action', {action:'flip'});
                }
              }} />
            </div>
            <div
              className={css`
                grid-column: span 1;
                grid-row: span 1;
                display: flex;
                flex-direction: column;
                min-width: 0;
                .ai-card-details {
                  justify-content: center;
                  gap: 14px;
                  padding: 16px 6px;
                  overflow-wrap: anywhere;
                  > div:first-child {
                    flex-grow: 0;
                    gap: 18px;
                  }
                }
                .ai-card-details__quality {
                  margin: 0;
                  padding: 5px 10px;
                  border-radius: 8px;
                  background: ${badge.background};
                  border: 1px solid ${badge.border};
                  color: ${badge.ink};
                  > b[style] {
                    color: inherit !important;
                  }
                  font: 650 11px/1.4 var(--tw-font-ui, sans-serif);
                  letter-spacing: 0.09em;
                  text-transform: uppercase;
                }
                .ai-card-details__prompt {
                  margin: 0;
                  padding: 0 6px;
                  font-size: 1.65rem;
                  line-height: 1.55;
                  color: var(--tw-ink, #0f172a);
                  text-wrap: pretty;
                }
                .ai-card-details__meta {
                  margin: 0;
                  color: var(--tw-muted, #475569);
                  font: 600 13px/1.6 var(--tw-font-ui, sans-serif);
                  > div {
                    display: inline;
                    font: inherit;
                    color: inherit;
                    text-shadow: none;
                    letter-spacing: normal;
                  }
                  > div + div::before {
                    content: ' · ';
                  }
                }
                .ai-card-details__summoned {
                  margin: 0;
                  padding: 0;
                  font-size: 12px;
                  line-height: 1.5;
                  color: var(--tw-muted, #64748b);
                }
                @media (max-width: ${mobileMaxWidth}) {
                  .ai-card-details {
                    gap: 8px;
                    padding: 8px 4px;
                    > div:first-child { gap: 10px; }
                  }
                  .ai-card-details__prompt { font-size: 1.3rem; padding: 0; }
                  .ai-card-details__meta, .ai-card-details__summoned { font-size: 11px; }
                  grid-column: 2;
                }
              `}
            >
              {/* Fills the column like before; the craft badge (if any)
                  gets its own space below instead of overflowing it. */}
              <AICardDetails
                style={{
                  gridColumn: 'span 1',
                  gridRow: 'span 1',
                  height: 'auto',
                  flexGrow: 1
                }}
                card={card}
              />
              {acquisition && showMenuTabs ? (
                <AcquisitionLine
                  acquisition={acquisition}
                  onClick={() => {
                    userSwitchedTab.current = true;
                    setActiveTab('history');
                  }}
                />
              ) : null}
              {craftBadges.map((badge) => (
                <CraftedBadge
                  key={`${badge.kind}-${badge.buildId}-${badge.craftedAt}`}
                  badge={badge}
                  isBurned={!!card.isBurned}
                  replace={!!onNavigate}
                  onNavigate={onNavigate ? undefined : onHide}
                />
              ))}
            </div>
            <div
              className={css`
                grid-column: span 1;
                grid-row: span 1;
                min-width: 0;
                box-sizing: border-box;
                @container ai-card-modal (max-width: ${THREE_COLUMN_MIN_WIDTH}) {
                  grid-column: 1 / -1;
                  grid-row: 2;
                }
                @media (max-width: ${mobileMaxWidth}) {
                  grid-column: 1 / -1;
                  grid-row: 2;
                }
              `}
            >
              {!card.isBurned && cardIsLive && (
                <SaveCardControl
                  card={card}
                  onViewSaved={() => handleNavigate(savedAICardsPath)}
                />
              )}
              {purchaseNotice && (
                <p role="status" style={{ fontSize: '1.4rem' }}>{purchaseNotice}</p>
              )}
              {showMenuTabs && status === 'ready' ? (
                <FilterBar bordered>
                  <nav
                    className={activeTab === 'myMenu' ? 'active' : ''}
                    onClick={() => {
                      userSwitchedTab.current = true;
                      setActiveTab('myMenu');
                    }}
                  >
                    Menu
                  </nav>
                  <nav
                    className={activeTab === 'offers' ? 'active' : ''}
                    onClick={() => {
                      userSwitchedTab.current = true;
                      setActiveTab('offers');
                    }}
                  >
                    Offers
                  </nav>
                  <nav
                    className={activeTab === 'history' ? 'active' : ''}
                    onClick={() => {
                      userSwitchedTab.current = true;
                      setActiveTab('history');
                    }}
                  >
                    History
                  </nav>
                </FilterBar>
              ) : null}
              {detailError || (loading ? (
                <Loading />
              ) : activeTab === 'offers' ? (
                <Offers
                  cardId={cardId}
                  getOffersForCard={getOffersForCard}
                  offers={offers}
                  hiddenOfferIds={hiddenOfferIds}
                  onHideOffer={handleHideOffer}
                  onSetOffers={setOffers}
                  onSetLoadMoreShown={setOffersLoadMoreShown}
                  onSetOfferModalShown={setOfferModalShown}
                  ownerId={cardOwnerId || 0}
                  onSetActiveTab={setActiveTab}
                  loaded={offersLoaded}
                  loadMoreShown={offersLoadMoreShown}
                  onUserMenuShownChange={setUsermenuShown}
                  usermenuShown={usermenuShown}
                />
              ) : activeTab === 'history' && showMenuTabs ? (
                <CardHistory
                  data={cardHistory.data}
                  failed={cardHistory.failed}
                  myId={userId}
                  onRetry={cardHistory.onRetry}
                  onUserMenuShownChange={setUsermenuShown}
                />
              ) : (
                <div
                  className={`${showMenuTabs ? actionPanel : ''} ${css`
                    display: flex;
                    flex-direction: column;
                    justify-content: center;
                    align-items: center;
                    gap: ${card.isBurned ? '0' : '1.5rem'};
                    ${!showMenuTabs && `
                      height: 100%;
                      @media (max-width: ${mobileMaxWidth}) {
                        padding: 1.2rem 0 0.8rem;
                      }
                    `}
                  `}`}
                >
                  {card.isBurned && card.isDistilled ? (
                    <DistilledCardPanel
                      cardId={card.id}
                      ritual={card.lastRitualResult}
                    />
                  ) : card.isBurned ? (
                    <div
                      style={{
                        fontWeight: 'bold',
                        color: Color.darkerGray()
                      }}
                    >
                      This card was burned
                    </div>
                  ) : (
                    <>
                      {!card.imagePath && userIsOwner && (
                        <>
                          <Button
                            variant="solid"
                            size="lg"
                            color="theme"
                            stretch
                            loading={generatingImage}
                            onClick={handleGenerateImage}
                          >
                            {buttonLabel}
                          </Button>
                          {imageGenerationError && (
                            <div
                              className={css`
                                max-width: 32rem;
                                color: var(--tw-danger-ink, #b91c1c);
                                font-weight: 600;
                                text-align: center;
                                font-size: calc(13 * var(--px));
                              `}
                            >
                              {imageGenerationError}
                            </div>
                          )}
                        </>
                      )}
                      {cardIsLive &&
                        !generatingImage &&
                        (card.isListed ? (
                          <ListedMenu
                            key={card.id}
                            onRefreshListing={handleRefreshListing}
                            burnXP={burnXP}
                            cardId={card.id}
                            medianPrice={
                              classPriceHistory.data?.medianPrice ?? null
                            }
                            myId={userId}
                            myOffer={myOffer}
                            userIsOwner={userIsOwner}
                            askPrice={card.askPrice}
                            onSetWithdrawOfferModalShown={
                              setWithdrawOfferModalShown
                            }
                            onSetOfferModalShown={setOfferModalShown}
                          />
                        ) : (
                          <UnlistedMenu
                            key={card.id}
                            burnXP={burnXP}
                            cardId={card.id}
                            cardIsBurning={!!card.isBurning}
                            cardLevel={card.level}
                            cardQuality={card.quality}
                            craftBadges={craftBadges}
                            distillationYield={card.distillationYield}
                            userIsOwner={userIsOwner}
                            myId={userId}
                            myOffer={myOffer}
                            onSetSellModalShown={setSellModalShown}
                            owner={card.owner}
                            onUserMenuShownChange={setUsermenuShown}
                            onSetWithdrawOfferModalShown={
                              setWithdrawOfferModalShown
                            }
                            onSetOfferModalShown={setOfferModalShown}
                          />
                        ))}
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
          {!card.isBurned && cardIsLive && !isHiddenTotalMystery ? (
            (() => {
              const cardHasChart =
                (classPriceHistory.data?.series?.length ?? 0) >= 2;
              const showCardChart = priceHistoryOpen && cardHasChart;
              return (
                <div
                  className={css`
                    margin-top: 1.4rem;
                    display: flex;
                    flex-direction: column;
                    gap: 0.8rem;
                  `}
                  data-testid="ai-card-modal-price-history"
                >
                  <MarketPriceGuide
                    data={classPriceHistory.data}
                    loading={classPriceHistory.loading}
                    burnXP={burnXP}
                    askPrice={null}
                    onToggleChart={
                      cardHasChart
                        ? () => setPriceHistoryOpen((prev) => !prev)
                        : undefined
                    }
                    chartExpanded={showCardChart}
                    window={!showCardChart ? priceHistoryWindow : undefined}
                    onWindowChange={
                      !showCardChart ? setPriceHistoryWindow : undefined
                    }
                    compact
                  />
                  {showCardChart ? (
                    <MarketPriceChart
                      series={classPriceHistory.data?.series || []}
                      window={priceHistoryWindow}
                      onWindowChange={setPriceHistoryWindow}
                      loading={
                        classPriceHistory.loading && !classPriceHistory.data
                      }
                      title={`Similar cards: ${
                        classPriceHistory.data?.subject?.label || 'AI Card'
                      }`}
                      subtitle={
                        classPriceHistory.data?.scope === 'quality_fallback'
                          ? 'Showing all colors in this quality'
                          : classPriceHistory.data?.expandedWindow
                            ? `Expanded to ${classPriceHistory.data.effectiveWindow}`
                            : undefined
                      }
                      compact
                    />
                  ) : null}
                </div>
              );
            })()
          ) : null}
          </>
        ) : (
          detailError || <Loading />
        )}
      </div>
      {status === 'ready' && offerModalShown && (
        <OfferModal
          cardId={card.id}
          card={card}
          burnXP={burnXP}
          askPrice={card.askPrice}
          myId={userId}
          twinkleCoins={twinkleCoins}
          priceGuideData={classPriceHistory.data}
          onSetOffers={setOffers}
          onHide={() => setOfferModalShown(false)}
        />
      )}
      {status === 'ready' && sellModalShown && (
        <SellModal
          acquisition={acquisition}
          card={card}
          burnXP={burnXP}
          priceGuideData={classPriceHistory.data}
          displayOfferPrice={visibleSellOfferPrice}
          minimumOfferPrice={highestActiveOfferPrice}
          offers={visibleOfferGroups}
          offersLoaded={offersLoaded}
          onHide={() => setSellModalShown(false)}
        />
      )}
      {withdrawOfferId && withdrawOfferId === myOffer?.id && (
        <ConfirmModal
          modalOverModal
          onHide={() => setWithdrawOfferModalShown(false)}
          title={`Withdraw offer for card #${card.id}`}
          onConfirm={handleWithdrawOffer}
        />
      )}
      <ModalFooter
        start={
          <>
            <ShareButton
              variant="full"
              buttonVariant="ghost"
              size="sm"
              linkPath={`/ai-cards/?cardId=${cardId}`}
            />
            {/* Opened from the summon post itself, the button would lead nowhere. */}
            {!!card?.hasSummonPost &&
              location.pathname !== `/ai-card-summons/${cardId}` && (
                <Button
                  variant="ghost"
                  size="sm"
                  icon="comments"
                  onClick={() => handleNavigate(`/ai-card-summons/${cardId}`)}
                >
                  Summon post
                </Button>
              )}
          </>
        }
        center={
          rootPath.includes('ai-cards') && (prevCardId || nextCardId) ? (
            <div className={cardPagerClass}>
              {prevCardId ? (
                <Link
                  className={cardPagerLinkClass}
                  style={{ opacity: loading ? 0.5 : 1 }}
                  to={aiCardsQueryWithout(location.search, 'cardId', { cardId: String(prevCardId) })}
                  replace
                  state={location.state}
                >
                  <Icon icon="chevron-left" />
                  <span>Prev</span>
                </Link>
              ) : null}
              {prevCardId && nextCardId ? (
                <span className={cardPagerSepClass} aria-hidden="true" />
              ) : null}
              {nextCardId ? (
                <Link
                  className={cardPagerLinkClass}
                  style={{ opacity: loading ? 0.5 : 1 }}
                  to={aiCardsQueryWithout(location.search, 'cardId', { cardId: String(nextCardId) })}
                  replace
                  state={location.state}
                >
                  <span>Next</span>
                  <Icon icon="chevron-right" />
                </Link>
              ) : null}
            </div>
          ) : null
        }
        end={
          <Button variant="outline" size="sm" style={{ borderRadius: 9 }} onClick={onHide}>
            Close
          </Button>
        }
      />
    </Modal>
  );

  function handleRefreshListing(message: string) {
    if (cardIdRef.current !== cardId || userIdRef.current !== userId) return;
    setPurchaseNotice(message);
    setReadVersion((version) => version + 1);
  }

  function handleNavigate(path: string) {
    // A routed modal closes by navigating. Never race that history step
    // against the destination. Local modals still dismiss their own state.
    if (onNavigate) return onNavigate(path);
    onHide();
    navigate(path);
  }

  // Hidden state is server-owned (ai_card_offer_hides). Wait for the write to
  // confirm, then reflect it in local view state; no optimistic toggling.
  async function handleHideOffer(offerId: number) {
    const result = await hideAICardOffer({ cardId, offerId });
    if (result?.success) {
      setHiddenOfferIds(result.hiddenOfferIds || []);
      await refreshSharedIncomingOffers();
    }
  }

  async function reloadCardOffers({
    fromWriter = false,
    showLoading = false,
    updateActiveTab = false
  }: {
    fromWriter?: boolean;
    showLoading?: boolean;
    updateActiveTab?: boolean;
  } = {}) {
    const requestId = ++offerReloadRequestIdRef.current;
    if (showLoading) {
      setOffersLoaded(false);
    }
    try {
      const result = await getOffersForCard({ cardId, fromWriter });
      if (
        !result ||
        !isMountedRef.current ||
        requestId !== offerReloadRequestIdRef.current ||
        cardIdRef.current !== cardId
      ) {
        return;
      }
      const loadedOffers = result.offers || [];
      const loadedHidden = result.hiddenOfferIds || [];
      const activeHidden = userIsOwner ? loadedHidden : [];
      if (updateActiveTab && !userSwitchedTab.current) {
        const visibleOffers = getVisibleOfferGroups(loadedOffers, activeHidden);
        // Only auto-open the Offers tab for the owner when there are offers they
        // haven't hidden - an all-hidden card stays on the Menu tab.
        setActiveTab(userIsOwner && visibleOffers.length ? 'offers' : 'myMenu');
      }
      setOffers(loadedOffers);
      setHiddenOfferIds(activeHidden);
      setOffersLoadMoreShown(result.loadMoreShown);
    } catch (error) {
      console.error('Error fetching card offers:', error);
    } finally {
      if (
        isMountedRef.current &&
        requestId === offerReloadRequestIdRef.current &&
        cardIdRef.current === cardId
      ) {
        setOffersLoaded(true);
      }
    }
  }

  async function refreshSharedIncomingOffers() {
    const result = await getIncomingCardOffers(undefined, false);
    if (!result) return;
    const {
      offers,
      loadMoreShown,
      mostRecentOfferTimeStamp,
      recentAICardOfferCheckTimeStamp
    } = result;
    onLoadIncomingOffers({ offers, loadMoreShown });
    onUpdateAICardOfferCheckTimeStamp(recentAICardOfferCheckTimeStamp);
    onUpdateMostRecentAICardOfferTimeStamp(mostRecentOfferTimeStamp || 0);
  }

  function setWithdrawOfferModalShown(shown: boolean) {
    setWithdrawOfferId(shown ? myOffer?.id : null);
  }

  async function handleWithdrawOffer() {
    if (!withdrawOfferId || withdrawOfferId !== myOffer?.id) return;
    const result = await deleteAICardOffer({
      offerId: withdrawOfferId,
      userId,
      cardId: card.id
    });
    if (userIdRef.current !== userId || cardIdRef.current !== cardId) return;
    onWithdrawOutgoingOffer(result.offer.id);
    setOffers((prevOffers) => {
      return prevOffers.reduce((acc, offer) => {
        if (offer.price === result.offer.price) {
          const newUsers = offer.users.filter(
            (user: { id: number }) => user.id !== userId
          );
          if (newUsers?.length > 0) {
            acc.push({ ...offer, users: newUsers });
          }
          return acc;
        } else {
          acc.push(offer);
          return acc;
        }
      }, []);
    });
    void applyCanonicalCoinsAndReconcile({
      coins: result.coins,
      loadCoins,
      onSetUserState,
      userId
    });
    onUpdateAICard({ cardId, newState: result.card });

    setWithdrawOfferModalShown(false);
  }

  async function handleGenerateImage() {
    const requestedCardId = Number(card?.id || 0);
    if (
      !card ||
      !requestedCardId ||
      pendingImageRequestCardIdsRef.current.has(requestedCardId) ||
      card.imageGenerationInProgress ||
      card.isImageGenerating
    ) {
      return;
    }
    pendingImageRequestCardIdsRef.current.add(requestedCardId);
    setPendingImageRequestCardIds(
      new Set(pendingImageRequestCardIdsRef.current)
    );
    setImageGenerationError('');
    try {
      const { card: newState, aiUsagePolicy } = await generateAICardImage({
        cardId: requestedCardId
      });
      if (aiUsagePolicy) {
        onUpdateTodayStats({
          newStats: {
            aiUsagePolicy
          }
        });
      }
      if (newState) {
        const canonicalCompletionState = getConfirmedAICardImageTerminalState({
          card: newState,
          stage: 'completed'
        });
        onUpdateAICard({
          cardId: requestedCardId,
          newState:
            canonicalCompletionState || getConfirmedAICardImageState(newState)
        });
      }
    } catch (error: any) {
      console.error(error);
      let canonicalFailureApplied = false;
      if (normalizeAICardId(error?.card?.id) === requestedCardId) {
        const canonicalFailureState = getConfirmedAICardImageTerminalState({
          card: error.card,
          stage: 'error'
        });
        if (canonicalFailureState) {
          onUpdateAICard({
            cardId: requestedCardId,
            newState: canonicalFailureState
          });
          canonicalFailureApplied = true;
        }
      }
      if (!canonicalFailureApplied) {
        queueCanonicalImageStateReconciliation(requestedCardId);
      }
      if (error?.aiUsagePolicy) {
        onUpdateTodayStats({
          newStats: {
            aiUsagePolicy: error.aiUsagePolicy
          }
        });
        setImageGenerationError('Recharge Energy to generate this image.');
      } else {
        setImageGenerationError(
          error?.message || 'Image generation failed. Please try again.'
        );
      }
    } finally {
      pendingImageRequestCardIdsRef.current.delete(requestedCardId);
      if (isMountedRef.current) {
        setPendingImageRequestCardIds(
          new Set(pendingImageRequestCardIdsRef.current)
        );
      }
    }
  }

  function queueCanonicalImageStateReconciliation(requestedCardId: number) {
    pendingCanonicalImageReconciliationCardIdsRef.current.add(requestedCardId);
    void reconcileCanonicalImageState(requestedCardId);
  }

  async function reconcileQueuedCanonicalImageStates() {
    const cardIds = Array.from(
      pendingCanonicalImageReconciliationCardIdsRef.current
    );
    await Promise.all(cardIds.map(reconcileCanonicalImageState));
  }

  async function reconcileCanonicalImageState(requestedCardId: number) {
    if (
      canonicalImageReconciliationInFlightCardIdsRef.current.has(
        requestedCardId
      )
    ) {
      return;
    }
    const requestedUserId = Number(userIdRef.current || 0);
    canonicalImageReconciliationInFlightCardIdsRef.current.add(requestedCardId);
    try {
      const result = await loadAICard(requestedCardId);
      let canonicalCard = result?.card;
      if (
        normalizeAICardId(canonicalCard?.id) !== requestedCardId ||
        !isMountedRef.current ||
        Number(userIdRef.current || 0) !== requestedUserId
      ) {
        return;
      }
      let confirmedTerminalStage: 'completed' | 'error' | null = null;
      if (canonicalCard.isImageGenerating) {
        const imageStatus = await loadAICardImageStatus({
          cardId: requestedCardId
        });
        if (
          !isMountedRef.current ||
          Number(userIdRef.current || 0) !== requestedUserId
        ) {
          return;
        }
        if (normalizeAICardId(imageStatus?.card?.id) === requestedCardId) {
          canonicalCard = {
            ...canonicalCard,
            ...imageStatus.card
          };
          confirmedTerminalStage =
            imageStatus.status === 'completed'
              ? 'completed'
              : imageStatus.status === 'failed'
                ? 'error'
                : null;
          if (
            confirmedTerminalStage === 'error' &&
            imageStatus.error &&
            cardIdRef.current === requestedCardId
          ) {
            setImageGenerationError(imageStatus.error);
          }
        }
      }
      const canonicalImageState = getConfirmedAICardImageState(canonicalCard);
      if (typeof canonicalImageState.isImageGenerating !== 'boolean') {
        return;
      }

      const canonicalGenerationStillRunning =
        canonicalImageState.isImageGenerating;
      const canonicalReconciliationState = canonicalGenerationStillRunning
        ? {
            ...canonicalImageState,
            imageGenerationInProgress: true,
            isImageGenerating: true
          }
        : getConfirmedAICardImageTerminalState({
            card: canonicalCard,
            stage:
              confirmedTerminalStage ||
              (typeof canonicalImageState.imagePath === 'string' &&
              canonicalImageState.imagePath.trim()
                ? 'completed'
                : 'error')
          });
      if (!canonicalReconciliationState) return;

      onUpdateAICard({
        cardId: requestedCardId,
        newState: canonicalReconciliationState
      });
      // Keep a running generation queued even while the socket is currently
      // connected. If Safari disconnects after this read and the terminal
      // frame is missed, the next reconnect must re-read canonical status
      // instead of leaving the modal on the persisted placeholder forever.
      if (!canonicalGenerationStillRunning) {
        pendingCanonicalImageReconciliationCardIdsRef.current.delete(
          requestedCardId
        );
      }
    } catch (reconciliationError) {
      console.error(
        'Failed to reload AI Card after an unknown image-generation outcome:',
        reconciliationError
      );
    } finally {
      canonicalImageReconciliationInFlightCardIdsRef.current.delete(
        requestedCardId
      );
    }
  }
}
