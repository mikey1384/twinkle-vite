import React, { useEffect, useMemo, useRef, useState } from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import { useAppContext, useViewContext } from '~/contexts';
import { css, cx } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import NeonButton from '../ClassicArcade/NeonButton';
import { NEON, PIXEL_FONT, READ_FONT, rgba } from '../ClassicArcade/theme';
import LetterGrade from '../Marble/LetterGrade';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import ChallengeModal from './ChallengeModal';
import useChallengeReviews from './useChallengeReviews';
import {
  challengeReviewLabel,
  getSavedChallengeReview,
  type SavedChallengeReview
} from './challengeReviews';
import RuleCard, { type ReviewRuleCard } from './RuleCard';
import {
  initialKoreanShown,
  saveKoreanShown
} from '~/helpers/grammarblesRuleCard';
import Loading from '~/components/Loading';
import QuestMisses from './QuestMisses';
import { useAgentScreenState } from '~/helpers/websiteAgentScreenState';

interface ReviewItem {
  id: number;
  questionId: number;
  level: number;
  grade?: string;
  selectedChoiceIndex?: number | null;
  answerIndex: number;
  timeStamp: number;
  question: string;
  choices: string[];
  questionRating?: number;
  isChecked?: boolean;
  explanation?: string | null;
  challengeReview?: SavedChallengeReview | null;
  ruleCard?: ReviewRuleCard | null;
}

export default function Review() {
  const AI_FEATURES_DISABLED = useViewContext(
    (v) => v.state.aiFeaturesDisabled
  );
  const loadGrammarReview = useAppContext(
    (v) => v.requestHelpers.loadGrammarReview
  );
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const initialized = useRef(false);
  const [challengeQ, setChallengeQ] = useState<ReviewItem | null>(null);
  const { reviews } = useChallengeReviews();
  const challengedQIds = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(reviews)
          .filter(([, review]) => review.status === 'complete')
          .map(([id]) => [id, true])
      ),
    [reviews]
  );
  const [koreanShown, setKoreanShown] = useState(initialKoreanShown);
  // Classic's answered questions, or every Grammar Quest miss
  const [tab, setTab] = useState<'classic' | 'quest'>('classic');
  const [questOpened, setQuestOpened] = useState(false);

  useEffect(() => {
    setItems((prev) => {
      if (
        !prev.some((item) => {
          const review = reviews[item.questionId];
          return (
            review?.status === 'complete' &&
            (!item.isChecked || item.explanation !== review.result.explanation)
          );
        })
      )
        return prev;
      return prev.map((item) => {
        const review = reviews[item.questionId];
        return review?.status === 'complete'
          ? { ...item, isChecked: true, explanation: review.result.explanation }
          : item;
      });
    });
  }, [reviews, items.length]);

  useEffect(() => {
    if (!initialized.current) {
      init();
    }
    async function init() {
      initialized.current = true;
      setLoading(true);
      try {
        const { items: rows = [], hasMore } = await loadGrammarReview({
          limit: 10
        });
        setItems(rows);
        setHasMore(!!hasMore);
      } finally {
        setLoading(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [answerState, setAnswerState] = useState<{
    [id: number]: {
      selectedIndex: number | null;
      status: '' | 'pass' | 'fail';
    };
  }>({});

  const QItems = useMemo(
    () =>
      items.map((it) => {
        const current = answerState[it.id] || {
          selectedIndex: null,
          status: '' as ''
        };
        return (
          <div key={it.id} className={itemCls}>
            <div className={qHeaderCls}>
              <LetterGrade letter={it.grade || ''} size={28} />
              <div className={metaCls}>
                <span>QID {it.questionId}</span>
                {typeof it.questionRating === 'number' && (
                  <>
                    <span> | </span>
                    <span>Rating {it.questionRating}</span>
                  </>
                )}
              </div>
            </div>
            {it.ruleCard &&
              !challengedQIds[it.questionId] &&
              typeof current.selectedIndex === 'number' && (
                <RuleCard
                  card={it.ruleCard}
                  look="classic"
                  className={ruleCardCls}
                  // An unchecked question's key may still be wrong (the tag
                  // agrees on the skill, not the key), so it only names the
                  // point; the reasons wait until the question is checked.
                  pointOnly={!it.isChecked}
                  pickedChoice={
                    current.status === 'fail'
                      ? (it.choices[current.selectedIndex] ?? null)
                      : null
                  }
                  koreanShown={koreanShown}
                  onToggleKorean={handleToggleKorean}
                />
              )}
            {explanationShown(
              it,
              current.selectedIndex,
              !!challengedQIds[it.questionId]
            ) && <div className={explanationCls}>{it.explanation}</div>}
            <div className={questionCls}>{it.question}</div>
            <div className={choicesCls}>
              {it.choices.map((choice, i) => {
                const answered = typeof current.selectedIndex === 'number';
                const right = answered && i === it.answerIndex;
                const wrong =
                  answered &&
                  i === current.selectedIndex &&
                  i !== it.answerIndex;
                return (
                  <button
                    key={i}
                    className={cx(
                      choiceCls,
                      right && choiceRightCls,
                      wrong && choiceWrongCls,
                      answered && !right && !wrong && choiceDimCls
                    )}
                    disabled={answered}
                    onClick={() => {
                      const status = i === it.answerIndex ? 'pass' : 'fail';
                      setAnswerState((prev) => ({
                        ...prev,
                        [it.id]: { selectedIndex: i, status }
                      }));
                    }}
                  >
                    <span className={letterCls}>{'ABCDEFG'[i]}</span>
                    {choice}
                  </button>
                );
              })}
            </div>
            <div
              style={{
                marginTop: '0.75rem',
                display: 'flex',
                justifyContent: 'center'
              }}
            >
              {AI_FEATURES_DISABLED &&
              !it.isChecked &&
              !reviews[it.questionId] ? (
                <GameCTAButton
                  arcade
                  icon="ban"
                  variant="neutral"
                  size="sm"
                  onClick={() => {}}
                  disabled
                >
                  Challenge Unavailable
                </GameCTAButton>
              ) : (
                <GameCTAButton
                  arcade
                  icon="exclamation-circle"
                  variant="logoBlue"
                  size="sm"
                  onClick={() => {
                    setChallengeQ(it);
                  }}
                >
                  {challengeReviewLabel(
                    reviews[it.questionId],
                    getSavedChallengeReview(
                      it.isChecked,
                      it.challengeReview,
                      it.explanation
                    )
                  )}
                </GameCTAButton>
              )}
            </div>
          </div>
        );
      }),
    [
      items,
      answerState,
      challengedQIds,
      AI_FEATURES_DISABLED,
      koreanShown,
      reviews
    ]
  );

  // Hands Zero and Ciel the review list as shown: each question, its choices,
  // the grade it earned and the user's retry; the correct choice and the
  // explanation only once the screen reveals them, never before.
  useAgentScreenState('grammarblesReview', {
    tab,
    loading,
    hasMore,
    challengeOpenForQuestionId: challengeQ?.questionId ?? null,
    items: items.slice(0, 30).map((it) => {
      const current = answerState[it.id];
      const answered = typeof current?.selectedIndex === 'number';
      const ruleCardShown =
        !!it.ruleCard &&
        !!it.isChecked &&
        answered &&
        !challengedQIds[it.questionId];
      return {
        questionId: it.questionId,
        grade: it.grade || null,
        question: String(it.question || '').slice(0, 500),
        choices: (it.choices || [])
          .slice(0, 30)
          .map((choice) => String(choice ?? '').slice(0, 500)),
        yourRetryChoiceIndex: answered
          ? (current?.selectedIndex ?? null)
          : null,
        retryResult: answered ? current?.status || null : null,
        correctChoiceIndex: answered ? it.answerIndex : null,
        grammarPoint:
          it.ruleCard && answered && !challengedQIds[it.questionId]
            ? it.ruleCard.nameEn
            : null,
        explanation: explanationShown(
          it,
          current?.selectedIndex,
          !!challengedQIds[it.questionId]
        )
          ? String(it.explanation).slice(0, 500)
          : null,
        ruleCard: ruleCardShown
          ? {
              grammarPoint: it.ruleCard!.nameEn,
              why: it.ruleCard!.why.slice(0, 500),
              wrongChoiceMistakes: it
                .ruleCard!.wrongChoices.slice(0, 3)
                .map((w) => `${w.choice}: ${w.error}`.slice(0, 300)),
              koreanShown
            }
          : null,
        challenged: !!challengedQIds[it.questionId],
        canChallenge: !it.isChecked && !AI_FEATURES_DISABLED
      };
    })
  });

  const header = (
    <div className={headerCls}>
      <div className={titleCls}>Review</div>
      <div className={tabsCls} role="tablist">
        {(
          [
            ['classic', 'Classic'],
            ['quest', 'Grammar Quest misses']
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            className={cx(tabCls, tab === key && tabOnCls)}
            onClick={() => {
              setTab(key);
              if (key === 'quest') setQuestOpened(true);
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <ErrorBoundary componentPath="Earn/GrammarGameModal/Review">
      <div className={boardCls}>
        {header}
        {/* both lists stay mounted once opened (pages and scroll survive a
            switch); the other one is hidden */}
        <div className={cx(listCls, tab !== 'classic' && hiddenCls)}>
          {loading ? (
            <Loading />
          ) : (
            <>
              {QItems}
              {hasMore && (
                <div className={moreCls}>
                  <NeonButton onClick={handleLoadMore}>
                    {loadingMore ? 'Loading…' : 'Load more'}
                  </NeonButton>
                </div>
              )}
              {!items.length && (
                <div className={emptyCls}>
                  No solved questions to review yet.
                </div>
              )}
            </>
          )}
        </div>
        {questOpened && (
          <div className={cx(listCls, tab !== 'quest' && hiddenCls)}>
            <ErrorBoundary componentPath="Earn/GrammarGameModal/Review/QuestMisses">
              <QuestMisses />
            </ErrorBoundary>
          </div>
        )}
        {challengeQ && (
          <ChallengeModal
            isOpen={true}
            onClose={() => setChallengeQ(null)}
            questionId={challengeQ.questionId}
            questionText={challengeQ.question}
            savedReview={getSavedChallengeReview(
              challengeQ.isChecked,
              challengeQ.challengeReview,
              challengeQ.explanation
            )}
          />
        )}
      </div>
    </ErrorBoundary>
  );

  function handleToggleKorean() {
    setKoreanShown((shown) => {
      saveKoreanShown(!shown);
      return !shown;
    });
  }

  async function handleLoadMore() {
    if (!hasMore || loadingMore) return;
    setLoadingMore(true);
    try {
      const lastId = items[items.length - 1]?.id;
      const { items: rows = [], hasMore: nextHasMore } =
        await loadGrammarReview({
          lastId,
          limit: 10
        });
      setItems((prev) => [...prev, ...rows]);
      setHasMore(!!nextHasMore);
    } finally {
      setLoadingMore(false);
    }
  }
}

// Classic's review in the arcade look (Mikey 10-07): a neon glass board
// filling the page; the list scrolls inside it
const boardCls = css`
  flex: 1;
  min-height: 0;
  width: 100%;
  max-width: 82rem;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  border-radius: 18px;
  background: linear-gradient(
    180deg,
    rgba(20, 22, 80, 0.75),
    rgba(10, 10, 46, 0.85)
  );
  border: 2px solid ${rgba(NEON.violetRgb, 0.5)};
  box-shadow:
    0 0 24px ${rgba(NEON.violetRgb, 0.25)},
    inset 0 0 30px rgba(0, 0, 0, 0.4);
  color: ${NEON.ink};
  font-family: ${READ_FONT};
`;
// the title, then Classic or Quest (wraps under it on a phone)
const headerCls = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem 1rem;
  padding: 1.1rem 1.4rem 0.6rem;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0.9rem 0.8rem 0.5rem;
  }
`;
const tabsCls = css`
  display: flex;
  gap: 0.5rem;
  margin-left: auto;
  @media (max-width: ${mobileMaxWidth}) {
    margin-left: 0;
    width: 100%;
  }
`;
const tabCls = css`
  flex: 1 1 auto;
  min-height: 44px;
  padding: 0.5rem 1rem;
  border-radius: 10px;
  border: 2px solid ${rgba(NEON.cyanRgb, 0.35)};
  background: rgba(12, 14, 56, 0.9);
  color: ${NEON.inkSoft};
  font: 700 1.3rem ${READ_FONT};
  cursor: pointer;
`;
// filled like the top bar's selected tab (GameNav)
const tabOnCls = css`
  color: ${NEON.navy};
  background: ${NEON.cyan};
  border-color: ${NEON.cyan};
  box-shadow: 0 0 14px ${rgba(NEON.cyanRgb, 0.7)};
`;
const hiddenCls = css`
  display: none;
`;
const titleCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 1.5rem;
  color: ${NEON.cyan};
  text-shadow: 0 0 10px ${rgba(NEON.cyanRgb, 0.7)};
`;
const listCls = css`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 0.4rem 1.4rem 1.4rem;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0.4rem 0.8rem 1rem;
  }
`;
const itemCls = css`
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid ${rgba(NEON.violetRgb, 0.35)};
  padding: 1.1rem 1.3rem;
  margin-bottom: 1.1rem;
`;
const ruleCardCls = css`
  margin-top: 0.75rem;
`;
const questionCls = css`
  margin: 0.6rem 0 0.9rem;
  font-size: 1.8rem;
  font-weight: 800;
  line-height: 1.35;
  color: ${NEON.ink};
`;
const choicesCls = css`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.7rem;
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: 1fr;
  }
`;
const choiceCls = css`
  display: flex;
  align-items: center;
  gap: 0.8rem;
  /* a 44px tap on a phone too (its rem is 8px) */
  min-height: 44px;
  padding: 0.9rem 1.1rem;
  border-radius: 12px;
  text-align: left;
  font: 700 1.55rem ${READ_FONT};
  color: ${NEON.ink};
  background: rgba(12, 14, 56, 0.9);
  border: 2px solid ${rgba(NEON.cyanRgb, 0.45)};
  cursor: pointer;
  &:disabled {
    cursor: default;
  }
`;
const choiceRightCls = css`
  border-color: ${NEON.green};
  background: ${rgba(NEON.greenRgb, 0.18)};
  box-shadow: 0 0 12px ${rgba(NEON.greenRgb, 0.45)};
`;
const choiceWrongCls = css`
  border-color: ${NEON.red};
  background: ${rgba(NEON.redRgb, 0.18)};
`;
const choiceDimCls = css`
  opacity: 0.55;
`;
const letterCls = css`
  flex: none;
  width: 2.6rem;
  height: 2.6rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  font: 1rem ${PIXEL_FONT};
  color: ${NEON.navy};
  background: ${NEON.cyan};
`;
const explanationCls = css`
  margin-top: 0.75rem;
  padding: 0.75rem 1rem;
  border-left: 4px solid ${NEON.cyan};
  background: rgba(255, 255, 255, 0.07);
  border-radius: 8px;
  color: ${NEON.ink};
  font-size: 1.4rem;
  white-space: pre-wrap;
`;
const moreCls = css`
  display: flex;
  justify-content: center;
  padding: 0.4rem 0 0.8rem;
`;
const emptyCls = css`
  padding: 4rem 1rem;
  text-align: center;
  font-size: 1.6rem;
  font-weight: 700;
  color: ${NEON.inkSoft};
`;

const qHeaderCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
`;

const metaCls = css`
  font-size: 1.2rem;
  color: ${NEON.inkSoft};
`;

// Grade badge is centralized as <LetterGrade />

// No correctness badge in review; focus on interactive reveal only

// The question's own checked explanation (it can carry a challenge's "Fix
// applied" note) stays visible beside a rule card unless it says the same.
function explanationShown(
  it: ReviewItem,
  selectedIndex: number | null | undefined,
  challenged: boolean
) {
  if (!it.explanation || !it.isChecked) return false;
  if (typeof selectedIndex !== 'number' && !challenged) return false;
  const cardWhyShown = !!it.ruleCard && !challenged;
  return (
    !cardWhyShown || normalize(it.explanation) !== normalize(it.ruleCard!.why)
  );
}

function normalize(text: string) {
  return String(text || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}
