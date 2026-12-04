import { useSyncExternalStore } from 'react';
import { useAppContext, useKeyContext, useNotiContext } from '~/contexts';
import { socket } from '~/constants/sockets/api';
import { getStoredItem } from '~/helpers/userDataHelpers';
import {
  createResyncGapGuard,
  PRESENCE_RESYNC_EVENT
} from '~/helpers/presenceLive';
import {
  buildWordBattleChallengeKey,
  createWordBattleChallengeStore,
  type WordBattleLogMode
} from './wordBattleChallengeStore';

const store = createWordBattleChallengeStore();

export default function useWordBattleChallenges() {
  const userId = useKeyContext((v) => v.myState.userId);
  const challengeWordBattleQuestion = useAppContext(
    (v) => v.requestHelpers.challengeWordBattleQuestion
  );
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const onUpdateTodayStats = useNotiContext(
    (v) => v.actions.onUpdateTodayStats
  );
  const reviews = useSyncExternalStore(store.subscribe, () =>
    store.get(userId)
  );

  return { reviews, startReview };

  function startReview({
    mode,
    playId,
    questionIndex,
    claimIndex
  }: {
    mode: WordBattleLogMode;
    playId: number;
    questionIndex: number;
    claimIndex?: number | null;
  }) {
    const challengeKey = buildWordBattleChallengeKey({
      mode,
      playId,
      questionIndex,
      claimIndex
    });
    return store.start(userId, challengeKey, async (onThought) => {
      const isCurrentUser = () => Number(getStoredItem('userId')) === userId;
      const gap = createResyncGapGuard();
      const handleResync = () => gap.markResynced();
      const handleThought = (event: {
        challengeKey: string;
        thoughtContent: string;
        isDelta?: boolean;
      }) => {
        if (
          event.challengeKey === challengeKey &&
          isCurrentUser() &&
          gap.accept(event.isDelta)
        ) {
          onThought(event.thoughtContent, event.isDelta);
        }
      };
      socket.on(PRESENCE_RESYNC_EVENT, handleResync);
      socket.on('word_battle_challenge_thought_streamed', handleThought);
      try {
        const response = await challengeWordBattleQuestion({
          mode,
          playId,
          questionIndex,
          claimIndex
        });
        if (isCurrentUser()) {
          if (response.aiUsagePolicy) {
            onUpdateTodayStats({
              newStats: { aiUsagePolicy: response.aiUsagePolicy }
            });
          }
          if (typeof response.newBalance === 'number') {
            onSetUserState({
              userId,
              newState: { twinkleCoins: response.newBalance }
            });
          }
        }
        return response;
      } catch (error: any) {
        if (isCurrentUser() && error?.aiUsagePolicy) {
          onUpdateTodayStats({
            newStats: { aiUsagePolicy: error.aiUsagePolicy }
          });
        }
        throw error;
      } finally {
        socket.off('word_battle_challenge_thought_streamed', handleThought);
        socket.off(PRESENCE_RESYNC_EVENT, handleResync);
      }
    });
  }
}
