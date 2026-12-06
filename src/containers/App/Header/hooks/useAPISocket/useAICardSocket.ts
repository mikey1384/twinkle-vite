import { useEffect, useLayoutEffect, useRef } from 'react';
import { socket } from '~/constants/sockets/api';
import { returnCardBurnXP } from '~/constants/defaultValues';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { queueCanonicalAICardBurnTransition } from '~/helpers/aiCardBurnTransition';
import {
  getConfirmedAICardDirectTransferState,
  getConfirmedAICardImageState,
  getConfirmedAICardImageTerminalState,
  getConfirmedAICardTransferState,
  normalizeAICardId
} from '~/helpers/aiCardCanonicalUpdates';
import type { Card } from '~/types';
import { applyCanonicalCoinsAndReconcile } from '~/helpers/canonicalUserCoins';
import { invalidateAICardSummonQuotaProjection } from '~/helpers/aiCardSummonQuotaProjection';

export default function useAICardSocket() {
  const userId = useKeyContext((v) => v.myState.userId);

  const userIdRef = useRef(userId);
  userIdRef.current = userId;
  const quotaProjectionUserIdRef = useRef(userId);
  const onAcceptTransaction = useChatContext(
    (v) => v.actions.onAcceptTransaction
  );
  const onAddMyAICard = useChatContext((v) => v.actions.onAddMyAICard);
  const onAddListedAICard = useChatContext((v) => v.actions.onAddListedAICard);
  const onApplyAICardDirectTransfer = useChatContext(
    (v) => v.actions.onApplyAICardDirectTransfer
  );
  const onAICardOfferWithdrawal = useChatContext(
    (v) => v.actions.onAICardOfferWithdrawal
  );
  const onUpdateAICardOfferNoticeStatus = useChatContext(
    (v) => v.actions.onUpdateAICardOfferNoticeStatus
  );
  const onCancelTransaction = useChatContext(
    (v) => v.actions.onCancelTransaction
  );
  const onDelistAICard = useChatContext((v) => v.actions.onDelistAICard);
  const onListAICard = useChatContext((v) => v.actions.onListAICard);
  const onMakeOutgoingOffer = useChatContext(
    (v) => v.actions.onMakeOutgoingOffer
  );
  const onNewAICardSummon = useChatContext((v) => v.actions.onNewAICardSummon);
  const onPostAICardFeed = useChatContext((v) => v.actions.onPostAICardFeed);
  const onUpdateNumSummoned = useChatContext(
    (v) => v.actions.onUpdateNumSummoned
  );
  const onRemoveMyAICard = useChatContext((v) => v.actions.onRemoveMyAICard);
  const onRemoveListedAICard = useChatContext(
    (v) => v.actions.onRemoveListedAICard
  );
  const loadAICard = useAppContext((v) => v.requestHelpers.loadAICard);
  const loadCoins = useAppContext((v) => v.requestHelpers.loadCoins);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const onUpdateAICard = useChatContext((v) => v.actions.onUpdateAICard);
  const onUpdateCurrentTransactionId = useChatContext(
    (v) => v.actions.onUpdateCurrentTransactionId
  );
  const onUpdateMostRecentAICardOfferTimeStamp = useChatContext(
    (v) => v.actions.onUpdateMostRecentAICardOfferTimeStamp
  );
  const onWithdrawOutgoingOffer = useChatContext(
    (v) => v.actions.onWithdrawOutgoingOffer
  );
  const onSetAICardStatusMessage = useChatContext(
    (v) => v.actions.onSetAICardStatusMessage
  );
  const onInsertBlackAICardUpdateLog = useChatContext(
    (v) => v.actions.onInsertBlackAICardUpdateLog
  );

  useLayoutEffect(() => {
    if (quotaProjectionUserIdRef.current !== userId) {
      // Reject prior-account responses before passive subscriptions or newly
      // committed account UI can consume them.
      invalidateAICardSummonQuotaProjection();
      quotaProjectionUserIdRef.current = userId;
    }
  }, [userId]);

  useEffect(() => {
    socket.on('ai_card_bought', handleAICardBought);
    socket.on('ai_card_sold', handleAICardSold);
    socket.on('ai_card_burned', handleAICardBurned);
    socket.on('ai_card_listed', handleAICardListed);
    socket.on('ai_card_delisted', handleAICardDelisted);
    socket.on('ai_card_offer_posted', handleAICardOfferPosted);
    socket.on('ai_card_offer_cancelled', handleAICardOfferCancel);
    socket.on('assets_sent', handleAssetsSent);
    socket.on(
      'canonical_coin_balance_updated',
      handleCanonicalCoinBalanceUpdate
    );
    socket.on('current_transaction_id_updated', handleTransactionIdUpdate);
    socket.on('new_ai_card_summoned', handleNewAICardSummon);
    socket.on('ai_card_summon_quota_updated', handleAICardSummonQuotaUpdate);
    socket.on('transaction_accepted', handleTransactionAccept);
    socket.on('transaction_cancelled', handleTransactionCancel);
    socket.on('new_ai_card_generation_status', onSetAICardStatusMessage);
    socket.on(
      'new_black_ai_card_generation_status',
      onInsertBlackAICardUpdateLog
    );
    socket.on(
      'ai_card_image_generation_status_received',
      handleAICardImageStatus
    );

    return function cleanUp() {
      socket.off('ai_card_bought', handleAICardBought);
      socket.off('ai_card_sold', handleAICardSold);
      socket.off('ai_card_burned', handleAICardBurned);
      socket.off('ai_card_listed', handleAICardListed);
      socket.off('ai_card_delisted', handleAICardDelisted);
      socket.off('ai_card_offer_posted', handleAICardOfferPosted);
      socket.off('ai_card_offer_cancelled', handleAICardOfferCancel);
      socket.off('assets_sent', handleAssetsSent);
      socket.off(
        'canonical_coin_balance_updated',
        handleCanonicalCoinBalanceUpdate
      );
      socket.off('current_transaction_id_updated', handleTransactionIdUpdate);
      socket.off('new_ai_card_summoned', handleNewAICardSummon);
      socket.off('ai_card_summon_quota_updated', handleAICardSummonQuotaUpdate);
      socket.off('transaction_accepted', handleTransactionAccept);
      socket.off('transaction_cancelled', handleTransactionCancel);
      socket.off('new_ai_card_generation_status', onSetAICardStatusMessage);
      socket.off(
        'new_black_ai_card_generation_status',
        onInsertBlackAICardUpdateLog
      );
      socket.off(
        'ai_card_image_generation_status_received',
        handleAICardImageStatus
      );
    };

    function handleAICardImageStatus(status: any) {
      const cardId = normalizeAICardId(status?.cardId);
      if (!cardId) return;

      const stage = status?.stage as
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
      const canonicalCard: Record<string, unknown> | undefined =
        (stage === 'completed' || stage === 'error') &&
        normalizeAICardId(status?.card?.id) === cardId
          ? status.card
          : undefined;
      const canonicalTerminalState =
        (stage === 'completed' || stage === 'error') && canonicalCard
          ? getConfirmedAICardImageTerminalState({
              card: canonicalCard,
              stage
            })
          : null;
      if (canonicalTerminalState) {
        onUpdateAICard({ cardId, newState: canonicalTerminalState });
        return;
      }
      const canonicalImageState = canonicalCard
        ? getConfirmedAICardImageState(canonicalCard)
        : undefined;

      const activeStages = new Set([
        'validating_style',
        'prompt_ready',
        'calling_openai',
        'in_progress',
        'generating',
        'partial_image',
        'downloading',
        'uploading'
      ]);

      function isGeneratingImagePath(path?: string) {
        if (typeof path !== 'string') return false;
        const normalized = path.trim().toLowerCase();
        return /^generating\.{0,3}$/.test(normalized);
      }

      const hasPartial = !!status?.partialImageB64;
      const rawImageUrl: string | undefined = status?.imageUrl;
      const canonicalImagePath = canonicalImageState?.imagePath;
      const rawImagePath: string | undefined =
        status?.imagePath ||
        (typeof canonicalImagePath === 'string'
          ? canonicalImagePath
          : undefined);
      const isDataUrl =
        typeof rawImageUrl === 'string' && rawImageUrl.startsWith('data:');

      const hasValidImagePath =
        typeof rawImagePath === 'string' &&
        !!rawImagePath &&
        !isGeneratingImagePath(rawImagePath);
      const hasValidImageUrl =
        typeof rawImageUrl === 'string' &&
        !!rawImageUrl &&
        !isDataUrl &&
        !isGeneratingImagePath(rawImageUrl);

      const hasActualImagePath = hasValidImagePath || hasValidImageUrl;
      const canonicalGenerationStillRunning =
        canonicalImageState?.isImageGenerating === true;

      const inProgress =
        activeStages.has(stage) ||
        (stage === 'completed' && !hasActualImagePath) ||
        (stage === 'error' && canonicalGenerationStillRunning);

      const previewUrl = hasPartial
        ? `data:image/png;base64,${status.partialImageB64}`
        : !inProgress && stage === 'completed'
          ? ''
          : rawImageUrl || '';

      const newState: Record<string, any> = {
        ...(canonicalImageState || {}),
        imageGenerationStage: stage,
        imageGenerationInProgress: inProgress,
        isImageGenerating: inProgress
      };

      if (stage === 'completed') {
        if (canonicalCard) {
          newState.imageGenerationPreviewUrl = '';
        } else {
          const finalImagePath = rawImagePath || (isDataUrl ? '' : rawImageUrl);
          if (
            finalImagePath &&
            !finalImagePath.startsWith('data:') &&
            !isGeneratingImagePath(finalImagePath)
          ) {
            newState.imagePath = normalizeToPath(finalImagePath);
            newState.imageGenerationPreviewUrl = '';
            // Backward compatibility for servers that predate the canonical
            // completion payload. Commit only fields confirmed by that server.
            if (typeof status?.engine === 'string' && status.engine) {
              newState.engine = status.engine;
            }
          } else if (isDataUrl && rawImageUrl) {
            newState.imageGenerationPreviewUrl = rawImageUrl;
          }
        }
      } else if (previewUrl) {
        newState.imageGenerationPreviewUrl = previewUrl;
      } else if (stage === 'error') {
        newState.imageGenerationPreviewUrl = '';
      }
      onUpdateAICard({ cardId, newState });
    }

    function normalizeToPath(url: string): string {
      if (!url) return '';
      if (typeof url === 'string' && /^generating\.{0,3}$/i.test(url.trim())) {
        return '';
      }

      if (url.startsWith('/')) return url;

      if (url.startsWith('data:')) return '';
      try {
        const u = new URL(url);
        const path = u.pathname + (u.search || '');
        return path.startsWith('/') ? path : `/${path}`;
      } catch {
        return url.startsWith('/') ? url : `/${url}`;
      }
    }

    async function handleAICardBought({
      feed,
      card,
      buyerId,
      sellerId
    }: {
      feed: any;
      card: any;
      buyerId: number;
      sellerId: number;
    }) {
      const currentUserId = userIdRef.current;
      onRemoveListedAICard(card.id);
      onUpdateAICard({
        cardId: card.id,
        initialState: card,
        newState: getConfirmedAICardTransferState(card)
      });
      onPostAICardFeed({
        feed,
        card
      });
      if (buyerId === currentUserId) {
        onAddMyAICard({
          id: card.id,
          ...getConfirmedAICardTransferState(card)
        });
      }
      if (sellerId === currentUserId) {
        onDelistAICard(card.id);
        onRemoveMyAICard(card.id);
      }
    }

    async function handleAICardBurned(
      rawCardId: number | string,
      burnedCard?: Card
    ) {
      const cardId = normalizeAICardId(rawCardId);
      if (!cardId) return;
      const confirmedBurnedCard =
        normalizeAICardId(burnedCard?.id) === cardId ? burnedCard : undefined;
      const canonicalCard = confirmedBurnedCard
        ? confirmedBurnedCard
        : await loadAICard(cardId)
            .then((result: { card?: Card } | undefined) => result?.card)
            .catch((error: unknown) => {
              console.error(error);
              return undefined;
            });
      // Only synthesize an explicit burn ritual when the server explicitly
      // confirms isDistilled === false/0. If isDistilled is omitted (rolling
      // deploy compatibility) or true, leave ritual undefined so
      // queueCanonicalAICardBurnTransition honors distillInFlightCounts
      // deferral or derives the canonical Distill ritual from isDistilled.
      const explicitlyNotDistilled =
        canonicalCard?.isDistilled === false ||
        (canonicalCard?.isDistilled as unknown) === 0;
      const socketBurnRitual =
        canonicalCard &&
        explicitlyNotDistilled &&
        canonicalCard.level &&
        canonicalCard.quality &&
        canonicalCard.quality !== '???'
          ? {
              kind: 'burn' as const,
              xpAwarded: returnCardBurnXP({
                cardLevel: Number(canonicalCard.level),
                cardQuality: canonicalCard.quality
              })
            }
          : undefined;
      if (
        queueCanonicalAICardBurnTransition({
          cardId,
          card: canonicalCard,
          onUpdateAICard,
          ritual: socketBurnRitual
        })
      ) {
        return;
      }
      // The event itself confirms the burn even if an older server omits the
      // card and the compatibility refetch fails. Do not synthesize any other
      // canonical card fields in that degraded path.
      onUpdateAICard({
        cardId,
        newState: { isBurned: true, isBurning: false }
      });
    }

    function handleAICardDelisted(cardId: number, card?: any) {
      onRemoveListedAICard(cardId);
      if (Number(card?.id) === Number(cardId)) {
        onListAICard({ card });
      } else {
        onDelistAICard(cardId);
      }
    }

    function handleAICardListed(card: any) {
      if (card.ownerId === userIdRef.current) {
        onListAICard({ card });
      } else {
        onAddListedAICard(card);
      }
    }

    function handleAICardOfferCancel({
      cardId,
      feedId,
      offerId,
      offererId,
      card
    }: {
      cardId: number;
      feedId: number;
      offerId: number;
      offererId: number;
      card?: Card;
    }) {
      const currentUserId = userIdRef.current;
      onAICardOfferWithdrawal(feedId);
      if (offerId) {
        onUpdateAICardOfferNoticeStatus({ offerId, status: 'withdrawn' });
      }
      if (offererId === currentUserId) {
        onWithdrawOutgoingOffer(offerId);
        if (Number(card?.id) === Number(cardId)) {
          onUpdateAICard({ cardId, newState: card });
        }
      }
    }

    function handleAICardOfferPosted({ card, feed }: { card: any; feed: any }) {
      const currentUserId = userIdRef.current;
      onPostAICardFeed({
        feed,
        card
      });
      if (card.ownerId === currentUserId) {
        onUpdateMostRecentAICardOfferTimeStamp(feed.timeStamp);
      }
      if (feed.offer?.user?.id === currentUserId) {
        onMakeOutgoingOffer({ ...feed.offer, card });
        onUpdateAICard({
          cardId: card.id,
          newState: { myOffer: feed.offer }
        });
      }
    }

    async function handleAICardSold({
      feed,
      card,
      offerId,
      sellerId
    }: {
      feed: any;
      card: any;
      offerId: number;
      sellerId: number;
    }) {
      const currentUserId = userIdRef.current;
      if (offerId) {
        onUpdateAICardOfferNoticeStatus({ offerId, status: 'accepted' });
      }
      if (card.ownerId === currentUserId) {
        onWithdrawOutgoingOffer(offerId);
        onAddMyAICard({
          id: card.id,
          ...getConfirmedAICardTransferState(card)
        });
      }
      if (sellerId === currentUserId) {
        onDelistAICard(card.id);
        onRemoveMyAICard(card.id);
      }
      onRemoveListedAICard(card.id);
      onUpdateAICard({
        cardId: card.id,
        initialState: card,
        newState: getConfirmedAICardTransferState(card)
      });
      onPostAICardFeed({
        feed,
        card
      });
    }

    function handleAssetsSent({
      aiCardPayloadVersion,
      cards,
      from,
      to,
      fromCoins,
      toCoins
    }: {
      aiCardPayloadVersion?: number;
      cards: any;
      from: number;
      to: number;
      fromCoins?: number;
      toCoins?: number;
    }) {
      const currentUserId = userIdRef.current;
      if (from === currentUserId) {
        reconcileCurrentUserCoins(fromCoins);
      }
      if (to === currentUserId) {
        reconcileCurrentUserCoins(toCoins);
      }
      for (const card of cards) {
        const cardId = normalizeAICardId(card?.id);
        if (!cardId) continue;
        const confirmedTransferState = getConfirmedAICardDirectTransferState({
          aiCardPayloadVersion,
          card,
          ownerId: to
        });
        const confirmedCard = {
          ...card,
          ...confirmedTransferState,
          id: cardId
        };
        onApplyAICardDirectTransfer({
          card: confirmedCard,
          newState: confirmedTransferState,
          userId: currentUserId
        });
      }
    }

    function handleCanonicalCoinBalanceUpdate({
      coins,
      userId: balanceUserId
    }: {
      coins?: number;
      userId?: number;
    }) {
      if (Number(balanceUserId) !== Number(userIdRef.current)) return;
      reconcileCurrentUserCoins(coins);
    }

    function reconcileCurrentUserCoins(coins?: number) {
      const currentUserId = userIdRef.current;
      if (!currentUserId) return;
      void applyCanonicalCoinsAndReconcile({
        coins,
        loadCoins,
        onSetUserState,
        userId: currentUserId
      });
    }

    function handleTransactionIdUpdate({
      channelId,
      senderId,
      transactionId
    }: {
      channelId: number;
      senderId: number;
      transactionId: number;
    }) {
      if (senderId !== userIdRef.current) {
        onUpdateCurrentTransactionId({ channelId, transactionId });
      }
    }

    function handleNewAICardSummon({
      feed,
      card,
      summonerId
    }: {
      feed: any;
      card: any;
      summonerId?: number;
    }) {
      // The summoner used to be skipped here because the summon response adds
      // the card itself. That made the response the only way they could ever
      // see their own card: when it failed, everyone else in the room watched
      // the card appear and the person who summoned it did not. Both paths run
      // now — POST_AI_CARD_FEED filters the feed and card ids before prepending,
      // so whichever arrives second is a no-op.
      const summonedByThisUser =
        (summonerId ?? card.creator?.id) === userIdRef.current;
      if (summonedByThisUser) {
        // The response path also maintains myCardIds, which RECEIVE_AI_CARD_SUMMON
        // does not — the summoner has to go through the same action it does.
        onPostAICardFeed({ feed, card, isSummon: true });
      } else {
        onNewAICardSummon({ card, feed });
      }
    }

    function handleAICardSummonQuotaUpdate({
      numCardSummoned,
      userId: quotaUserId
    }: {
      numCardSummoned?: number;
      userId?: number;
    }) {
      // A listener from the previous account survives until this effect's
      // passive cleanup. Reject it against the render-current identity; the
      // server target is an additional defense against a misrouted delivery.
      if (
        !userId ||
        userId !== userIdRef.current ||
        (Number.isSafeInteger(quotaUserId) &&
          Number(quotaUserId) !== Number(userIdRef.current))
      ) {
        return;
      }
      if (
        typeof numCardSummoned === 'number' &&
        Number.isSafeInteger(numCardSummoned) &&
        numCardSummoned >= 0
      ) {
        invalidateAICardSummonQuotaProjection();
        onUpdateNumSummoned(numCardSummoned);
      }
    }

    function handleTransactionAccept({
      transactionId
    }: {
      transactionId: number;
    }) {
      onAcceptTransaction({ transactionId });
    }

    function handleTransactionCancel({
      transactionId,
      cancelReason
    }: {
      transactionId: number;
      cancelReason: string;
    }) {
      onCancelTransaction({ transactionId, reason: cancelReason });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);
}
