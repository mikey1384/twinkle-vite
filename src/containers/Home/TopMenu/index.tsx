import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties
} from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import InputPanel from './InputPanel';
import {
  CHAT_ID_BASE_NUMBER,
  GENERAL_CHAT_ID,
  GENERAL_CHAT_PATH_ID
} from '~/constants/defaultValues';
import {
  useAppContext,
  useChatContext,
  useHomeContext,
  useKeyContext,
  useNotiContext,
  useViewContext
} from '~/contexts';
import { css } from '@emotion/css';
import { Color, mobileMaxWidth, borderRadius } from '~/constants/css';
import { useNavigate } from 'react-router-dom';
import DailyBonusButton from '~/components/Buttons/DailyBonusButton';
import CollectRewardsButton from '~/components/Buttons/CollectRewardsButton';
import ChessOptionsModal from './ChessOptionsModal';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import DailyRewardBoostStrip from '~/components/DailyRewardBoostStrip';
import { getDailyRewardPreviewStreak } from '~/helpers';
import { navigateToChatWithPendingChessModal } from '~/helpers/pendingChessModalNavigation';
import { useThemeTokens } from '~/theme/hooks/useThemeTokens';
import { resolveColorValue } from '~/theme/resolveColor';
import { useAgentScreenState } from '~/helpers/websiteAgentScreenState';
import {
  getNavigationLocationKey,
  useNavigationFeedback
} from '~/containers/App/navigationFeedback';

const ARENA_PATH = '/arena';
const ARENA_KEY = getNavigationLocationKey(ARENA_PATH);

const NO_DAILY_GOALS: string[] = [];

// One height and corner for every quick action (A / G / W / Q, Collect
// Rewards, Upload, Chess, Omok), matching the Boost status bar above them.
const QUICK_ACTION_STYLE: React.CSSProperties = {
  height: '3.6rem',
  minHeight: '3.6rem',
  borderRadius: '1rem',
  boxSizing: 'border-box'
};
const QUICK_ACTION_ICON_STYLE: React.CSSProperties = {
  ...QUICK_ACTION_STYLE,
  minWidth: '4.4rem'
};

export default function TopMenu({
  onInputModalButtonClick,
  onPlayGrammarGame,
  onDailyQuestionClick,
  showDailyRewardBoostStrip = true,
  style
}: {
  onInputModalButtonClick: (v?: string) => void;
  onPlayGrammarGame: () => void;
  onDailyQuestionClick: () => void;
  showDailyRewardBoostStrip?: boolean;
  style?: React.CSSProperties;
}) {
  const AI_FEATURES_DISABLED = useViewContext(
    (v) => v.state.aiFeaturesDisabled
  );
  const navigate = useNavigate();
  // the site's navigation feedback (as the main navs use it): the Arena
  // button waits at once, and spins if the page takes a moment to open
  const {
    loadingTarget: navLoadingTarget,
    pendingTarget: navPendingTarget,
    onNavigationStart
  } = useNavigationFeedback();
  const wordleTimerIdRef = useRef<any>(null);
  const chessTimerIdRef = useRef<any>(null);
  const omokTimerIdRef = useRef<any>(null);
  const chatLoadedRef = useRef(false);
  const todayStats = useNotiContext((v) => v.state.todayStats);
  const dailyRewardPreviewStreak = getDailyRewardPreviewStreak(todayStats);
  const chatLoaded = useChatContext((v) => v.state.loaded);
  const [isDailyBonusButtonShown, setIsDailyBonusButtonShown] = useState(
    !AI_FEATURES_DISABLED &&
      !!todayStats.dailyHasBonus &&
      !todayStats.dailyBonusAttempted &&
      todayStats.dailyRewardResultViewed
  );
  useEffect(() => {
    chatLoadedRef.current = chatLoaded;
  }, [chatLoaded]);
  const onUpdateTodayStats = useNotiContext(
    (v) => v.actions.onUpdateTodayStats
  );
  const dailyRewardModalShown = useNotiContext(
    (v) => v.state.dailyRewardModalShown
  );
  const onUpdateSelectedChannelId = useChatContext(
    (v) => v.actions.onUpdateSelectedChannelId
  );
  const onSetPendingChessModalChannelId = useChatContext(
    (v) => v.actions.onSetPendingChessModalChannelId
  );
  const onSetOmokModalShown = useChatContext(
    (v) => v.actions.onSetOmokModalShown
  );
  const onSetWordleModalShown = useChatContext(
    (v) => v.actions.onSetWordleModalShown
  );
  const onSetChessPuzzleModalShown = useHomeContext(
    (v) => v.actions.onSetChessPuzzleModalShown
  );
  const onOpenSigninModal = useAppContext(
    (v) => v.user.actions.onOpenSigninModal
  );
  const [loadingChess, setLoadingChess] = useState(false);
  const [loadingOmok, setLoadingOmok] = useState(false);
  const [chessModalShown, setChessModalShown] = useState(false);
  const username = useKeyContext((v) => v.myState.username);
  const userId = useKeyContext((v) => v.myState.userId);
  const isMountedRef = useRef(true);
  const [loadingWordle, setLoadingWordle] = useState(false);
  // Wordle opens once the chat has loaded, which can take a few seconds:
  // Zero and Ciel wait for it instead of taking the pause for a failure.
  useAgentScreenState(
    'wordleButton',
    loadingWordle ? { opening: true } : null,
    {
      background: true
    }
  );
  const { themeRoles } = useThemeTokens({
    intensity: 0.06
  });
  const topMenuVars = useMemo<CSSProperties>(() => {
    const headingColor =
      resolveColorValue(
        themeRoles.sectionPanelText?.color,
        themeRoles.sectionPanelText?.opacity
      ) ||
      resolveColorValue(
        themeRoles.sectionPanel?.color,
        themeRoles.sectionPanel?.opacity
      ) ||
      Color.darkerGray();
    const textColor =
      resolveColorValue(
        themeRoles.sectionPanel?.color,
        themeRoles.sectionPanel?.opacity
      ) || headingColor;
    const headingShadowColor = resolveColorValue(
      themeRoles.sectionPanelText?.shadow
    );
    const borderColor = 'var(--ui-border)';
    // Do not theme this panel's background; keep it neutral
    const backgroundColor = '#ffffff';
    const vars: Record<string, string> = {
      '--topmenu-bg': backgroundColor,
      '--topmenu-border': borderColor,
      '--topmenu-heading': headingColor,
      '--topmenu-text': textColor
    };
    if (headingShadowColor) {
      vars['--topmenu-heading-shadow'] = `0 1px 0 ${headingShadowColor}`;
    }
    return vars as CSSProperties;
  }, [themeRoles]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (wordleTimerIdRef.current) {
        clearTimeout(wordleTimerIdRef.current);
      }
      if (chessTimerIdRef.current) {
        clearTimeout(chessTimerIdRef.current);
      }
      if (omokTimerIdRef.current) {
        clearTimeout(omokTimerIdRef.current);
      }
    };
  }, []);
  useEffect(() => {
    setIsDailyBonusButtonShown(
      !AI_FEATURES_DISABLED &&
        !!todayStats?.dailyHasBonus &&
        !dailyRewardModalShown &&
        !todayStats?.dailyBonusAttempted &&
        !!todayStats?.dailyRewardResultViewed
    );
  }, [
    dailyRewardModalShown,
    todayStats?.dailyBonusAttempted,
    todayStats?.dailyRewardResultViewed,
    todayStats?.dailyHasBonus,
    AI_FEATURES_DISABLED
  ]);
  const achievedDailyGoals: string[] =
    todayStats?.achievedDailyGoals || NO_DAILY_GOALS;
  const dailyQuestionCompleted = !!todayStats?.dailyQuestionCompleted;
  const dailyQuestionShiny = !dailyQuestionCompleted;
  const allGoalsAchieved = useMemo(
    () => achievedDailyGoals.length === 3,
    [achievedDailyGoals.length]
  );
  const isAchieved = useCallback(
    (goal: any) => achievedDailyGoals.includes(goal),
    [achievedDailyGoals]
  );
  const checkUnansweredChess = useAppContext(
    (v) => v.requestHelpers.checkUnansweredChess
  );
  const checkUnansweredOmok = useAppContext(
    (v) => v.requestHelpers.checkUnansweredOmok
  );

  useEffect(() => {
    if (!userId) return;
    handleCheckUnansweredChess();
    handleCheckUnansweredOmok();

    async function handleCheckUnansweredChess() {
      try {
        const { unansweredChessMsgChannelId } = await checkUnansweredChess();
        onUpdateTodayStats({
          newStats: { unansweredChessMsgChannelId }
        });
      } catch (error) {
        console.error('Error checking unanswered chess:', error);
      }
    }
    async function handleCheckUnansweredOmok() {
      try {
        const { unansweredOmokMsgChannelId } = await checkUnansweredOmok();
        onUpdateTodayStats({
          newStats: { unansweredOmokMsgChannelId }
        });
      } catch (error) {
        console.error('Error checking unanswered omok:', error);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  return (
    <ErrorBoundary componentPath="Home/Stories/TopMenu">
      <div
        style={{
          marginBottom: '1rem',
          ...topMenuVars,
          ...style
        }}
        className={css`
          background: var(--topmenu-bg, ${Color.whiteGray()});
          color: var(--topmenu-text, ${Color.darkerGray()});
          font-size: 1.7rem;
          padding: 1.2rem;
          border: 1px solid var(--topmenu-border, var(--ui-border));
          border-radius: ${borderRadius};
          box-shadow: none;
          backdrop-filter: none;
          p {
            font-size: 2rem;
            font-weight: bold;
            color: var(--topmenu-heading, ${Color.darkerGray()});
            text-shadow: var(--topmenu-heading-shadow, none);
            @media (max-width: ${mobileMaxWidth}) {
              font-size: 1.7rem;
            }
          }
          @media (max-width: ${mobileMaxWidth}) {
            border-radius: 0;
            border-top: 0;
            border-left: 0;
            border-right: 0;
          }
        `}
      >
        <p>
          {username ? `Hi, ${username}!` : 'Hi there!'} What do you want to do
          today?
        </p>
        <InputPanel onInputModalButtonClick={onInputModalButtonClick} />
        {!!userId && showDailyRewardBoostStrip && (
          <DailyRewardBoostStrip
            allowCompactToggle
            hideCompactSummaryOnMobile
            streak={dailyRewardPreviewStreak}
            wordle={todayStats.dailyTaskStatus?.wordle}
            grammarbles={todayStats.dailyTaskStatus?.grammarbles}
            aiStory={todayStats.dailyTaskStatus?.aiStory}
            loadingStates={
              todayStats.loading
                ? {
                    wordle: !todayStats.dailyTaskStatus?.wordle,
                    grammarbles: !todayStats.dailyTaskStatus?.grammarbles,
                    aiStory: !todayStats.dailyTaskStatus?.aiStory
                  }
                : undefined
            }
            style={{ marginTop: '1rem' }}
          />
        )}
        <div
          className={css`
            margin-top: 1.5rem;
            display: flex;
            flex-wrap: wrap;
            gap: 1rem;
            justify-content: space-between;
            @media (max-width: 1100px) {
              justify-content: center;
            }
          `}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.8rem'
            }}
          >
            <ErrorBoundary componentPath="Home/Stories/TopMenu/ArenaButton">
              <GameCTAButton
                icon="wand-magic-sparkles"
                variant="logoBlue"
                size="md"
                style={QUICK_ACTION_STYLE}
                shiny={false}
                disabled={navPendingTarget === ARENA_KEY}
                loading={navLoadingTarget === ARENA_KEY}
                onClick={handleArenaClick}
              >
                A{allGoalsAchieved ? '' : 'rena'}
                {isAchieved('A') ? ' ✓' : ''}
              </GameCTAButton>
            </ErrorBoundary>
            <ErrorBoundary componentPath="Home/Stories/TopMenu/GrammarGameButton">
              <GameCTAButton
                icon="spell-check"
                variant="magenta"
                size="md"
                style={QUICK_ACTION_STYLE}
                shiny={false}
                onClick={handlePlayGrammarGame}
              >
                G{allGoalsAchieved ? '' : 'rammarbles'}
                {isAchieved('G') ? ' ✓' : ''}
              </GameCTAButton>
            </ErrorBoundary>
            <ErrorBoundary componentPath="Home/Stories/TopMenu/WordleButton">
              <GameCTAButton
                icon="puzzle-piece"
                variant="gold"
                size="md"
                style={QUICK_ACTION_STYLE}
                shiny={false}
                data-twinkle-guide="wordle-button"
                onClick={handleWordleButtonClick}
              >
                W{allGoalsAchieved ? '' : 'ordle'}
                {isAchieved('W') ? ' ✓' : ''}
              </GameCTAButton>
            </ErrorBoundary>
            <ErrorBoundary componentPath="Home/Stories/TopMenu/DailyQuestionButton">
              <GameCTAButton
                icon="lightbulb"
                variant="purple"
                size="md"
                style={QUICK_ACTION_STYLE}
                shiny={dailyQuestionShiny}
                data-twinkle-guide="daily-reflection-entry"
                onClick={handleDailyQuestionClick}
              >
                {allGoalsAchieved ? 'Q' : "Today's Q"}
                {dailyQuestionCompleted ? ' ✓' : ''}
              </GameCTAButton>
            </ErrorBoundary>
            {allGoalsAchieved &&
              (isDailyBonusButtonShown ? (
                <DailyBonusButton style={QUICK_ACTION_STYLE} />
              ) : (
                <CollectRewardsButton
                  isChecked={!!todayStats?.dailyRewardResultViewed}
                  style={QUICK_ACTION_STYLE}
                />
              ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
            <ErrorBoundary componentPath="Home/Stories/TopMenu/PostPicsButton">
              <GameCTAButton
                icon="upload"
                variant="success"
                size="md"
                style={QUICK_ACTION_ICON_STYLE}
                shiny={false}
                onClick={() => {
                  if (!userId) return onOpenSigninModal();
                  onInputModalButtonClick('file');
                }}
              >
                {''}
              </GameCTAButton>
            </ErrorBoundary>
            <ErrorBoundary componentPath="Home/Stories/TopMenu/ChessButton">
              <GameCTAButton
                icon="chess"
                variant={
                  todayStats.unansweredChessMsgChannelId ? 'orange' : 'neutral'
                }
                size="md"
                style={QUICK_ACTION_ICON_STYLE}
                shiny={false}
                loading={loadingChess}
                onClick={handleChessButtonClick}
              >
                {''}
              </GameCTAButton>
            </ErrorBoundary>
            {todayStats.unansweredOmokMsgChannelId && (
              <ErrorBoundary componentPath="Home/Stories/TopMenu/OmokButton">
                <GameCTAButton
                  variant="orange"
                  size="md"
                  style={QUICK_ACTION_ICON_STYLE}
                  shiny={false}
                  loading={loadingOmok}
                  onClick={handleNavigateToOmokMessage}
                >
                  O
                </GameCTAButton>
              </ErrorBoundary>
            )}
          </div>
        </div>
      </div>
      {chessModalShown && (
        <ChessOptionsModal
          onHide={() => setChessModalShown(false)}
          unansweredChessMsgChannelId={todayStats.unansweredChessMsgChannelId}
          onNavigateToChessMessage={handleNavigateToChessMessage}
          onPlayPuzzles={handlePlayPuzzles}
        />
      )}
    </ErrorBoundary>
  );

  function handlePlayGrammarGame() {
    if (!userId) {
      onOpenSigninModal();
      return;
    }
    clearTimeout(wordleTimerIdRef.current);
    wordleTimerIdRef.current = null;
    setLoadingWordle(false);
    clearTimeout(chessTimerIdRef.current);
    chessTimerIdRef.current = null;
    setLoadingChess(false);
    onPlayGrammarGame();
  }

  function handleDailyQuestionClick() {
    if (!userId) {
      onOpenSigninModal();
      return;
    }
    onDailyQuestionClick();
  }

  function handleWordleButtonClick({ isRetry = false } = {}) {
    if (!userId) {
      onOpenSigninModal();
      return;
    }
    if (!isMountedRef.current) return;

    if (!isRetry && loadingWordle) return;

    if (chatLoadedRef.current) {
      onUpdateSelectedChannelId(GENERAL_CHAT_ID);
      onSetWordleModalShown(true);
      navigate(`/chat/${GENERAL_CHAT_PATH_ID}`);
    } else {
      setLoadingWordle(true);
      wordleTimerIdRef.current = setTimeout(
        () => handleWordleButtonClick({ isRetry: true }),
        500
      );
    }
  }

  function handleChessButtonClick(): any {
    if (!userId) {
      onOpenSigninModal();
      return;
    }
    if (!isMountedRef.current) return;
    setChessModalShown(true);
  }

  function handleArenaClick() {
    if (!userId) {
      onOpenSigninModal();
      return;
    }
    onNavigationStart(ARENA_PATH);
  }

  async function handleNavigateToChessMessage(): Promise<void> {
    if (!isMountedRef.current) return;
    setLoadingChess(true);
    setChessModalShown(false);
    if (!chatLoadedRef.current) {
      chessTimerIdRef.current = setTimeout(
        () => handleNavigateToChessMessage(),
        500
      );
      return;
    }

    let unansweredChessMsgChannelId: number | null = null;
    try {
      const result = await checkUnansweredChess();
      unansweredChessMsgChannelId =
        Number(result?.unansweredChessMsgChannelId) || null;
    } catch (error) {
      console.error('Error checking unanswered chess:', error);
      if (isMountedRef.current) {
        setLoadingChess(false);
      }
      return;
    }

    if (!isMountedRef.current) return;
    onUpdateTodayStats({ newStats: { unansweredChessMsgChannelId } });
    if (!unansweredChessMsgChannelId) {
      setLoadingChess(false);
      return;
    }

    navigateToChatWithPendingChessModal({
      channelId: unansweredChessMsgChannelId,
      chatPath: `/chat/${
        Number(CHAT_ID_BASE_NUMBER) + Number(unansweredChessMsgChannelId)
      }`,
      navigate,
      onSetPendingChessModalChannelId,
      onUpdateSelectedChannelId
    });
    setLoadingChess(false);
  }

  function handleNavigateToOmokMessage(): any {
    if (!isMountedRef.current) return;
    setLoadingOmok(true);
    if (!chatLoadedRef.current) {
      omokTimerIdRef.current = setTimeout(
        () => handleNavigateToOmokMessage(),
        500
      );
      return;
    }
    onUpdateSelectedChannelId(todayStats.unansweredOmokMsgChannelId);
    onUpdateTodayStats({ newStats: { unansweredOmokMsgChannelId: null } });
    omokTimerIdRef.current = setTimeout(() => {
      if (!isMountedRef.current) return;
      navigate(
        `/chat/${
          Number(CHAT_ID_BASE_NUMBER) +
          Number(todayStats.unansweredOmokMsgChannelId)
        }`
      );
      setTimeout(() => {
        onSetOmokModalShown(true);
      }, 1000);
    }, 10);
  }

  function handlePlayPuzzles() {
    setChessModalShown(false);
    onSetChessPuzzleModalShown(true);
  }
}
