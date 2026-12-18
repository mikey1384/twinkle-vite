import React, { useState, useEffect } from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import { css, cx } from '@emotion/css';
import { Color } from '~/constants/css';
import { useNotiContext, useAppContext, useKeyContext } from '~/contexts';
import { isCommunityFundRechargeAvailable } from '~/helpers/aiEnergy';
import { formatTodayAmount } from './todayAmounts';
import { useAgentScreenState } from '~/helpers/websiteAgentScreenState';
import DailyGoals from './DailyGoals';
import AchievementProgress from './AchievementProgress';
import TodayXPRankings from './TodayXPRankings';
import LiveNow, { useHeldWhileInteracting, useLiveNowApps } from './LiveNow';
import WaitingOn from './WaitingOn';
import MyClassesRow from './MyClassesRow';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import AiEnergyCard from '~/components/AiEnergyCard';
import { themedCardBase } from '~/theme/card';
import { useThemedCardVars } from '~/theme/hooks/useThemedCardVars';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import AiEnergyDashboardModal from '~/components/AiEnergyDashboardModal';
import { FULL_RECHARGE_COST } from '~/components/AiEnergyDashboardModal/helpers';
import KarmaHistoryModal from './KarmaHistoryModal';

// The heading stays neutral charcoal on every theme (Mikey 12-08): the
// profile color is kept for accents, not repeated on every title.
const TODAY_TITLE_COLOR = '#1e293b';
const DEFAULT_PROGRESS_COLOR = 'rgba(65, 140, 235, 1)';
// XP and Coin colors never follow the profile theme (Mikey 12-06): XP is the
// logo green number with a gold "XP", Coins the canonical orange.
const XP_NUMBER_COLOR = Color.logoGreen();
const XP_LABEL_COLOR = Color.gold();
const COIN_COLOR = Color.orange();
const KP_STAR_COLOR = '#f59e0b';

// "+1,234" / "+124.6K"; nothing gained yet reads "+0" (never a bare 0).
function formatGain(value: number) {
  const amount = formatTodayAmount(value);
  return Number(value) === 0 ? { text: '+0', exact: null } : amount;
}

// Today's Progress lives in columns, never the full window: the phone menu
// drawer (70%), Home's right column (27%), Explore's side panel (31rem, 20rem
// on tablets). This frame is the query container, so the card and everything
// in it size from the card's OWN width (container queries), in both layouts.
// Breakpoints below are the card's outer width.
const cardFrame = css`
  container: today-card / inline-size;
`;

const container = css`
  ${themedCardBase};
  padding: 1.6rem 2rem;
  background: #fff;
  border: 1px solid var(--ui-border);
  @media (max-width: 767px) {
    border: 0;
    border-radius: 0;
  }
  @container today-card (max-width: 25.9rem) {
    /* Narrow columns (small-phone drawer, tablet side panel): less side air. */
    padding-left: 1rem;
    padding-right: 1rem;
  }
  @container today-card (max-width: 20.9rem) {
    /* The narrowest side panels: the normal title may wrap. */
    .today-title {
      white-space: normal !important;
    }
  }
`;

// One header row: the title, then the rank pill (trophy) on the right.
const headerRowCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  width: 100%;
  .today-title {
    flex: 1 1 auto;
    min-width: 0;
    margin: 0;
    font-family: var(--tw-font-ui);
    font-size: 1.7rem;
    font-weight: 800;
    line-height: 1.25;
    letter-spacing: -0.01em;
    white-space: nowrap;
  }
  > button {
    flex: 0 0 auto;
  }
`;

// Today's gains: +XP, +Coins and +KP (today's, never the lifetime total) as
// three even chips; they wrap two-and-one in the narrowest columns.
const gainsStripCls = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  width: 100%;
  margin-top: 1rem;
  .today-gain {
    flex: 1 1 0;
    min-width: max-content;
    display: inline-flex;
    align-items: baseline;
    justify-content: center;
    gap: 0.35rem;
    padding: 0.65rem 0.9rem;
    border: 1px solid var(--tw-line, #e2e8f0);
    border-radius: 10px;
    background: var(--tw-surface, #ffffff);
    box-shadow: 0 1px 0 var(--tw-line, #e2e8f0);
    font-family: var(--tw-font-ui);
    font-variant-numeric: tabular-nums;
    line-height: 1.2;
    white-space: nowrap;
    text-decoration: none;
  }
  .today-gain b {
    font-size: 1.5rem;
    font-weight: 800;
  }
  .today-gain small {
    font-size: 1.2rem;
    font-weight: 700;
  }
  button.today-gain {
    appearance: none;
    margin: 0;
    color: var(--tw-karma-ink, #78350f);
    cursor: pointer;
    transition:
      background-color 0.15s ease,
      border-color 0.15s ease,
      transform 0.08s ease;
    &:hover,
    &:focus-visible {
      background: #fffbeb;
      border-color: var(--tw-karma-border, #fde68a);
      text-decoration: none;
      outline: none;
    }
    &:focus-visible {
      box-shadow:
        0 0 0 2px #ffffff,
        0 0 0 4px var(--tw-accent, #3b82f6);
    }
    &:active {
      transform: translateY(1px);
    }
    &[data-zero='true'] {
      color: var(--tw-muted, #64748b);
    }
  }
  .today-gain .kp-star {
    align-self: center;
    color: ${KP_STAR_COLOR};
    font-size: 1.25rem;
    line-height: 1;
  }
  @container today-card (max-width: 25.9rem) {
    gap: 0.5rem;
    .today-gain {
      padding: 0.55rem 0.7rem;
    }
    .today-gain b {
      font-size: 1.4rem;
    }
  }
`;

// Goals and badges. Narrow cards (most real columns): the circle row, then the
// badge row, both at the compact size; badges go 3 + 2 when even 5 don't fit.
// Wide cards (34rem+): one row, badges after a hairline divider. DailyGoals'
// root steps aside (display: contents) so its rows are grid items; anything
// else it shows (streak repair, "Great job") spans the full width below.
const goalsRowCls = css`
  margin-top: 0.4rem;
`;

const goalsAndBadgesCompactCls = css`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  justify-items: center;
  align-items: center;
  .today-goals {
    display: contents;
  }
  .today-goals > * {
    grid-column: 1 / -1;
    justify-self: stretch;
  }
  .today-goals > .today-goals-row {
    grid-column: 1;
    grid-row: 1;
    justify-self: center;
  }
  .today-badges {
    grid-column: 1;
    grid-row: 2;
    margin-top: 0.2rem;
    max-width: 100%;
  }
  .today-badges > div {
    flex-wrap: wrap;
    justify-content: center;
  }
  @container today-card (min-width: 38.5rem) {
    grid-template-columns: auto auto;
    justify-content: center;
    .today-badges {
      grid-column: 2;
      grid-row: 1;
      margin-top: 0.6rem;
      margin-left: 0.4rem;
      padding-left: 0.4rem;
      border-left: 1px solid var(--ui-border);
    }
  }
`;

const buttonRankTextClass = css`
  font-size: 1.2rem;
  font-weight: 700;
  margin-left: 0.35rem;
  display: inline-flex;
  align-items: center;
`;
const buttonRankTextOnlyClass = css`
  font-size: 1.2rem;
  font-weight: 700;
`;

// Energy sits in the card itself under a hairline (no box inside the box).
const aiEnergyPanelCls = css`
  margin: 1.2rem 0 0;
  padding: 1.2rem 0 0;
  border-top: 1px solid var(--tw-line, #e2e8f0);
  > * {
    max-width: 40rem;
    margin-left: auto;
    margin-right: auto;
  }
`;

const aiEnergyPanelButtonWrapCls = css`
  display: flex;
  justify-content: center;
  margin-top: 0.8rem;
  /* One line ("Open AI Energy") rather than an awkward wrap inside. */
  button {
    max-width: 100%;
    white-space: nowrap;
  }

  @media (max-width: 767px) {
    width: 100%;
  }
`;

interface AiUsagePolicy {
  dayIndex?: number;
  // recharge opens under 5% (Mikey 11-28)
  canRecharge?: boolean;
  energyPercent?: number;
  energySegments?: number;
  energyRemaining?: number;
  resetCost?: number;
  communityFundRechargeCoinsRemaining?: number;
  currentMode?: 'full_quality' | 'low_energy';
  communityFundResetEligibility?: {
    eligible: boolean;
    requirements: Array<{
      key: string;
      done: boolean;
    }>;
  };
}

export default function TodayStats({
  isDailyRewardChecked,
  isDailyBonusButtonShown,
  myAchievementsObj,
  onSetMyAchievementsObj
}: {
  isDailyRewardChecked: boolean;
  isDailyBonusButtonShown: boolean;
  myAchievementsObj: any;
  onSetMyAchievementsObj: (myAchievementsObj: any) => void;
}) {
  const [myTodayRank, setMyTodayRank] = useState<number | null>(null);
  const [aiEnergyDashboardModalShown, setAiEnergyDashboardModalShown] =
    useState(false);
  const [karmaHistoryModalShown, setKarmaHistoryModalShown] = useState(false);
  const todayProgressRole = useRoleColor('todayProgressText', {
    fallback: 'logoBlue'
  });
  const buttonRole = useRoleColor('button', { fallback: 'logoBlue' });

  const todayProgressColor =
    todayProgressRole.getColor() || DEFAULT_PROGRESS_COLOR;

  const buttonColor = buttonRole.colorKey;
  const myId = useKeyContext((v) => v.myState.userId);
  // Anyone live in an app: show Live now and compact the top of the card so
  // its height stays about the same. Nobody live: the card is unchanged.
  // A profile popup opened from a Live now face keeps the list (and the row)
  // in place until it closes, even if that app empties meanwhile.
  const [liveNowPopupOpen, setLiveNowPopupOpen] = useState(false);
  const { displayed: liveApps, handlers: liveNowHoldHandlers } =
    useHeldWhileInteracting(useLiveNowApps(myId), liveNowPopupOpen);
  const compact = liveApps.length > 0;
  const communityFunds = useKeyContext((v) => v.myState.communityFunds);
  const communityFundsLoaded = useKeyContext(
    (v) => v.myState.communityFundsLoaded
  );
  const todayStats = useNotiContext((v) => v.state.todayStats);
  const aiUsagePolicy = todayStats?.aiUsagePolicy as AiUsagePolicy | null;
  const onUpdateTodayStats = useNotiContext(
    (v) => v.actions.onUpdateTodayStats
  );
  const loadTodayRankings = useAppContext(
    (v) => v.requestHelpers.loadTodayRankings
  );

  const { cardVars } = useThemedCardVars({
    role: 'sectionPanel',
    intensity: 0.05
  });
  const energyPercentValue = Math.max(
    0,
    Math.min(100, Number(aiUsagePolicy?.energyPercent ?? 0))
  );
  const energySegments = Math.max(
    1,
    Number(aiUsagePolicy?.energySegments || 5)
  );
  const rechargeCost = Math.max(
    1,
    Number(aiUsagePolicy?.resetCost || FULL_RECHARGE_COST)
  );
  // Charge shows under 5% (Mikey 11-28); an older API keeps empty-only.
  const energyIsEmpty =
    typeof aiUsagePolicy?.canRecharge === 'boolean'
      ? aiUsagePolicy.canRecharge
      : Number(aiUsagePolicy?.energyRemaining || 0) <= 0;
  const communityChargeAvailable = isCommunityFundRechargeAvailable({
    aiUsagePolicy,
    communityFunds,
    communityFundsKnown: communityFundsLoaded
  });
  const energyChargeAttentionKey = aiUsagePolicy
    ? [
        'today-stats',
        aiUsagePolicy.dayIndex || 'unknown',
        energyIsEmpty ? 'empty' : 'full',
        communityChargeAvailable ? 'free' : 'paid',
        rechargeCost
      ].join(':')
    : '';
  const energyButtonLabel = energyIsEmpty ? 'Charge' : 'Open AI Energy';

  // Hands Zero and Ciel today's progress card as shown: XP and Coins earned,
  // the user's rank, which daily tasks are done and the AI Energy left.
  useAgentScreenState(
    'todayProgress',
    todayStats?.loaded
      ? {
          xpEarned: Number(todayStats.xpEarned || 0),
          coinsEarned: Number(todayStats.coinsEarned || 0),
          kpGainedToday: Math.max(0, Number(todayStats.kpGainedToday) || 0),
          todayRank: myTodayRank,
          dailyTasksDone: {
            wordle: (todayStats.achievedDailyGoals || []).includes('W'),
            grammarbles: (todayStats.achievedDailyGoals || []).includes('G'),
            aiStory: (todayStats.achievedDailyGoals || []).includes('A')
          },
          dailyRewardChecked: isDailyRewardChecked,
          dailyBonusButtonShown: isDailyBonusButtonShown,
          aiEnergyPercent: aiUsagePolicy ? energyPercentValue : null
        }
      : null,
    { background: true }
  );

  useEffect(() => {
    let cancelled = false;

    async function fetchTodayRank() {
      if (Number(todayStats?.xpEarned || 0) > 0) {
        try {
          const { myTodayRank } = await loadTodayRankings({ limit: 1 });
          if (!cancelled) {
            setMyTodayRank(myTodayRank);
          }
        } catch (error) {
          if (!cancelled) {
            console.error('Error fetching today rank:', error);
          }
        }
      } else if (!cancelled) {
        setMyTodayRank(null);
      }
    }

    if (todayStats?.loaded) {
      fetchTodayRank();
    }

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todayStats?.xpEarned, todayStats?.loaded]);

  const xpAmount = formatGain(Number(todayStats?.xpEarned || 0));
  const coinsAmount = formatGain(Number(todayStats?.coinsEarned || 0));
  const coinsLabel = Number(todayStats?.coinsEarned) === 1 ? 'Coin' : 'Coins';
  const kpGainedToday = Math.max(0, Number(todayStats?.kpGainedToday) || 0);
  const kpAmount = formatGain(kpGainedToday);

  const trophyButton = (
    <Button
      onClick={() =>
        onUpdateTodayStats({
          newStats: { showXPRankings: !todayStats?.showXPRankings }
        })
      }
      color={buttonColor}
      style={{
        minWidth: '3.6rem',
        height: '3.2rem',
        padding: myTodayRank ? '0 0.9rem' : '0 0.8rem',
        borderRadius: '999px',
        fontSize: myTodayRank ? '1.4rem' : '1.3rem',
        fontWeight: myTodayRank ? 800 : 'normal'
      }}
      variant={todayStats?.showXPRankings ? 'solid' : 'soft'}
      tone={!todayStats?.showXPRankings ? 'raised' : undefined}
    >
      {myTodayRank ? (
        myTodayRank <= 3 ? (
          <>
            <Icon icon="trophy" />
            <span className={buttonRankTextClass}>#{myTodayRank}</span>
          </>
        ) : (
          <span className={buttonRankTextOnlyClass}>#{myTodayRank}</span>
        )
      ) : (
        <Icon icon="trophy" />
      )}
    </Button>
  );

  return (
    <ErrorBoundary componentPath="Notification/TodayStats">
      <div className={cardFrame}>
        <div
          className={container}
          {...liveNowHoldHandlers}
          style={{
            marginBottom: '1rem',
            ...(compact
              ? { paddingTop: '1.2rem', paddingBottom: '1.2rem' }
              : {}),
            ...cardVars
          }}
        >
          {todayStats?.loaded ? (
            <div>
              <div className={headerRowCls}>
                <h3
                  className="today-title"
                  style={{ color: TODAY_TITLE_COLOR }}
                >{`Today's Progress`}</h3>
                {trophyButton}
              </div>
              <div className={gainsStripCls} aria-label="Today's gains">
                <span
                  className="today-gain"
                  title={xpAmount.exact ? `${xpAmount.exact} XP` : undefined}
                >
                  <b style={{ color: XP_NUMBER_COLOR }}>{xpAmount.text}</b>{' '}
                  <small style={{ color: XP_LABEL_COLOR }}>XP</small>
                </span>
                <span
                  className="today-gain"
                  title={
                    coinsAmount.exact
                      ? `${coinsAmount.exact} ${coinsLabel}`
                      : undefined
                  }
                >
                  <b style={{ color: COIN_COLOR }}>{coinsAmount.text}</b>{' '}
                  <small style={{ color: COIN_COLOR }}>{coinsLabel}</small>
                </span>
                <button
                  type="button"
                  className="today-gain"
                  data-zero={kpGainedToday === 0 ? 'true' : undefined}
                  title="View Karma award history"
                  aria-label={`${
                    kpAmount.exact || kpAmount.text
                  } KP earned today. View Karma award history`}
                  onClick={(event) => {
                    event.stopPropagation();
                    setKarmaHistoryModalShown(true);
                  }}
                >
                  <span className="kp-star" aria-hidden="true">
                    ★
                  </span>
                  <b>{kpAmount.text}</b>{' '}
                  <small>KP</small>
                </button>
              </div>
              {/* One stable tree in both layouts: switching compact only swaps
                CSS, so AchievementProgress (which loads achievements on
                mount) and any open achievement window never remount. */}
              <div
                className={cx(
                  goalsRowCls,
                  compact && goalsAndBadgesCompactCls
                )}
              >
                <DailyGoals
                  compact={compact}
                  achievedGoals={todayStats.achievedDailyGoals || []}
                  isChecked={isDailyRewardChecked}
                  isDailyBonusButtonShown={isDailyBonusButtonShown}
                />
                <AchievementProgress
                  compact={compact}
                  myAchievementsObj={myAchievementsObj}
                  onSetMyAchievementsObj={onSetMyAchievementsObj}
                />
              </div>
              {compact ? (
                <LiveNow
                  apps={liveApps}
                  accentColor={todayProgressColor}
                  buttonColor={buttonColor}
                  onPopupOpenChange={setLiveNowPopupOpen}
                />
              ) : null}
              {/* approved teachers only: their classes (renders nothing otherwise) */}
              <MyClassesRow
                accentColor={todayProgressColor}
                buttonColor={buttonColor}
              />
              {/* what the member is waiting on (renders nothing when nothing is) */}
              <WaitingOn accentColor={todayProgressColor} />
              {!!aiUsagePolicy && (
                <div className={aiEnergyPanelCls}>
                  <AiEnergyCard
                    variant="inline"
                    wrapWhenNarrow
                    energyPercent={energyPercentValue}
                    energyPolicy={aiUsagePolicy}
                    energySegments={energySegments}
                    mode={aiUsagePolicy?.currentMode}
                    resetNeeded={energyIsEmpty}
                    resetCost={rechargeCost}
                    communityFundsEligible={communityChargeAvailable}
                    chargeCtaAttentionKey={energyChargeAttentionKey}
                    themeColor={buttonColor}
                  />
                  <div className={aiEnergyPanelButtonWrapCls}>
                    <Button
                      color={
                        buttonRole.themeName === 'logoBlue' ? 'gold' : 'partner'
                      }
                      variant="soft"
                      tone="raised"
                      size="sm"
                      uppercase={false}
                      onClick={() => setAiEnergyDashboardModalShown(true)}
                      style={{
                        minWidth: '10.5rem'
                      }}
                    >
                      <Icon icon="bolt" />
                      <span>{energyButtonLabel}</span>
                    </Button>
                  </div>
                </div>
              )}
              {todayStats.showXPRankings && <TodayXPRankings />}
              {aiEnergyDashboardModalShown && (
                <AiEnergyDashboardModal
                  modalLevel={3}
                  onHide={() => setAiEnergyDashboardModalShown(false)}
                />
              )}
              {karmaHistoryModalShown && (
                <KarmaHistoryModal
                  initialKpGainedToday={kpGainedToday}
                  onHide={() => setKarmaHistoryModalShown(false)}
                />
              )}
            </div>
          ) : (
            <Loading />
          )}
        </div>
      </div>
    </ErrorBoundary>
  );
}
