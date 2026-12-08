import React from 'react';
import { css, keyframes } from '@emotion/css';
import Icon from '~/components/Icon';
import {
  Color,
  desktopMinWidth,
  getStreakColor,
  mobileMaxWidth,
  tabletMaxWidth
} from '~/constants/css';
import { useAppContext, useNotiContext } from '~/contexts';
import { buildTodayStatsPatchFromDailyTaskStatus } from '~/helpers';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import ScopedTheme from '~/theme/ScopedTheme';
import { useSectionPanelVars } from '~/theme/hooks/useSectionPanelVars';

type Focus = 'all' | 'wordle' | 'grammarbles' | 'aiStory';
type TaskKey = Exclude<Focus, 'all'>;
// The API sends each task's targets (guesses, levels) in the daily task
// status; these are only the fallbacks for an API that predates them.
const FALLBACK_WORDLE_EXCELLENCE_MAX_GUESSES = 4;
const FALLBACK_DAILY_TASK_LEVEL_CAP = 5;
const stackedCompactBoostQuery = `(max-width: ${mobileMaxWidth}), (min-width: ${desktopMinWidth}) and (max-width: ${tabletMaxWidth}) and (orientation: portrait)`;
type Tone = 'logoBlue' | 'orange' | 'magenta' | 'gold' | 'green' | 'gray';

interface BoostRow {
  label: string;
  title: string;
  description: string;
  tone: Tone;
  basicAchieved: boolean;
  excellenceAchieved: boolean;
  isLoading?: boolean;
}

const compactFireAnimation = keyframes`
  0%, 100% { transform: scale(1) rotate(-3deg); }
  50% { transform: scale(1.08) rotate(3deg); }
`;

const spinnerAnimation = keyframes`
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
`;

export default function DailyRewardBoostStrip({
  streak,
  wordle,
  grammarbles,
  aiStory,
  loadingStates,
  focus = 'all',
  allowCompactToggle = false,
  hideCompactSummaryOnMobile = false,
  style
}: {
  streak: number;
  wordle?: any;
  grammarbles?: any;
  aiStory?: any;
  loadingStates?: Partial<Record<TaskKey, boolean>>;
  focus?: Focus;
  allowCompactToggle?: boolean;
  hideCompactSummaryOnMobile?: boolean;
  style?: React.CSSProperties;
}) {
  const [showFormula, setShowFormula] = React.useState(false);
  const todayStats = useNotiContext((v) => v.state.todayStats);
  const { themeName, styleVars } = useSectionPanelVars();
  const streakMultiplier = getBoostStreakMultiplier(streak);
  const potentialMultiplier = streakMultiplier * streakMultiplier;
  const rows = buildRows({
    focus,
    wordle,
    grammarbles,
    aiStory,
    loadingStates
  });
  const dailyTaskStatus = todayStats?.dailyTaskStatus;
  const onApplyTodayStatsProgress = useNotiContext(
    (v) => v.actions.onApplyTodayStatsProgress
  );
  const setDailyTaskBoostStripCompact = useAppContext(
    (v) => v.requestHelpers.setDailyTaskBoostStripCompact
  );
  const [savingCompactPreference, setSavingCompactPreference] =
    React.useState(false);
  const streakDays = Math.max(0, Number(streak) || 0);
  const boostStripCompactSet =
    !!dailyTaskStatus?.preferences?.boostStripCompactSet;
  const boostStripCompact = allowCompactToggle
    ? boostStripCompactSet
      ? !!dailyTaskStatus?.preferences?.boostStripCompact
      : true
    : false;

  if (!rows.length) {
    return null;
  }

  const summaryLabel = 'Boost condition';
  const compactLabel =
    focus === 'all' ? 'Boost status' : `${rows[0].label} boost`;
  const streakColor = getStreakColor(streakDays);
  const showStreakBadge = streakDays > 0;
  const showSparkles = streakDays >= 10;
  const rewardTimeframe = todayStats?.dailyRewardResultViewed
    ? 'tomorrow'
    : 'today';
  const summaryBlurb = `You're currently on a ${streakDays}-day Daily Tasks streak. That gives you an x${formatMultiplier(
    streakMultiplier
  )} multiplier boost for both Basic and Excellence conditions, up to x${formatMultiplier(
    potentialMultiplier
  )} total reward ${rewardTimeframe}.`;
  const panelStyle = {
    ...styleVars,
    // Boost is a reward, so it wears the same warm gold star on every theme
    // with clean white badges, never a wash of the profile color (Mikey 12-08).
    ['--boost-strip-accent' as const]: '#d97706',
    ['--boost-strip-accent-soft' as const]: 'var(--tw-surface, #ffffff)',
    ['--boost-strip-accent-muted' as const]: 'var(--tw-karma-bg, #fffbeb)',
    ['--boost-strip-accent-strong' as const]: 'var(--tw-karma-border, #fde68a)',
    ['--boost-strip-heading-color' as const]: 'var(--tw-ink-2, #1e293b)',
    ['--boost-strip-heading-shadow' as const]: 'none',
    ...(style || {})
  } as React.CSSProperties;

  if (boostStripCompact) {
    return (
      <ScopedTheme
        theme={themeName}
        roles={['sectionPanel', 'sectionPanelText']}
      >
        <section
          style={panelStyle}
          className={css`
            position: relative;
            width: 100%;
            padding: 1rem 4.2rem 1rem 1.05rem;
            border-radius: 1.1rem;
            background: var(--section-panel-bg, #fff);
            border: 1px solid var(--section-panel-border-color);
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 1rem;

            @media ${stackedCompactBoostQuery} {
              padding: 1rem 3.8rem 1rem 1rem;
              flex-direction: column;
              text-align: center;
            }
          `}
        >
          <ViewModeButton
            disabled={savingCompactPreference}
            icon="plus"
            ariaLabel="Show full boost status"
            onClick={() => void handleSetBoostStripCompact(false)}
          />
          <div
            className={css`
              display: flex;
              align-items: center;
              gap: 0.85rem;
              min-width: 0;
              flex: 1;

              @media ${stackedCompactBoostQuery} {
                display: ${hideCompactSummaryOnMobile ? 'none' : 'flex'};
                width: 100%;
                justify-content: center;
                flex-wrap: wrap;
              }
            `}
          >
            <div
              className={css`
                width: 2.7rem;
                height: 2.7rem;
                border-radius: 0.9rem;
                background: var(--boost-strip-accent-muted);
                color: var(--boost-strip-accent);
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 1.35rem;
                box-shadow: inset 0 0 0 1px var(--boost-strip-accent-strong);
                flex-shrink: 0;
              `}
            >
              <Icon icon="sparkles" />
            </div>
            <div
              className={css`
                display: flex;
                flex-direction: column;
                gap: 0.15rem;
                min-width: 0;
              `}
            >
              <div
                className={css`
                  display: flex;
                  align-items: center;
                  gap: 0.55rem;
                  flex-wrap: wrap;

                  @media ${stackedCompactBoostQuery} {
                    justify-content: center;
                  }
                `}
              >
                <div
                  className={css`
                    padding: 0.28rem 0.8rem;
                    border-radius: 999px;
                    background: var(--boost-strip-accent-soft);
                    color: var(--boost-strip-heading-color);
                    text-shadow: var(--boost-strip-heading-shadow);
                    font-size: 1.1rem;
                    font-weight: 800;
                    letter-spacing: 0.02em;
                    border: 1px solid var(--boost-strip-accent-strong);
                  `}
                >
                  {compactLabel}
                </div>
                {showStreakBadge && (
                  <div
                    className={css`
                      display: inline-flex;
                      align-items: center;
                      gap: 0.4rem;
                      padding: 0.28rem 0.72rem;
                      border-radius: 999px;
                      background: ${withAlpha(streakColor, 0.1)};
                      border: 1px solid ${withAlpha(streakColor, 0.22)};
                      color: ${streakColor};
                      font-size: 1.1rem;
                      font-weight: 800;
                      white-space: nowrap;
                    `}
                  >
                    <span
                      className={css`
                        display: inline-flex;
                        align-items: center;
                        justify-content: center;
                        line-height: 1;
                        font-size: ${streakDays >= 10
                          ? '1.25rem'
                          : streakDays >= 5
                            ? '1.12rem'
                            : '1rem'};
                        animation: ${streakDays >= 5
                          ? `${compactFireAnimation} 0.6s ease-in-out infinite`
                          : 'none'};
                      `}
                    >
                      🔥
                    </span>
                    <span>{streakDays}-day streak</span>
                    {showSparkles && (
                      <Icon
                        icon="sparkles"
                        style={{ fontSize: '1.1rem', color: streakColor }}
                      />
                    )}
                  </div>
                )}
              </div>
              <div
                className={css`
                  font-size: 1.1rem;
                  font-weight: 700;
                  color: ${Color.darkerGray()};
                  line-height: 1.4;
                `}
              >
                {`Up to x${formatMultiplier(potentialMultiplier)} total reward ${rewardTimeframe}`}
              </div>
            </div>
          </div>
          <div
            className={css`
              display: grid;
              grid-template-columns: repeat(3, minmax(8.8rem, 1fr));
              gap: 0.55rem;
              width: min(31rem, 100%);
              min-width: 0;
              margin-left: auto;

              @media (max-width: 1100px) {
                grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
                width: min(100%, 29rem);
              }

              @media ${stackedCompactBoostQuery} {
                width: 100%;
                grid-template-columns: repeat(3, minmax(0, 1fr));
                margin-left: 0;
              }
            `}
          >
            {rows.map((row) => (
              <CompactStatusChip key={row.label} row={row} />
            ))}
          </div>
        </section>
      </ScopedTheme>
    );
  }

  return (
    <ScopedTheme theme={themeName} roles={['sectionPanel', 'sectionPanelText']}>
      <section
        style={panelStyle}
        className={css`
          position: relative;
          width: 100%;
          padding: 1.4rem 1.6rem;
          border-radius: 1.2rem;
          background: var(--section-panel-bg, #fff);
          border: 1px solid var(--section-panel-border-color);
          display: flex;
          flex-direction: column;
          gap: 1rem;

          @media (max-width: ${mobileMaxWidth}) {
            padding: 1.25rem 1.1rem;
          }
        `}
      >
        {allowCompactToggle && (
          <ViewModeButton
            disabled={savingCompactPreference}
            icon="minus"
            ariaLabel="Show smaller boost status"
            onClick={() => void handleSetBoostStripCompact(true)}
          />
        )}
        <div
          className={css`
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: flex-start;
            gap: 0.9rem;
            padding-right: ${allowCompactToggle ? '3.4rem' : '0'};

            @media (max-width: ${mobileMaxWidth}) {
              padding-right: ${allowCompactToggle ? '3.05rem' : '0'};
            }
          `}
        >
          <div
            className={css`
              width: 3.1rem;
              height: 3.1rem;
              border-radius: 1rem;
              background: var(--boost-strip-accent-muted);
              color: var(--boost-strip-accent);
              display: flex;
              align-items: center;
              justify-content: center;
              font-size: 1.6rem;
              box-shadow: inset 0 0 0 1px var(--boost-strip-accent-strong);
            `}
          >
            <Icon icon="sparkles" />
          </div>
          <div
            className={css`
              padding: 0.35rem 1rem;
              border-radius: 999px;
              background: var(--boost-strip-accent-soft);
              color: var(--boost-strip-heading-color);
              text-shadow: var(--boost-strip-heading-shadow);
              font-size: 1.2rem;
              font-weight: 800;
              letter-spacing: 0.02em;
              border: 1px solid var(--boost-strip-accent-strong);
            `}
          >
            {summaryLabel}
          </div>
          {showStreakBadge && (
            <div
              className={css`
                display: inline-flex;
                align-items: center;
                gap: 0.45rem;
                padding: 0.35rem 0.8rem;
                border-radius: 999px;
                background: ${withAlpha(streakColor, 0.1)};
                border: 1px solid ${withAlpha(streakColor, 0.22)};
                color: ${streakColor};
                font-size: 1.1rem;
                font-weight: 800;
                white-space: nowrap;
              `}
            >
              <span
                className={css`
                  display: inline-flex;
                  align-items: center;
                  justify-content: center;
                  line-height: 1;
                  font-size: ${streakDays >= 10
                    ? '1.45rem'
                    : streakDays >= 5
                      ? '1.28rem'
                      : '1.12rem'};
                  animation: ${streakDays >= 5
                    ? `${compactFireAnimation} 0.6s ease-in-out infinite`
                    : 'none'};
                `}
              >
                🔥
              </span>
              <span>{streakDays}-day streak</span>
              {showSparkles && (
                <Icon
                  icon="sparkles"
                  style={{ fontSize: '1.1rem', color: streakColor }}
                />
              )}
            </div>
          )}
        </div>
        <div
          className={css`
            padding: 0.95rem 1.05rem;
            border-radius: 1rem;
            border: 1px solid var(--boost-strip-accent-strong);
            background: var(--boost-strip-accent-soft);
            display: flex;
            flex-direction: column;
            gap: 0.85rem;
          `}
        >
          <div
            className={css`
              display: flex;
              align-items: flex-start;
              justify-content: space-between;
              gap: 1rem;
            `}
          >
            <div
              className={css`
                font-size: 1.15rem;
                color: ${Color.darkGray()};
                font-weight: 600;
                line-height: 1.5;
              `}
            >
              {summaryBlurb}
            </div>
            <div
              className={css`
                flex-shrink: 0;
                display: flex;
                align-items: center;
              `}
            >
              <button
                type="button"
                aria-label="Show boost formula"
                onClick={() => setShowFormula((prev) => !prev)}
                className={css`
                  flex-shrink: 0;
                  width: 2rem;
                  height: 2rem;
                  border-radius: 999px;
                  border: 1px solid var(--boost-strip-accent-strong);
                  background: rgba(255, 255, 255, 0.96);
                  color: var(--boost-strip-accent);
                  font-size: 1.1rem;
                  font-weight: 800;
                  cursor: pointer;
                  display: flex;
                  align-items: center;
                  justify-content: center;
                  transition:
                    transform 120ms ease,
                    border-color 120ms ease;

                  &:hover {
                    transform: translateY(-1px);
                    border-color: var(--boost-strip-accent);
                  }
                `}
              >
                !
              </button>
            </div>
          </div>
          {showFormula && (
            <div
              className={css`
                padding: 0.85rem 0.95rem;
                border-radius: 0.9rem;
                background: rgba(255, 255, 255, 0.96);
                border: 1px solid var(--section-panel-border-color);
                font-size: 1.1rem;
                line-height: 1.5;
                color: ${Color.darkGray()};
              `}
            >
              {`Streak days 0-10 use x2 for Basic and x2 for Excellence. Days 11-20 use x3 for both. Days 21-30 use x4 for both. Every extra 10 streak days adds +1 to both ladders, capped at x10 each. If you hit both conditions ${rewardTimeframe}, your current streak can take the reward as high as x${formatMultiplier(
                potentialMultiplier
              )} total.`}
            </div>
          )}
        </div>
        <div
          className={css`
            display: flex;
            flex-direction: column;
            gap: 0.85rem;
          `}
        >
          {rows.map((row) => (
            <BoostGuideRow key={row.label} focus={focus} row={row} />
          ))}
        </div>
      </section>
    </ScopedTheme>
  );

  async function handleSetBoostStripCompact(compact: boolean) {
    if (!allowCompactToggle || savingCompactPreference) return;

    const previousStatus = dailyTaskStatus;
    if (dailyTaskStatus) {
      const nextStatus = {
        ...dailyTaskStatus,
        preferences: {
          ...(dailyTaskStatus.preferences || {}),
          boostStripCompact: compact,
          boostStripCompactSet: true
        }
      };

      onApplyTodayStatsProgress({
        newStats: buildTodayStatsPatchFromDailyTaskStatus(nextStatus)
      });
    }

    try {
      setSavingCompactPreference(true);
      const result = await setDailyTaskBoostStripCompact(compact);
      if (result?.dailyTaskStatus) {
        onApplyTodayStatsProgress({
          newStats: buildTodayStatsPatchFromDailyTaskStatus(
            result.dailyTaskStatus
          )
        });
      }
    } catch (error) {
      console.error(error);
      if (previousStatus) {
        onApplyTodayStatsProgress({
          newStats: buildTodayStatsPatchFromDailyTaskStatus(previousStatus)
        });
      }
    } finally {
      setSavingCompactPreference(false);
    }
  }
}

function ViewModeButton({
  icon,
  ariaLabel,
  onClick,
  disabled = false
}: {
  icon: string;
  ariaLabel: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      className={css`
        position: absolute;
        top: 0.9rem;
        right: 0.95rem;
        flex-shrink: 0;
        width: 2.3rem;
        height: 2.3rem;
        border-radius: 0.8rem;
        border: 1px solid var(--boost-strip-accent-strong);
        background: rgba(255, 255, 255, 0.96);
        color: var(--boost-strip-accent);
        font-size: 1.1rem;
        font-weight: 800;
        cursor: ${disabled ? 'default' : 'pointer'};
        display: flex;
        align-items: center;
        justify-content: center;
        transition:
          transform 120ms ease,
          border-color 120ms ease,
          opacity 120ms ease,
          background 120ms ease;
        opacity: ${disabled ? 0.6 : 1};
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.05);

        &:hover {
          transform: ${disabled ? 'none' : 'translateY(-1px)'};
          border-color: ${disabled
            ? 'var(--boost-strip-accent-strong)'
            : 'var(--boost-strip-accent)'};
          background: ${disabled ? 'rgba(255, 255, 255, 0.96)' : 'white'};
        }

        @media ${stackedCompactBoostQuery} {
          top: 0.85rem;
          right: 0.85rem;
        }
      `}
    >
      <Icon icon={icon} />
    </button>
  );
}

function CompactStatusChip({ row }: { row: BoostRow }) {
  const toneColor = getToneColor(row.tone);

  return (
    <div
      aria-label={getCompactStatusAriaLabel(row)}
      className={css`
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.6rem;
        padding: 0.6rem 0.72rem 0.6rem 0.8rem;
        border-radius: 1rem;
        border: 1px solid ${withAlpha(toneColor, 0.2)};
        background: ${withAlpha(toneColor, 0.08)};
        min-height: 4.3rem;

        @media ${stackedCompactBoostQuery} {
          padding-left: 0.7rem;
          padding-right: 0.7rem;
        }
      `}
    >
      <div
        className={css`
          display: flex;
          flex: 1;
          min-width: 0;
        `}
      >
        <span
          className={css`
            color: ${toneColor};
            font-size: 1.1rem;
            font-weight: 800;
            line-height: 1.15;
            text-wrap: balance;
          `}
        >
          {row.label}
        </span>
      </div>
      <div
        className={css`
          display: inline-flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 0.35rem;
          flex-shrink: 0;
        `}
      >
        {row.isLoading ? (
          <span
            className={css`
              width: 1.45rem;
              height: 1.45rem;
              border-radius: 999px;
              border: 2px solid ${withAlpha(toneColor, 0.22)};
              border-top-color: ${toneColor};
              animation: ${spinnerAnimation} 0.8s linear infinite;
            `}
          />
        ) : (
          <>
            <CompactStatusDot
              icon="check"
              color={Color.green()}
              achieved={row.basicAchieved}
            />
            <CompactStatusDot
              icon="star"
              color={Color.gold()}
              achieved={row.excellenceAchieved}
            />
          </>
        )}
      </div>
    </div>
  );
}

function CompactStatusDot({
  icon,
  color,
  achieved
}: {
  icon: string;
  color: string;
  achieved: boolean;
}) {
  return (
    <span
      className={css`
        width: 1.35rem;
        height: 1.35rem;
        border-radius: 999px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border: 1px solid ${achieved ? color : withAlpha(color, 0.18)};
        background: ${achieved ? color : Color.white()};
        color: ${achieved ? Color.white() : withAlpha(color, 0.45)};
        box-shadow: inset 0 0 0 1px
          ${achieved ? 'transparent' : withAlpha(color, 0.04)};
        flex-shrink: 0;
      `}
    >
      <span
        className={css`
          width: 0.78rem;
          height: 0.78rem;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          line-height: 1;
          flex-shrink: 0;
        `}
      >
        <Icon
          icon={icon}
          style={{
            fontSize: '1.1rem',
            width: '0.72rem',
            height: '0.72rem',
            display: 'block',
            verticalAlign: '0'
          }}
        />
      </span>
    </span>
  );
}

function getCompactStatusAriaLabel(row: BoostRow) {
  if (row.isLoading) {
    return `${row.label} status is loading`;
  }
  if (row.basicAchieved && row.excellenceAchieved) {
    return `${row.label} basic and excellence completed`;
  }
  if (row.excellenceAchieved) {
    return `${row.label} excellence completed`;
  }
  if (row.basicAchieved) {
    return `${row.label} basic completed`;
  }
  return `${row.label} not completed yet`;
}

function BoostGuideRow({ row, focus }: { row: BoostRow; focus: Focus }) {
  const isFocused = focus !== 'all';
  const showCleared = row.basicAchieved && row.excellenceAchieved;
  const showPartial = row.basicAchieved && !row.excellenceAchieved;
  const frameColor = 'var(--boost-strip-accent-strong)';
  const borderColor =
    showCleared || showPartial || isFocused
      ? getToneColor(row.tone)
      : 'var(--boost-strip-accent)';

  return (
    <div
      className={css`
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        align-items: center;
        padding: 0.75rem 0.9rem;
        margin: -0.15rem -0.2rem;
        border-radius: 0.9rem;
        background: ${Color.white()};
        border: 1px solid ${borderColor || frameColor};

        @media (max-width: ${mobileMaxWidth}) {
          align-items: center;
        }
      `}
    >
      <div
        className={css`
          display: flex;
          gap: 0.9rem;
          align-items: center;
          flex: 1;
          min-width: 0;
        `}
      >
        <div
          className={css`
            padding: 0.35rem 0.9rem;
            border-radius: 999px;
            background: ${getToneColor(row.tone, 0.12)};
            color: ${getToneColor(row.tone)};
            font-size: 1.1rem;
            font-weight: 800;
            white-space: nowrap;
          `}
        >
          {row.label}
        </div>
        <div
          className={css`
            display: flex;
            flex-direction: column;
            gap: 0.25rem;
          `}
        >
          <div
            className={css`
              font-size: 1.3rem;
              font-weight: 700;
              color: ${Color.darkerGray()};
            `}
          >
            {row.title}
          </div>
          <div
            className={css`
              font-size: 1.18rem;
              color: ${Color.gray()};
              line-height: 1.45;
            `}
          >
            {row.isLoading ? (
              <span
                className={css`
                  display: inline-flex;
                  align-items: center;
                  gap: 0.6rem;
                `}
              >
                <span
                  className={css`
                    width: 0.95rem;
                    height: 0.95rem;
                    border-radius: 999px;
                    border: 2px solid ${Color.borderGray()};
                    border-top-color: ${getToneColor(row.tone)};
                    animation: ${spinnerAnimation} 0.8s linear infinite;
                    flex-shrink: 0;
                  `}
                />
                <span>{row.description}</span>
              </span>
            ) : (
              row.description
            )}
          </div>
        </div>
      </div>
      <div
        className={css`
          display: flex;
          flex-wrap: wrap;
          justify-content: flex-end;
          gap: 0.55rem;
          flex-shrink: 0;

          @media (max-width: ${mobileMaxWidth}) {
            flex-direction: column;
            align-items: flex-end;
            justify-content: flex-start;
          }
        `}
      >
        <ProgressPill achieved={row.basicAchieved} variant="basic" />
        <ProgressPill achieved={row.excellenceAchieved} variant="excellence" />
      </div>
    </div>
  );
}

function ProgressPill({
  achieved,
  variant
}: {
  achieved: boolean;
  variant: 'basic' | 'excellence';
}) {
  const isExcellence = variant === 'excellence';
  const label = isExcellence ? 'Excellence' : 'Basic';
  const color = isExcellence ? Color.gold() : Color.green();
  const icon = isExcellence ? 'star' : 'check';

  return (
    <div
      className={css`
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        padding: 0.38rem 0.72rem;
        border-radius: 999px;
        border: 1px solid
          ${achieved ? withAlpha(color, 0.48) : withAlpha(color, 0.32)};
        background: ${achieved ? withAlpha(color, 0.1) : Color.white()};
        color: ${achieved ? color : Color.darkGray()};
        font-size: 1.1rem;
        font-weight: 700;
        white-space: nowrap;
        box-shadow: inset 0 0 0 1px
          ${achieved ? withAlpha(color, 0.08) : withAlpha(color, 0.04)};
      `}
    >
      <Icon
        icon={icon}
        style={{ color: achieved ? color : withAlpha(color, 0.45) }}
      />
      <span>{label}</span>
    </div>
  );
}

function buildRows({
  focus,
  wordle,
  grammarbles,
  aiStory,
  loadingStates
}: {
  focus: Focus;
  wordle?: any;
  grammarbles?: any;
  aiStory?: any;
  loadingStates?: Partial<Record<TaskKey, boolean>>;
}) {
  const rows: BoostRow[] = [];

  if (focus === 'all' || focus === 'wordle') {
    rows.push(buildWordleRow(wordle, !!loadingStates?.wordle));
  }
  if (focus === 'all' || focus === 'grammarbles') {
    rows.push(buildGrammarblesRow(grammarbles, !!loadingStates?.grammarbles));
  }
  if (focus === 'all' || focus === 'aiStory') {
    rows.push(buildAIStoryRow(aiStory, !!loadingStates?.aiStory));
  }

  return rows;
}

function buildWordleRow(wordle: any, isLoading = false): BoostRow {
  if (isLoading) {
    return buildLoadingRow({
      label: 'Wordle',
      tone: 'orange'
    });
  }
  if (!wordle) {
    return buildUnavailableRow({
      label: 'Wordle',
      tone: 'orange'
    });
  }

  const solved = !!wordle?.isSolved;
  const failed = !!wordle?.failed;
  const numGuesses = Number(wordle?.numGuesses) || 0;
  const excellenceAchieved = !!wordle?.excellenceQualified;
  const maxGuesses =
    Number(wordle?.excellenceMaxGuesses) ||
    FALLBACK_WORDLE_EXCELLENCE_MAX_GUESSES;

  let title = `Solve today's Wordle`;
  if (solved) {
    title = numGuesses > 0 ? `Solved in ${numGuesses} guesses` : 'Solved today';
  } else if (failed) {
    title = 'Wordle ended without a solve';
  }

  let description = `Excellence target: solve in ${maxGuesses} guesses.`;
  if (excellenceAchieved) {
    description = `${maxGuesses}-guess excellence secured.`;
  } else if (solved) {
    description = `${maxGuesses}-guess excellence missed for today.`;
  } else if (failed) {
    description = `${maxGuesses}-guess excellence is closed for today.`;
  }

  return {
    label: 'Wordle',
    title,
    description,
    tone: 'orange',
    basicAchieved: !!wordle?.basicQualified,
    excellenceAchieved
  };
}

export function buildGrammarblesRow(grammarbles: any, isLoading = false): BoostRow {
  if (isLoading) {
    return buildLoadingRow({
      label: 'Grammarbles',
      tone: 'magenta'
    });
  }
  if (!grammarbles) {
    return buildUnavailableRow({
      label: 'Grammarbles',
      tone: 'magenta'
    });
  }

  const currentLevel = Math.max(1, Number(grammarbles?.currentLevel) || 1);
  const levelCap =
    Number(grammarbles?.levelCap) || FALLBACK_DAILY_TASK_LEVEL_CAP;
  const basicAchieved = !!grammarbles?.basicQualified;
  const excellenceAchieved = !!grammarbles?.excellenceQualified;
  const basicVia = String(grammarbles?.basicVia || '');
  const excellenceVia = String(grammarbles?.excellenceVia || '');
  const comparisonScore =
    Number.isFinite(Number(grammarbles?.comparisonScore)) &&
    Number(grammarbles?.comparisonScore) > 0
      ? Number(grammarbles.comparisonScore)
      : null;
  const comparisonScoreLabel =
    comparisonScore !== null ? addCommasToNumber(comparisonScore) : null;
  const questExcellenceClause =
    'or clear a current Quest stop with 100% or a boss with A+';

  let title = basicAchieved
    ? basicVia === 'quest'
      ? 'Cleared via Grammar Quest'
      : `Classic Lv${currentLevel} cleared`
    : `Clear Classic Lv${currentLevel}, or a current Quest stop (70%+) or boss (B+)`;
  let description = 'Excellence target unavailable right now.';
  if (excellenceAchieved && excellenceVia === 'quest') {
    description = 'Grammar Quest — Excellence!';
  } else {
    switch (grammarbles?.excellenceMode) {
      case 'baseline':
        description =
          currentLevel >= levelCap
            ? excellenceAchieved
              ? `Classic Lv${levelCap} cleared — Excellence!`
              : `Excellence: clear all ${levelCap} Classic levels, ${questExcellenceClause}.`
            : `Excellence: clear Classic Lv${currentLevel + 1}, ${questExcellenceClause}.`;
        break;
      case 'score-or-next-level':
        description = comparisonScoreLabel
          ? `Excellence: beat ${comparisonScoreLabel} on Classic Lv${currentLevel}, clear Classic Lv${currentLevel + 1}, ${questExcellenceClause}.`
          : `Excellence: beat your usual Classic Lv${currentLevel} score, clear Classic Lv${currentLevel + 1}, ${questExcellenceClause}.`;
        break;
      case 'total-score':
        description = comparisonScoreLabel
          ? `Excellence: beat ${comparisonScoreLabel} across all ${levelCap} Classic levels, ${questExcellenceClause}.`
          : `Excellence: beat your usual Classic Lv${levelCap}-clear total, ${questExcellenceClause}.`;
        break;
      case 'score':
        description = comparisonScoreLabel
          ? `Excellence: beat ${comparisonScoreLabel} in Classic, ${questExcellenceClause}.`
          : `Excellence: beat yesterday's Classic score, ${questExcellenceClause}.`;
        break;
      case 'next-level':
        description = `Excellence: clear Classic Lv${Math.min(currentLevel + 1, levelCap)}, ${questExcellenceClause}.`;
        break;
      case 'all-perfect':
        description = excellenceAchieved
          ? `All ${levelCap} Classic levels perfect!`
          : `Excellence: get a perfect score on all ${levelCap} Classic levels, ${questExcellenceClause}.`;
        break;
      case 'none':
        title = 'Status unavailable';
        break;
      default:
        title = 'Status unavailable';
    }
  }

  return {
    label: 'Grammarbles',
    title,
    description,
    tone: 'magenta',
    basicAchieved,
    excellenceAchieved
  };
}

// The A goal is Arena (Mikey 10-24): AI Story, a battle or Train meets it,
// under the Arena label.
export function buildAIStoryRow(aiStory: any, isLoading = false): BoostRow {
  if (isLoading) {
    return buildLoadingRow({
      label: 'Arena',
      tone: 'logoBlue'
    });
  }
  if (!aiStory) {
    return buildUnavailableRow({
      label: 'Arena',
      tone: 'logoBlue'
    });
  }

  const currentLevel = Math.max(1, Number(aiStory?.currentLevel) || 1);
  const highestPassedLevel = Math.max(
    0,
    Number(aiStory?.highestPassedLevel) || 0
  );
  const basicAchieved = !!aiStory?.basicQualified;
  const hasReading = !!aiStory?.hasReadingClearAtCurrentLevel;
  const hasListening = !!aiStory?.hasListeningClearAtCurrentLevel;
  const excellenceAchieved = !!aiStory?.excellenceQualified;
  const levelCap = Number(aiStory?.levelCap) || FALLBACK_DAILY_TASK_LEVEL_CAP;
  const basicRequirementLevel =
    Number(aiStory?.basicRequirementLevel) ||
    (currentLevel >= 4 ? currentLevel - 1 : currentLevel);
  const basicTargetPhrase =
    basicRequirementLevel >= levelCap
      ? `Lv${basicRequirementLevel}`
      : `Lv${basicRequirementLevel} or higher`;
  const excellenceTargetPhrase =
    currentLevel >= levelCap
      ? `Lv${currentLevel}`
      : `Lv${currentLevel} or higher`;

  // Exams use Full clears and age level. AI Story and Train retain their
  // existing requirements; the server owns every qualification flag.
  const arena = aiStory?.arena;
  const arenaAge = arena?.excellenceAgeLevel;
  // A Full exam counts only when WON: its Win score (shown on each boss
  // card and result), a separate line from the reward target (Mikey 11-08:
  // a member paid at 56/60 on TOSEL Basic expected the goal; a win is 57+).
  const arenaGoal = arenaAge == null
    ? 'win a Full exam at your age level or higher (birthday approval needed), or complete solo mastery'
    : `win a Full exam at age level ${arenaAge >= 19 ? 'Adult' : arenaAge} or higher (any difficulty), or complete solo mastery`;
  const fullAttempts: {
    examName: string;
    points: number;
    max: number;
    winAt: number;
    won: boolean;
    pending?: boolean;
    ageLevel: number;
  }[] = Array.isArray(arena?.fullAttempts) ? arena.fullAttempts : [];
  const ageText = (level: number) => (level >= 19 ? 'Adult' : String(level));
  const fullWins = fullAttempts.filter((attempt) => attempt.won && !attempt.pending);
  const pendingAttempt = fullAttempts.find((attempt) => attempt.pending);
  // today's closest finished Full exam that wasn't a win
  const closestMiss = fullAttempts
    .filter((attempt) => !attempt.won && !attempt.pending && attempt.winAt > 0)
    .sort((a, b) => b.points / b.winAt - a.points / a.winAt)[0];
  const winBelowAge =
    arenaAge != null &&
    fullWins.length > 0 &&
    !fullWins.some((attempt) => attempt.ageLevel >= arenaAge)
      ? fullWins[fullWins.length - 1]
      : null;
  const examProgress = winBelowAge
    ? ` Today's ${winBelowAge.examName} win counts for Basic; Excellence needs an exam at age level ${ageText(arenaAge)} or higher.`
    : !fullWins.length && pendingAttempt
      ? ` Today's ${pendingAttempt.examName} is still being marked; the win is decided after marking.`
      : !fullWins.length && closestMiss
        ? ` Today: ${closestMiss.examName} ${closestMiss.points}/${closestMiss.max}; a win needs ${closestMiss.winAt}+${
            arenaAge != null && closestMiss.ageLevel < arenaAge ? ' (that exam counts for Basic only)' : ''
          }.`
        : ' A win is the Win score on each boss card.';
  const train = arena?.train;
  const trainBasic = train?.targets?.basic || { answers: 10, share: 0.8 };
  const trainExcellence = train?.targets?.excellence || {
    answers: 20,
    share: 0.9,
    weak: 10
  };
  const percent = (share: number) => `${Math.round(share * 100)}%`;
  const trainExcellencePhrase = `get ${percent(trainExcellence.share)} of ${trainExcellence.answers}+ Train questions right (${trainExcellence.weak} on your weak spots)`;
  // today's Train count, once there is one
  const trainProgress =
    train?.answered > 0
      ? ` Train today: ${train.right} of ${train.answered} right, ${train.weak} on weak spots.`
      : '';
  let description = `Excellence: clear Read and Listen at ${excellenceTargetPhrase}, ${arenaGoal}, or ${trainExcellencePhrase}.${examProgress}${trainProgress}`;
  if (excellenceAchieved) {
    description =
      aiStory?.excellenceVia === 'arena'
        ? arena?.excellenceVia === 'train'
          ? 'Train Excellence reached.'
          : arena?.masteryCleared ? 'Solo mastery cleared.' : 'Full exam won at your age level or higher.'
        : 'Read and Listen both cleared.';
  } else if (hasReading && !hasListening) {
    description = `Read is done. Finish Listen at ${excellenceTargetPhrase}, ${arenaGoal}, or ${trainExcellencePhrase}.${examProgress}${trainProgress}`;
  } else if (!hasReading && hasListening) {
    description = `Listen is done. Finish Read at ${excellenceTargetPhrase}, ${arenaGoal}, or ${trainExcellencePhrase}.${examProgress}${trainProgress}`;
  }

  return {
    label: 'Arena',
    title: basicAchieved
      ? aiStory?.basicVia === 'arena'
        ? arena?.basicVia === 'train'
          ? 'Train goal cleared'
          : 'Full Arena exam won'
        : `AI Story Lv${highestPassedLevel} cleared`
      : `Clear AI Story ${basicTargetPhrase}, win any Full exam (any difficulty), or get ${percent(trainBasic.share)} of ${trainBasic.answers}+ Train questions right`,
    description,
    tone: 'logoBlue',
    basicAchieved,
    excellenceAchieved
  };
}

function buildLoadingRow({
  label,
  tone
}: {
  label: string;
  tone: Tone;
}): BoostRow {
  return {
    label,
    title: 'Loading target',
    description: 'Loading Excellence target...',
    tone,
    basicAchieved: false,
    excellenceAchieved: false,
    isLoading: true
  };
}

function buildUnavailableRow({
  label,
  tone
}: {
  label: string;
  tone: Tone;
}): BoostRow {
  return {
    label,
    title: 'Status unavailable',
    description: 'Excellence target unavailable right now.',
    tone,
    basicAchieved: false,
    excellenceAchieved: false
  };
}

function getToneColor(tone?: Tone, opacity = 1) {
  switch (tone) {
    case 'green':
      return Color.green(opacity);
    case 'gray':
      return Color.gray(opacity);
    case 'gold':
      return Color.gold(opacity);
    case 'magenta':
      return Color.magenta(opacity);
    case 'orange':
      return Color.orange(opacity);
    case 'logoBlue':
    default:
      return Color.logoBlue(opacity);
  }
}

export function withAlpha(color: string, alpha: number) {
  const clampedAlpha = Math.max(0, Math.min(1, alpha));
  const rgbaMatch = color.match(
    /rgba?\(([-\d.]+),\s*([-\d.]+),\s*([-\d.]+)(?:,\s*([-\d.]+))?\)/i
  );

  if (rgbaMatch) {
    const [, r, g, b] = rgbaMatch;
    return `rgba(${r}, ${g}, ${b}, ${clampedAlpha})`;
  }

  const hexMatch = color.trim().match(/^#?([0-9a-f]{6})$/i);
  if (hexMatch) {
    const hex = hexMatch[1];
    return `rgba(${parseInt(hex.slice(0, 2), 16)}, ${parseInt(
      hex.slice(2, 4),
      16
    )}, ${parseInt(hex.slice(4, 6), 16)}, ${clampedAlpha})`;
  }

  return color;
}

export function getBoostStreakMultiplier(streak: any) {
  const appliedStreak = Math.max(0, Math.floor(Number(streak) || 0));
  return Math.min(Math.floor(Math.max(appliedStreak - 1, 0) / 10) + 2, 10);
}

export function formatMultiplier(value: number) {
  return `${Number(value.toFixed(2))}`;
}
