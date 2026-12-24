import { recommendationResult } from '~/helpers/analyticsEvents';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { socket } from '~/constants/sockets/api';
import { useAppContext, useContentContext, useKeyContext } from '~/contexts';
import { trackEvent } from '~/helpers/analytics';
import {
  applyPickResponse,
  formatFreePicksUsed,
  getPicksState,
  usePicksState,
  type PicksStatus
} from '~/helpers/picksStore';
import { withLegacyRewards } from '~/helpers/legacyRewardRecommendations';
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

// A second tap this soon after the first is a double tap, not an undo.
const DOUBLE_TAP_MS = 600;

// A tap whose result is shown before the server answers. `desired` is what the
// member wants now: undoing (or redoing) while the save is out changes it, and
// the save loop ends only when the server agrees with it. Unmounting the card
// does not stop that loop.
interface PendingRun {
  desired: boolean;
  // true once the server confirmed a recommendation the member still wants
  done: Promise<boolean>;
}

type SaveOutcome = 'saved' | 'needs_confirmation' | 'failed';

// Shown at once only where the server cannot charge Coins or ask first: an
// undo, or a free pick the server already said is left today. Everything else
// waits for the answer, so a charge that did not happen never appears.
function canShowAtOnce({
  picks,
  picksV2,
  shouldRecommend,
  userId
}: {
  picks: PicksStatus | null;
  picksV2: boolean;
  shouldRecommend: boolean;
  userId: number;
}) {
  if (!shouldRecommend) return true;
  return Boolean(
    picksV2 &&
      picks &&
      picks.resetAt * 1000 > Date.now() &&
      (picks.picksLeft === null || picks.picksLeft > 0) &&
      !hasAcknowledgedPaidRecommend(userId, picks.resetAt)
  );
}

export interface UseRecommendActionParams {
  contentId: number;
  contentType: string;
  rootType?: string;
  uploaderId?: number;
  recommendations: any[];
  // old Twinkle rewards on this post, shown as recommendations
  rewards?: any[];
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
  rewards,
  disabled = false,
  noteEligibility: contentNoteEligibility,
  onUpdated
}: UseRecommendActionParams) {
  const userId = useKeyContext((v) => v.myState.userId);
  const username = useKeyContext((v) => v.myState.username);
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
  // This card's own display of a save in flight. It never enters the shared
  // store: the server's list replaces it when the answer arrives.
  const [pending, setPending] = useState<{
    key: string;
    desired: boolean;
    timeStamp: number;
  } | null>(null);
  const activeRun = useRef<PendingRun | null>(null);
  const lastTapAt = useRef(0);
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
    activeRun.current = null;
    lastTapAt.current = 0;
    setPending(null);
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

  const pendingDesired = pending?.key === intentKey ? pending.desired : null;
  const pendingTimeStamp = pending?.timeStamp;
  const viewerWeight = picks?.weight;
  // the server's rows, plus or minus the viewer's own while a save is out
  const shownRecommendations = useMemo<any[]>(() => {
    const rows = Array.isArray(recommendations) ? recommendations : [];
    if (pendingDesired === null) return rows;
    const isMine = (rec: any) => Number(rec?.userId) === Number(userId);
    if (!pendingDesired) return rows.filter((rec) => !isMine(rec));
    if (rows.some(isMine)) return rows;
    return [
      ...rows,
      { userId, username, weight: viewerWeight, timeStamp: pendingTimeStamp }
    ];
  }, [
    pendingDesired,
    pendingTimeStamp,
    recommendations,
    userId,
    username,
    viewerWeight
  ]);

  const isRecommendedByUser = useMemo(
    () =>
      shownRecommendations.some(
        (rec: any) => Number(rec?.userId) === Number(userId)
      ),
    [shownRecommendations, userId]
  );

  // the strip folds old rewards in the same way, so the two always agree
  const recommendationsCount = useMemo(
    () => withLegacyRewards(shownRecommendations, rewards, userId).length,
    [rewards, shownRecommendations, userId]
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

  // The server grants the welcome bonus after it answers the pick, and says so
  // with this member's live Karma event.
  const awaitsWelcome =
    !isOwnContent && (loading || justRecommended || pendingDesired === true);
  useEffect(() => {
    if (!awaitsWelcome || !userId) return;
    socket.on('karma_points_updated', handleKarmaUpdate);
    return () => {
      socket.off('karma_points_updated', handleKarmaUpdate);
    };

    function handleKarmaUpdate(update: {
      userId?: number;
      karmaPoints?: number;
      delta?: number;
      source?: string;
    }) {
      if (
        update?.source === 'welcome_scout' &&
        Number(update.userId) === Number(userId) &&
        Number(update.delta) > 0
      ) {
        setWelcomeKarma(Number(update.delta));
        if (typeof update.karmaPoints === 'number') {
          onSetUserState({
            userId,
            newState: { karmaPoints: update.karmaPoints }
          });
        }
      }
    }
  }, [awaitsWelcome, onSetUserState, userId]);

  const updateRecommendation = useCallback(
    async (quotedResetAt?: number) => {
      const confirmPaid = quotedResetAt !== undefined;
      if (!userId) {
        onOpenSigninModal();
        return;
      }
      if (disabled || loading || !contentId || !contentType) return;

      const requestUserId = userId;
      const running = activeRun.current;
      const nextRecommended =
        confirmPaid || !(running ? running.desired : isRecommendedByUser);
      if (!confirmPaid) {
        const now = Date.now();
        if (now - lastTapAt.current < DOUBLE_TAP_MS) return;
        if (running) {
          lastTapAt.current = now;
          running.desired = nextRecommended;
          showAtOnce(nextRecommended);
          return;
        }
        if (
          canShowAtOnce({
            picks,
            picksV2,
            shouldRecommend: nextRecommended,
            userId: requestUserId
          })
        ) {
          lastTapAt.current = now;
          const run = { desired: nextRecommended } as PendingRun;
          activeRun.current = run;
          setPaidIntent(null);
          setNotice('');
          showAtOnce(nextRecommended);
          run.done = settle(run);
          await run.done;
          return;
        }
      }
      await saveAndWait(nextRecommended, quotedResetAt);

      function isCurrent() {
        return (
          mountedRef.current &&
          currentTarget.current === intentKey &&
          !checkUserChange(requestUserId)
        );
      }

      function showAtOnce(desired: boolean) {
        setPending({
          key: intentKey,
          desired,
          timeStamp: Math.floor(Date.now() / 1000)
        });
        setJustRecommended(desired);
        setWelcomeKarma(0);
        if (desired) setBurstNonce((n) => n + 1);
      }

      // Sends one request at a time until the server holds what the member
      // last asked for.
      async function settle(run: PendingRun) {
        let sending = run.desired;
        let outcome = await save(sending, { run });
        while (run.desired !== sending && !checkUserChange(requestUserId)) {
          // nothing was saved, and nothing is wanted any more
          if (outcome === 'needs_confirmation') break;
          sending = run.desired;
          const latest = getPicksState(requestUserId);
          if (
            !canShowAtOnce({
              picks: latest.picks,
              picksV2: latest.picksV2,
              shouldRecommend: sending,
              userId: requestUserId
            })
          ) {
            // The free picks ran out meanwhile: recommending again goes
            // through the ordinary wait and price confirmation.
            finish(run);
            if (!isCurrent()) return false;
            setJustRecommended(false);
            return (await saveAndWait(sending)) === 'saved';
          }
          outcome = await save(sending, { run });
        }
        finish(run);
        return outcome === 'saved' && run.desired;
      }

      function finish(run: PendingRun) {
        if (activeRun.current !== run) return;
        activeRun.current = null;
        if (mountedRef.current) setPending(null);
      }

      async function saveAndWait(
        shouldRecommend: boolean,
        paidResetAt?: number
      ) {
        setPaidIntent(null);
        setLoading(true);
        setNotice('');
        try {
          return await save(shouldRecommend, { paidResetAt });
        } finally {
          if (isCurrent()) setLoading(false);
        }
      }

      async function save(
        shouldRecommend: boolean,
        { run, paidResetAt }: { run?: PendingRun; paidResetAt?: number } = {}
      ): Promise<SaveOutcome> {
        const autoConfirmPaid =
          paidResetAt !== undefined ||
          (shouldRecommend &&
            !run &&
            !isOwnContent &&
            hasAcknowledgedPaidRecommend(requestUserId, picks?.resetAt));
        try {
          if (
            !autoConfirmPaid &&
            shouldRecommend &&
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
              return 'failed';
            if (current?.picks?.picksLeft === 0 && current.picks.paidQuote) {
              showPaidQuote({ ...current.picks.paidQuote, picks: current.picks });
              return 'needs_confirmation';
            }
          }
          const response = await recommendContent({
            contentId,
            contentType,
            rootType,
            uploaderId,
            shouldRecommend,
            ...(autoConfirmPaid ? { confirmPaid: true, confirmPaidResetAt: paidResetAt ?? picks?.resetAt } : {})
          });
          if (checkUserChange(requestUserId)) return 'failed';
          if (paidResetAt !== undefined && Number(response?.chargedCoins) > 0) {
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
          if (!mountedRef.current || currentTarget.current !== intentKey)
            return 'saved';
          const result =
            response?.noteReward?.status === 'skipped' &&
            !response.noteReward.rejectCode
              ? 'no_note'
              : recommendationResult(response?.noteReward);
          if (shouldRecommend && result)
            trackEvent('recommendation_outcome', { action: 'recommend', result });
          trackEvent('content_recommend', {
            content_type: contentType,
            is_unrecommend: !shouldRecommend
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
          // changed their mind while this was out: the next request settles it
          if (run && run.desired !== shouldRecommend) return 'saved';
          if (shouldRecommend) {
            if (!run) {
              setJustRecommended(true);
              setBurstNonce((n) => n + 1);
            }
            // An API that grants the bonus before it answers reports it here;
            // otherwise it arrives with the live Karma event.
            if (!isOwnContent && response?.welcomeScout?.granted) {
              setWelcomeKarma(Number(response.welcomeScout.amount || 0));
            }
          } else {
            setJustRecommended(false);
            setWelcomeKarma(0);
          }
          return 'saved';
        } catch (error: any) {
          if (
            !mountedRef.current ||
            currentTarget.current !== intentKey ||
            checkUserChange(requestUserId)
          )
            return error?.quote ? 'needs_confirmation' : 'failed';
          const changedMind = Boolean(run && run.desired !== shouldRecommend);
          if (run && shouldRecommend && !changedMind) setJustRecommended(false);
          const quote = error?.quote;
          if (quote) {
            if (!changedMind) showPaidQuote(quote);
            return 'needs_confirmation';
          }
          console.error(error);
          const message =
            typeof error?.message === 'string' && error.message.length < 140
              ? error.message
              : 'Could not update recommendation. Please try again.';
          if (!changedMind) setNotice(message);
          return 'failed';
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

  // A note belongs to a saved recommendation: its Save waits here for one that
  // is still on its way. False means there is nothing to attach it to.
  const waitForRecommendation = useCallback(
    async () => activeRun.current?.done ?? true,
    []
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
    // what to draw: use these, never the raw rows, beside the button
    recommendations: shownRecommendations,
    recommendationsCount,
    waitForRecommendation,
    toggleRecommend,
    confirmPaid:
      paidIntent?.key === intentKey ? () => updateRecommendation(paidIntent.resetAt) : undefined,
    handleNoteSaved,
    noteEligibility,
    dismissNote,
    dismissNotice
  };
}
