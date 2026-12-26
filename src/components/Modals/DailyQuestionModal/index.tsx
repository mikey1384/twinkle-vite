import Icon from '~/components/Icon';
import React, { useState } from 'react';
import AIDisabledNotice from '~/components/AIDisabledNotice';
import { paperPrimaryButtonCls } from './paperTheme';
import { useAppContext, useNotiContext, useViewContext } from '~/contexts';
import DailyQuestionPanel from './DailyQuestionPanel';
import type { FreePageKind } from './DailyQuestionPanel/types';

// The reflection itself, rendered by the full-screen Daily Reflection page
// (Mikey 2026-10-12; it replaced the old modal): the panel, or the
// AI-unavailable notice with its streak-preserving button.
export function DailyQuestionContent({
  onHide,
  onCompactCardChange,
  mode = 'classic',
  trainingAxis = null,
  freeKind = null,
  onChangeFreeKind,
  initialLoadingProgress = null,
  initialLoadingDayIndex = null
}: {
  onHide: () => void;
  onCompactCardChange?: (compact: boolean) => void;
  mode?: 'classic' | 'training' | 'free';
  trainingAxis?: string | null;
  freeKind?: FreePageKind | null;
  onChangeFreeKind?: () => void;
  initialLoadingProgress?: { step: string; progress: number } | null;
  initialLoadingDayIndex?: number | null;
}) {
  const AI_FEATURES_DISABLED = useViewContext(
    (v) => v.state.aiFeaturesDisabled
  );
  const clearUnavailableDailyQuestion = useAppContext(
    (v) => v.requestHelpers.clearUnavailableDailyQuestion
  );
  const todayStats = useNotiContext((v) => v.state.todayStats);
  const onApplyTodayStatsProgress = useNotiContext(
    (v) => v.actions.onApplyTodayStatsProgress
  );
  const [preservingStreak, setPreservingStreak] = useState(false);
  const [unavailableActionMessage, setUnavailableActionMessage] = useState('');
  const dailyQuestionCompleted = !!todayStats?.dailyQuestionCompleted;

  return (
    <>
      {AI_FEATURES_DISABLED ? (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '1rem'
          }}
        >
          <AIDisabledNotice title="Today's Question Unavailable" />
          <div
            style={{
              maxWidth: '48rem',
              textAlign: 'center',
              lineHeight: 1.5
            }}
          >
            {dailyQuestionCompleted
              ? "Today's Question is already complete for today."
              : unavailableActionMessage ||
                "Press the button below to preserve today's Question streak while AI is unavailable."}
          </div>
          <button
            aria-busy={preservingStreak}
            type="button"
            className={paperPrimaryButtonCls}
            disabled={dailyQuestionCompleted || preservingStreak}
            onClick={handleUnavailableDailyQuestionClear}
          >
            {preservingStreak ? 'Preserving...' : 'Preserve my streak'}
            {(preservingStreak) && (
              <Icon icon="spinner" pulse style={{ marginLeft: '0.7rem' }} />
            )}
          </button>
        </div>
      ) : (
        <DailyQuestionPanel
          onClose={onHide}
          onCompactCardChange={onCompactCardChange}
          mode={mode}
          trainingAxis={trainingAxis}
          freeKind={freeKind}
          onChangeFreeKind={onChangeFreeKind}
          initialLoadingProgress={initialLoadingProgress}
          initialLoadingDayIndex={initialLoadingDayIndex}
        />
      )}
    </>
  );

  async function handleUnavailableDailyQuestionClear() {
    if (preservingStreak || dailyQuestionCompleted) return;
    setPreservingStreak(true);
    try {
      const result = await clearUnavailableDailyQuestion();
      if (result?.success) {
        onApplyTodayStatsProgress({
          newStats: { dailyQuestionCompleted: true }
        });
        setUnavailableActionMessage(
          "Today's Question was marked complete to preserve your streak."
        );
      } else {
        setUnavailableActionMessage(
          "Could not preserve today's Question streak right now."
        );
      }
    } catch (error) {
      console.error(error);
      setUnavailableActionMessage(
        "Could not preserve today's Question streak right now."
      );
    } finally {
      setPreservingStreak(false);
    }
  }
}
