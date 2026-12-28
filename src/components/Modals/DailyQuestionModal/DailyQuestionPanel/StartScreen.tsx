import React from 'react';
import LumineRescueEntry from '~/components/LumineRescueEntry';
import ErrorBoundary from '~/components/ErrorBoundary';
import Icon from '~/components/Icon';
import { css, cx } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import {
  INACTIVITY_LIMIT,
  MAX_RESPONSE_LENGTH,
  MIN_RESPONSE_LENGTH,
  STREAK_REPAIR_COST
} from './constants';
import { buttonContainerCls, containerCls, questionTextCls } from './styles';
import {
  PAPER,
  paperPrimaryButtonCls,
  paperSecondaryButtonCls,
  paperTextButtonCls
} from '../paperTheme';

// Daily Reflection's start screen in the page's paper-and-ink style (Mikey
// 2026-10-12: no traces of the old modal look). Same behaviour as before.
export default function StartScreen({
  blockedUntilTomorrow = false,
  currentStreak,
  dayAdvicePrompt,
  dayKeyword,
  hasEnoughCoins,
  isAdviceDay,
  isFreePage = false,
  isKeywordDay,
  isPictureDay,
  isSimplified,
  isSimplifying,
  purchasingRepair,
  question,
  recoveryNotice,
  simplifyFailed = false,
  streakCountedToday = false,
  streakAtRisk,
  streakBroken,
  streakRepairAvailable,
  todayCurrentFocusLabel,
  todayVibeLabel,
  trainingLabel,
  twinkleCoins,
  onChangeKind,
  onClose,
  onPurchaseRepair,
  onRescueRepaired,
  onShowOriginal,
  onSimplify,
  onStart
}: {
  // flagged earlier today: said before anything is written, not after
  blockedUntilTomorrow?: boolean;
  currentStreak: number;
  // Advice Day's line, tailored to the member like Word Day's word
  dayAdvicePrompt?: string;
  dayKeyword?: string;
  hasEnoughCoins: boolean;
  // Advice Day keeps Word Day's start with an advice prompt instead of a word
  isAdviceDay?: boolean;
  // Free Page: the special days' starts, picked by the member
  isFreePage?: boolean;
  isKeywordDay?: boolean;
  // Picture Day keeps Word Day's start (streak, repair) with its own lead
  isPictureDay?: boolean;
  isSimplified: boolean;
  isSimplifying: boolean;
  profileTheme?: string | null;
  purchasingRepair: boolean;
  question: string;
  recoveryNotice: string | null;
  simplifyFailed?: boolean;
  // another page already counted today, so this one adds no XP step
  streakCountedToday?: boolean;
  streakAtRisk: boolean;
  streakBroken: boolean;
  streakRepairAvailable: boolean;
  todayCurrentFocusLabel: string;
  todayVibeLabel: string;
  // Training mode: the stat today's question trains
  trainingLabel?: string | null;
  twinkleCoins?: number;
  onChangeKind?: () => void;
  onClose: () => void;
  onPurchaseRepair: () => void;
  onRescueRepaired?: (result: any) => void;
  onShowOriginal: () => void;
  onSimplify: () => void;
  onStart: () => void;
}) {
  const showStreak = currentStreak > 0 && !streakBroken && !streakAtRisk;
  const isCompactDay = Boolean(isKeywordDay || isPictureDay);

  return (
    <ErrorBoundary componentPath="DailyQuestionPanel/Start">
      <div
        className={cx(
          containerCls,
          isCompactDay ? compactStartContainerCls : standardStartContainerCls
        )}
      >
        {recoveryNotice && (
          <div className={noticeCls(PAPER.accent, PAPER.accentSoft)}>
            <p>{recoveryNotice}</p>
          </div>
        )}

        {blockedUntilTomorrow && (
          <div className={noticeCls(PAPER.warn, PAPER.warnSoft)}>
            <strong>This page opens again tomorrow</strong>
            <p>
              Something looked unusual in an answer earlier today, so graded
              pages are closed until then. Your Free Page is still open.
            </p>
          </div>
        )}

        <div className={metaRowCls}>
          {trainingLabel && (
            <span className={metaChipCls}>
              <span className={metaLabelCls}>Training</span>
              {trainingLabel}
            </span>
          )}
          {!trainingLabel && !isCompactDay && (
            <>
              <span className={metaChipCls}>
                <span className={metaLabelCls}>Vibe</span>
                {todayVibeLabel}
              </span>
              <span className={metaChipCls}>
                <span className={metaLabelCls}>Focus</span>
                {todayCurrentFocusLabel}
              </span>
            </>
          )}
          {showStreak && (
            <span className={metaChipCls}>
              <span className={streakLeadCls}>
                <Icon icon="fire" style={{ color: PAPER.accent }} />
                {currentStreak}-day streak
              </span>{' '}
              {!blockedUntilTomorrow && (
                <span className={streakSubCls}>
                  {isCompactDay
                    ? 'write anything to keep it'
                    : `x${Math.min(currentStreak + (streakCountedToday ? 0 : 1), 10)} XP today`}
                </span>
              )}
            </span>
          )}
        </div>

        {(streakAtRisk || streakBroken) &&
          currentStreak > 0 &&
          !streakRepairAvailable && (
            <LumineRescueEntry
              eventType="dailyReflection"
              active
              onRedeemed={(result) => onRescueRepaired?.(result)}
              style={{
                maxWidth: 'calc(620 * var(--px))',
                marginBottom: '1rem',
                textAlign: 'left'
              }}
            />
          )}

        {streakAtRisk && currentStreak > 0 && (
          <div className={noticeCls(PAPER.warn, PAPER.warnSoft)}>
            <strong>You missed yesterday</strong>
            <p>
              Your {currentStreak}-day streak is broken. Use a repair today to
              restore it and continue to {currentStreak + 1} days when you
              answer.
            </p>
            {streakRepairAvailable ? (
              <p className={noticeGoodCls}>
                Repair ready: answer today to restore your {currentStreak}-day
                streak and continue to {currentStreak + 1} days.
              </p>
            ) : (
              <button
                aria-busy={purchasingRepair}
                type="button"
                className={paperSecondaryButtonCls}
                onClick={onPurchaseRepair}
                disabled={purchasingRepair || !hasEnoughCoins}
              >
                <Icon icon="wrench" />
                {purchasingRepair
                  ? 'Restoring...'
                  : hasEnoughCoins
                    ? `Restore streak (${STREAK_REPAIR_COST.toLocaleString()} coins)`
                    : `Need ${STREAK_REPAIR_COST.toLocaleString()} coins (you have ${(
                        twinkleCoins || 0
                      ).toLocaleString()})`}
                {(purchasingRepair) && (
                  <Icon icon="spinner" pulse style={{ marginLeft: '0.7rem' }} />
                )}
              </button>
            )}
          </div>
        )}

        {streakBroken && (
          <div className={noticeCls(PAPER.inkFaint, PAPER.paperDeep)}>
            <strong>Your streak was broken</strong>
            <p>Start a new streak by answering today.</p>
          </div>
        )}

        {streakRepairAvailable &&
          !streakAtRisk &&
          !streakBroken &&
          currentStreak > 0 && (
            <div className={noticeCls(PAPER.done, PAPER.doneSoft)}>
              <p className={noticeGoodCls}>
                Streak repair ready: your streak is protected.
              </p>
            </div>
          )}

        {isPictureDay ? (
          <div className={keywordCls}>
            <span className={metaLabelCls}>
              {isFreePage ? 'Picture' : 'Picture Day'}
            </span>
            <h1 className={adviceLineCls}>Paint a picture with words</h1>
            <p className={keywordHintCls}>
              Describe what you see in your mind and Twinkle paints it — or
              write about anything at all
            </p>
          </div>
        ) : isCompactDay && isAdviceDay ? (
          <div className={keywordCls}>
            <span className={metaLabelCls}>
              {isFreePage ? 'Advice' : 'Advice Day'}
            </span>
            <h1 className={adviceLineCls}>
              {dayAdvicePrompt || 'Give someone a piece of advice'}
            </h1>
            <p className={keywordHintCls}>or write about anything else</p>
          </div>
        ) : isCompactDay && dayKeyword ? (
          <div className={keywordCls}>
            <span className={metaLabelCls}>Today’s word</span>
            <h1 className={keywordWordCls}>{dayKeyword}</h1>
            <p className={keywordHintCls}>or write about anything else</p>
          </div>
        ) : isFreePage ? (
          <div className={keywordCls}>
            <span className={metaLabelCls}>Blank page</span>
            <h1 className={adviceLineCls}>Write anything at all</h1>
            <p className={keywordHintCls}>
              a little or a lot, with no prompt and no timer
            </p>
          </div>
        ) : (
          <h1 className={questionTextCls}>{question}</h1>
        )}

        {!isCompactDay && !blockedUntilTomorrow && (
          <button
            aria-busy={isSimplifying}
            type="button"
            className={paperTextButtonCls}
            onClick={isSimplified ? onShowOriginal : onSimplify}
            disabled={isSimplifying}
            style={{ marginBottom: '1.6rem' }}
          >
            <Icon
              icon={isSimplified ? 'undo' : 'child'}
              style={{ marginRight: '0.5rem' }}
            />
            {isSimplified
              ? 'Show the original question'
              : isSimplifying
                ? 'Making it easier...'
                : simplifyFailed
                  ? 'That didn’t work. Try again'
                  : 'Make it easier to understand'}
            {(isSimplifying) && (
              <Icon icon="spinner" pulse style={{ marginLeft: '0.7rem' }} />
            )}
          </button>
        )}

        {!isCompactDay && !blockedUntilTomorrow && (
          <div className={rulesCls}>
            <div className={rulesTitleCls}>How it works</div>
            <ul>
              <li>
                <Icon icon="clock" />
                <span>
                  <b>Keep typing.</b> Stop for more than{' '}
                  <em>{INACTIVITY_LIMIT} seconds</em> and your answer is sent.
                </span>
              </li>
              <li>
                <Icon icon="pencil-alt" />
                <span>
                  <b>At least {MIN_RESPONSE_LENGTH} characters</b> (up to{' '}
                  {MAX_RESPONSE_LENGTH.toLocaleString()}).
                </span>
              </li>
              <li>
                <Icon icon="arrow-right" />
                <span>
                  <b>No going back.</b> <em>Backspace and delete are off</em>,
                  so keep moving forward.
                </span>
              </li>
              <li>
                <Icon icon="sign-out-alt" />
                <span>
                  <b>Leaving this page cancels.</b> Your answer{' '}
                  <em>won’t be saved</em>.
                </span>
              </li>
            </ul>
          </div>
        )}

        <div className={buttonContainerCls}>
          <button
            type="button"
            className={paperTextButtonCls}
            onClick={onChangeKind || onClose}
          >
            {onChangeKind
              ? 'Pick another page'
              : blockedUntilTomorrow
                ? 'Back'
                : 'Not now'}
          </button>
          {!blockedUntilTomorrow && (
            <button
              type="button"
              className={paperPrimaryButtonCls}
              onClick={onStart}
            >
              {isPictureDay ? 'Describe my picture' : 'Start writing'}
              <Icon icon="arrow-right" />
            </button>
          )}
        </div>
      </div>
    </ErrorBoundary>
  );
}

function noticeCls(edge: string, background: string) {
  return css`
    width: 100%;
    max-width: calc(620 * var(--px));
    margin-bottom: 1.4rem;
    padding: 1rem 1.3rem;
    border-radius: 12px;
    border-left: 4px solid ${edge};
    background: ${background};
    color: ${PAPER.ink};
    font-size: 1.3rem;
    line-height: 1.5;
    strong {
      display: block;
      font-size: 1.4rem;
      margin-bottom: 0.3rem;
    }
    p {
      margin: 0 0 0.6rem;
    }
    p:last-child {
      margin-bottom: 0;
    }
  `;
}

const noticeGoodCls = css`
  color: ${PAPER.done};
  font-weight: 700;
`;

const compactStartContainerCls = css`
  padding: 3.6rem 2.8rem;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 2.4rem 1.4rem;
  }
`;

const standardStartContainerCls = css`
  padding: 2.8rem 2.4rem;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 2rem 1.2rem;
  }
`;

const metaRowCls = css`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.6rem;
  margin-bottom: 2rem;
  &:empty {
    display: none;
  }
  @media (max-width: ${mobileMaxWidth}) {
    margin-bottom: 1.6rem;
  }
`;

const metaChipCls = css`
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 0.5rem;
  padding: 0.45rem 1rem;
  border-radius: 1.6rem;
  border: 1px solid ${PAPER.line};
  background: ${PAPER.paper};
  color: ${PAPER.ink};
  font-size: 1.25rem;
  font-weight: 600;
`;

const metaLabelCls = css`
  font-size: 1.05rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: ${PAPER.accent};
`;

const streakLeadCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  white-space: nowrap;
`;

const streakSubCls = css`
  color: ${PAPER.inkFaint};
  font-weight: 500;
  &::before {
    content: '·';
    margin-right: 0.5rem;
  }
  @media (max-width: 360px) {
    &::before {
      display: none;
    }
  }
`;

const keywordCls = css`
  width: 100%;
  text-align: center;
  margin-bottom: 1.2rem;
`;

const keywordWordCls = css`
  margin: 0.5rem 0 0.7rem;
  font-family: ${PAPER.serif};
  font-size: 4rem;
  font-weight: 600;
  line-height: 1.15;
  color: ${PAPER.ink};
`;

// Advice Day & Picture Day editorial serif display headline
const adviceLineCls = css`
  margin: 0.65rem 0 0.85rem;
  font-family: ${PAPER.serif};
  font-size: 2.8rem;
  font-weight: 600;
  line-height: 1.2;
  color: ${PAPER.ink};
  text-wrap: balance;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 2.2rem;
  }
`;

const keywordHintCls = css`
  margin: 0 auto;
  max-width: 44ch;
  font-size: 1.4rem;
  line-height: 1.55;
  font-style: italic;
  color: ${PAPER.inkSoft};
  text-wrap: balance;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.35rem;
  }
`;

const rulesCls = css`
  width: 100%;
  max-width: calc(620 * var(--px));
  margin-bottom: 1.6rem;
  padding: 1.2rem 1.5rem;
  border-radius: 14px;
  background: ${PAPER.paperDeep};
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.75rem;
  }
  li {
    display: grid;
    grid-template-columns: 1.8rem 1fr;
    gap: 0.6rem;
    align-items: baseline;
    font-size: 1.35rem;
    line-height: 1.5;
    color: ${PAPER.inkSoft};
    svg {
      color: ${PAPER.accent};
    }
  }
  b {
    color: ${PAPER.ink};
  }
  em {
    font-style: normal;
    font-weight: 700;
    color: ${PAPER.warn};
  }
  @media (max-width: ${mobileMaxWidth}) {
    padding: 1rem 1.1rem;
    li {
      font-size: 1.25rem;
    }
  }
`;

const rulesTitleCls = css`
  margin-bottom: 0.8rem;
  font-size: 1.1rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: ${PAPER.inkFaint};
`;
