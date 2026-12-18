import { recommendationResult } from '~/helpers/analyticsEvents';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAppContext, useContentContext, useKeyContext } from '~/contexts';
import { trackEvent } from '~/helpers/analytics';
import {
  applyPickResponse,
  formatFreePicksUsed,
  usePicksState
} from '~/helpers/picksStore';
import {
  isBotPostRecommendation,
  readRecommendationNoteEligibility,
  type RecommendationNoteEligibility
} from '~/helpers/recommendationNotes';

const PAID_RECOMMEND_ACK_STORAGE_KEY = 'twinkle:paidRecommendAck';

function hasAcknowledgedPaidRecommend(userId: number, resetAt?: number) {
  if (!userId || typeof window === 'undefined') return false;
  try {
    const ackResetAt = Number(
      window.localStorage.getItem(`${PAID_RECOMMEND_ACK_STORAGE_KEY}:${userId}`)
    );
    return (
      Number.isSafeInteger(ackResetAt) &&
      ackResetAt * 1000 > Date.now() &&
      ackResetAt === resetAt
    );
  } catch {
    return false;
  }
}

function rememberPaidRecommendAcknowledged(userId: number, resetAt: number) {
  if (!userId || !Number.isFinite(resetAt) || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${PAID_RECOMMEND_ACK_STORAGE_KEY}:${userId}`,
      String(Math.floor(resetAt))
    );
  } catch {
    // Storage restrictions leave confirmation on for the next paid pick.
  }
}

export interface UseRecommendActionParams {
  contentId: number;
  contentType: string;
  rootType?: string;
  uploaderId?: number;
  recommendations: any[];
  disabled?: boolean;
  // the content's own note-reward fields (isBotAuthor and friends), so the
  // note bar is right before the first recommend response arrives
  noteEligibility?: RecommendationNoteEligibility;
  onUpdated?: (response: any) => void;
}

export function useRecommendAction({
  contentId,
  contentType,
  rootType,
  uploaderId,
  recommendations = [],
  disabled = false,
  noteEligibility: contentNoteEligibility,
  onUpdated
}: UseRecommendActionParams) {
  const userId = useKeyContext((v) => v.myState.userId);
  const checkUserChange = useKeyContext((v) => v.helpers.checkUserChange);
  const recommendContent = useAppContext(
    (v) => v.requestHelpers.recommendContent
  );
  const loadPicksStatus = useAppContext(
    (v) => v.requestHelpers.loadPicksStatus
  );
  const onOpenSigninModal = useAppContext(
    (v) => v.user.actions.onOpenSigninModal
  );
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const onRecommendContent = useContentContext(
    (v) => v.actions.onRecommendContent
  );
  const onUploadComment = useContentContext(
    (v) => v.actions.onUploadComment
  );
  const onUploadReply = useContentContext((v) => v.actions.onUploadReply);
  const onEditComment = useContentContext((v) => v.actions.onEditComment);
  const onDeleteContent = useContentContext((v) => v.actions.onDeleteContent);

  const syncPromotedCommentState = useCallback(
    (res: any) => {
      const promoted = res?.promotedComment?.comment;
      if (promoted?.id) {
        if (contentType === 'comment') {
          onUploadReply({
            ...promoted,
            contentId: Number(promoted.rootId || contentId),
            contentType: String(promoted.rootType || contentType)
          });
        } else if (
          contentType === 'subject' &&
          promoted.rootType &&
          promoted.rootType !== 'subject' &&
          Number(promoted.rootId) > 0
        ) {
          onUploadComment({
            ...promoted,
            subjectId: contentId,
            contentId: Number(promoted.rootId),
            contentType: String(promoted.rootType)
          });
        } else {
          onUploadComment({
            ...promoted,
            contentId,
            contentType
          });
        }
      }
      const updated = res?.updatedPromotedComment;
      if (updated?.id) {
        onEditComment({
          commentId: Number(updated.id),
          data: {
            content: updated.content,
            editedAt: updated.editedAt,
            isAiPolished: updated.isAiPolished,
            ...(updated.originalContent !== undefined
              ? { originalContent: updated.originalContent }
              : {})
          }
        });
      }
      if (Number(res?.deletedPromotedCommentId) > 0) {
        onDeleteContent({
          contentType: 'comment',
          contentId: Number(res.deletedPromotedCommentId)
        });
      }
    },
    [
      contentId,
      contentType,
      onDeleteContent,
      onEditComment,
      onUploadComment,
      onUploadReply
    ]
  );

  const { picks, picksV2 } = usePicksState(loadPicksStatus, {
    enabled: Boolean(userId)
  });

  const [loading, setLoading] = useState(false);
  const [justRecommended, setJustRecommended] = useState(false);
  const [welcomeKarma, setWelcomeKarma] = useState(0);
  const intentKey = JSON.stringify([userId, contentType, contentId, rootType]);
  const currentTarget = useRef(intentKey);
  currentTarget.current = intentKey;
  const [paidIntent, setPaidIntent] = useState<{ key: string; resetAt: number } | null>(null);
  const [notice, setNotice] = useState('');
  const [burstNonce, setBurstNonce] = useState(0);
  const [responseNoteEligibility, setResponseNoteEligibility] =
    useState<RecommendationNoteEligibility>({});
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setLoading(false);
    setJustRecommended(false);
    setWelcomeKarma(0);
    setNotice('');
    setPaidIntent(null);
    setResponseNoteEligibility({});
  }, [intentKey]);

  const contentIsBotAuthor = contentNoteEligibility?.isBotAuthor;
  const contentNoteRewardEligible = contentNoteEligibility?.noteRewardEligible;
  const contentNoteRewardSkipReason =
    contentNoteEligibility?.noteRewardSkipReason;
  // what RecommendationStatus needs to word the note bar: the live API
  // response wins over the fields loaded with the content
  const noteEligibility = useMemo<RecommendationNoteEligibility>(
    () => ({
      isBotAuthor: responseNoteEligibility.isBotAuthor ?? contentIsBotAuthor,
      noteRewardEligible:
        responseNoteEligibility.noteRewardEligible ?? contentNoteRewardEligible,
      noteRewardSkipReason:
        responseNoteEligibility.noteRewardSkipReason !== undefined
          ? responseNoteEligibility.noteRewardSkipReason
          : contentNoteRewardSkipReason
    }),
    [
      contentIsBotAuthor,
      contentNoteRewardEligible,
      contentNoteRewardSkipReason,
      responseNoteEligibility
    ]
  );

  const isRecommendedByUser = useMemo(
    () =>
      Array.isArray(recommendations) &&
      recommendations.some(
        (rec: any) => Number(rec?.userId) === Number(userId)
      ),
    [recommendations, userId]
  );

  const isOwnContent = useMemo(
    () =>
      Boolean(userId && uploaderId && Number(uploaderId) === Number(userId)),
    [uploaderId, userId]
  );

  // whether a note on this pick can earn +100 KP for this viewer
  const noteCanEarnKarma =
    !isOwnContent &&
    !isBotPostRecommendation({ ...noteEligibility, uploaderId }) &&
    noteEligibility.noteRewardEligible !== false &&
    noteEligibility.noteRewardSkipReason !== 'self' &&
    noteEligibility.noteRewardSkipReason !== 'bot_account';

  const updateRecommendation = useCallback(
    async (quotedResetAt?: number) => {
      const confirmPaid = quotedResetAt !== undefined;
      if (!userId) {
        onOpenSigninModal();
        return;
      }
      if (disabled || loading || !contentId || !contentType) return;

      const requestUserId = userId;
      const nextRecommended = confirmPaid || !isRecommendedByUser;
      const autoConfirmPaid =
        confirmPaid ||
        (nextRecommended &&
          !isOwnContent &&
          hasAcknowledgedPaidRecommend(requestUserId, picks?.resetAt));
      setPaidIntent(null);
      setLoading(true);
      setNotice('');
      try {
        if (
          !autoConfirmPaid &&
          nextRecommended &&
          uploaderId &&
          !isOwnContent &&
          picksV2 &&
          picks?.picksLeft === 0 &&
          picks.resetAt * 1000 > Date.now()
        ) {
          const current = await loadPicksStatus();
          if (
            !mountedRef.current ||
            currentTarget.current !== intentKey ||
            checkUserChange(requestUserId)
          )
            return;
          if (current?.picks?.picksLeft === 0 && current.picks.paidQuote) {
            showPaidQuote({ ...current.picks.paidQuote, picks: current.picks });
            return;
          }
        }
        const response = await recommendContent({
          contentId,
          contentType,
          rootType,
          uploaderId,
          shouldRecommend: nextRecommended,
          ...(autoConfirmPaid ? { confirmPaid: true, confirmPaidResetAt: quotedResetAt ?? picks?.resetAt } : {})
        });
        if (checkUserChange(requestUserId)) return;
        if (confirmPaid && Number(response?.chargedCoins) > 0) {
          rememberPaidRecommendAcknowledged(requestUserId, response.picks?.resetAt);
        }
        // Navigation can unmount a card while a confirmed purchase is settling.
        // Apply account-wide balances even if that particular card is gone.
        applyPickResponse(response);
        if (typeof response?.coins === 'number') {
          onSetUserState({
            userId: requestUserId,
            newState: { twinkleCoins: response.coins }
          });
        }
        if (typeof response?.karmaPoints === 'number') {
          onSetUserState({
            userId: requestUserId,
            newState: { karmaPoints: response.karmaPoints }
          });
        }
        if (!mountedRef.current || currentTarget.current !== intentKey) return;
        const result =
          response?.noteReward?.status === 'skipped' &&
          !response.noteReward.rejectCode
            ? 'no_note'
            : recommendationResult(response?.noteReward);
        if (nextRecommended && result)
          trackEvent('recommendation_outcome', { action: 'recommend', result });
        trackEvent('content_recommend', {
          content_type: contentType,
          is_unrecommend: !nextRecommended
        });
        if (response?.recommendations) {
          onRecommendContent({
            contentId,
            contentType,
            rootType,
            recommendations: response.recommendations,
            maxRecommenderLevel: response.maxRecommenderLevel
          });
        }
        syncPromotedCommentState(response);
        setResponseNoteEligibility(readRecommendationNoteEligibility(response));
        onUpdated?.(response);
        if (nextRecommended) {
          setJustRecommended(true);
          setBurstNonce((n) => n + 1);
          setWelcomeKarma(
            !isOwnContent && response?.welcomeScout?.granted
              ? Number(response.welcomeScout.amount || 0)
              : 0
          );
        } else {
          setJustRecommended(false);
          setWelcomeKarma(0);
        }
      } catch (error: any) {
        if (
          !mountedRef.current ||
          currentTarget.current !== intentKey ||
          checkUserChange(requestUserId)
        )
          return;
        const quote = error?.quote;
        if (quote) {
          showPaidQuote(quote);
          return;
        }
        console.error(error);
        const message =
          typeof error?.message === 'string' && error.message.length < 140
            ? error.message
            : 'Could not update recommendation. Please try again.';
        setNotice(message);
      } finally {
        if (
          mountedRef.current &&
          currentTarget.current === intentKey &&
          !checkUserChange(requestUserId)
        ) {
          setLoading(false);
        }
      }

      function showPaidQuote(quote: {
        picks: NonNullable<typeof picks>;
        coinCost: number;
        newTwinkleCoins: number;
      }) {
        applyPickResponse({ picksV2: true, picks: quote.picks });
        onSetUserState({
          userId: requestUserId,
          newState: { twinkleCoins: quote.newTwinkleCoins }
        });
        const cost = Number(quote.coinCost).toLocaleString('en-US');
        const used = formatFreePicksUsed(quote.picks);
        if (quote.newTwinkleCoins < quote.coinCost) {
          const balance = Number(quote.newTwinkleCoins).toLocaleString('en-US');
          setNotice(
            `${used} Extra picks cost ${cost} Coins (you have ${balance}).`
          );
        } else {
          setPaidIntent({ key: intentKey, resetAt: quote.picks.resetAt });
          // +100 KP is promised only where a note can earn it: never on
          // the member's own post, a bot author's post, or a target the
          // server rules out
          setNotice(
            noteCanEarnKarma
              ? `${used} Add a thoughtful note for +100 KP (not refundable).`
              : `${used} Extra picks cost ${cost} Coins (not refundable).`
          );
        }
      }
    },
    [
      checkUserChange,
      loadPicksStatus,
      picks,
      picksV2,
      contentId,
      contentType,
      disabled,
      intentKey,
      isOwnContent,
      isRecommendedByUser,
      loading,
      noteCanEarnKarma,
      onOpenSigninModal,
      onRecommendContent,
      onSetUserState,
      onUpdated,
      recommendContent,
      rootType,
      syncPromotedCommentState,
      uploaderId,
      userId
    ]
  );

  const toggleRecommend = useCallback(
    (event?: React.MouseEvent<HTMLButtonElement>) => {
      event?.preventDefault();
      event?.stopPropagation();
      return updateRecommendation();
    },
    [updateRecommendation]
  );

  const handleNoteSaved = useCallback(
    (res: any) => {
      if (res?.recommendations) {
        onRecommendContent({
          contentId,
          contentType,
          rootType,
          recommendations: res.recommendations,
          maxRecommenderLevel: res.maxRecommenderLevel
        });
      }
      syncPromotedCommentState(res);
      setResponseNoteEligibility((prev) => ({
        ...prev,
        ...readRecommendationNoteEligibility(res)
      }));
      if (typeof res?.karmaPoints === 'number') {
        onSetUserState({ userId, newState: { karmaPoints: res.karmaPoints } });
      }
      applyPickResponse(res);
      onUpdated?.(res);
    },
    [
      contentId,
      contentType,
      onRecommendContent,
      onSetUserState,
      onUpdated,
      rootType,
      syncPromotedCommentState,
      userId
    ]
  );

  const dismissNote = useCallback(() => {
    setJustRecommended(false);
    setWelcomeKarma(0);
  }, []);

  const dismissNotice = useCallback(() => {
    setPaidIntent(null);
    setNotice('');
  }, []);

  return {
    loading,
    justRecommended,
    welcomeKarma,
    notice,
    burstNonce,
    isRecommendedByUser,
    isOwnContent,
    recommendationsCount: Array.isArray(recommendations)
      ? recommendations.length
      : 0,
    toggleRecommend,
    confirmPaid:
      paidIntent?.key === intentKey ? () => updateRecommendation(paidIntent.resetAt) : undefined,
    handleNoteSaved,
    noteEligibility,
    dismissNote,
    dismissNotice
  };
}
