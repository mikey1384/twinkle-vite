import React, { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { css, cx } from '@emotion/css';
import Modal from '~/components/Modal';
import MonsterSprite from '~/components/WordMonster/MonsterSprite';
import { useAppContext } from '~/contexts';
import WordBattleChallengeModal, {
  type WordBattleChallengeTargetProps
} from './WordBattleChallengeModal';
import useWordBattleChallenges from './useWordBattleChallenges';
import {
  buildWordBattleChallengeKey,
  isWordBattleChallengeSettled,
  wordBattleChallengeButtonLabel,
  type BattleLogLastWord,
  type BattleLogPayload,
  type BattleLogSession,
  type BattleLogTurn,
  type SavedWordBattleChallengeReview,
  type WordBattleChallengeResult,
  type WordBattleLogMode
} from './wordBattleChallengeStore';
import { heartsText } from './turns';

const PIXEL_FONT = "'Press Start 2P', monospace";

const TYPE_LABELS: Record<BattleLogTurn['type'], string> = {
  meaning: 'FIGHT',
  gap: 'SPELL SLOT',
  use: 'CHARM',
  truefalse: 'COMBO',
  bee: 'INCANTATION',
  mirror: 'MIRROR'
};

const MODE_LABELS: Record<WordBattleLogMode, string> = {
  battle: 'Initial Battle',
  rehunt: 'Latest Re-hunt',
  practice: 'Practice Rematch'
};

function formatDateLabel(unixSec: number) {
  if (!unixSec) return '';
  try {
    return new Date(unixSec * 1000).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric'
    });
  } catch {
    return '';
  }
}

export default function BattleLogModal({
  isOpen,
  wordId,
  word,
  wordLevel = 3,
  initialMode,
  onClose,
  onCooldownWaived
}: {
  isOpen: boolean;
  wordId: number;
  word: string;
  wordLevel?: number;
  initialMode?: WordBattleLogMode;
  onClose: () => void;
  onCooldownWaived?: () => void;
}) {
  const loadWordBattleLog = useAppContext(
    (v) => v.requestHelpers.loadWordBattleLog
  );
  const { reviews } = useWordBattleChallenges();
  const titleId = useId();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [log, setLog] = useState<BattleLogPayload | null>(null);
  const [selectedMode, setSelectedMode] = useState<WordBattleLogMode | null>(
    initialMode || null
  );
  const [challengeTarget, setChallengeTarget] =
    useState<WordBattleChallengeTargetProps | null>(null);

  const fetchLog = useCallback(async () => {
    if (!wordId) return;
    setLoading(true);
    setError('');
    try {
      const data: BattleLogPayload = await loadWordBattleLog(wordId);
      setLog(data);
      setSelectedMode((prev) => {
        if (prev && data.sessions.some((s) => s.mode === prev)) return prev;
        if (initialMode && data.sessions.some((s) => s.mode === initialMode)) {
          return initialMode;
        }
        const sorted = [...data.sessions].sort((a, b) => b.updatedAt - a.updatedAt);
        return sorted[0]?.mode || data.sessions[0]?.mode || null;
      });
    } catch (err: any) {
      setError(
        err?.message === 'battle_active'
          ? 'Finish the active battle before viewing its log.'
          : err?.message === 'battle_not_found'
            ? 'No finished battle log is saved for this word yet.'
            : 'Could not load this battle log. Try again in a moment.'
      );
    } finally {
      setLoading(false);
    }
  }, [initialMode, loadWordBattleLog, wordId]);

  useEffect(() => {
    if (isOpen) {
      void fetchLog();
    }
  }, [isOpen, fetchLog]);

  const activeSession: BattleLogSession | null = useMemo(() => {
    if (!log?.sessions?.length) return null;
    return (
      log.sessions.find((s) => s.mode === selectedMode) || log.sessions[0]
    );
  }, [log, selectedMode]);

  function handleChallengeCompleted(result: WordBattleChallengeResult) {
    if (result.rehuntCooldownWaived) {
      onCooldownWaived?.();
    }
    void fetchLog();
  }

  const displayWord = log?.word || word;
  const displayLevel = log?.wordLevel || wordLevel;

  return (
    <>
      <Modal
        modalKey="WordBattleLogModal"
        isOpen={isOpen}
        onClose={onClose}
        hasHeader={false}
        showCloseButton={false}
        className={modalCls}
        bodyPadding={0}
        aria-labelledby={titleId}
        size="md"
      >
        <div className={rootCls} data-testid="wb-battle-log-modal">
          <div className={headerCls}>
            <div className={headerLeftCls}>
              <div className={spriteWrapCls}>
                <MonsterSprite
                  word={displayWord}
                  level={displayLevel}
                  scale={1}
                  still
                />
              </div>
              <div className={headerMetaCls}>
                <div className={eyebrowCls}>BATTLE LOG</div>
                <h2 id={titleId} className={wordTitleCls}>
                  {displayWord}
                </h2>
                <div className={subMetaCls}>
                  <span className={starsCls}>
                    {'★'.repeat(Math.max(1, Math.min(5, displayLevel)))}
                  </span>
                  {activeSession && (
                    <span
                      className={cx(
                        statusPillCls,
                        activeSession.status === 'won'
                          ? statusWonCls
                          : statusLostCls
                      )}
                    >
                      {activeSession.status === 'won' ? 'BEATEN' : 'ESCAPED'}
                    </span>
                  )}
                  {activeSession?.updatedAt ? (
                    <span className={dateCls}>
                      {formatDateLabel(activeSession.updatedAt)}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
            <button
              type="button"
              className={closeCls}
              aria-label="Close battle log"
              onClick={onClose}
            >
              ×
            </button>
          </div>

          {log && log.sessions.length > 1 && (
            <div
              className={tabsCls}
              role="tablist"
              aria-label="Battle attempts"
            >
              {log.sessions.map((session, idx) => {
                const active = session.mode === activeSession?.mode;
                return (
                  <button
                    key={`${session.mode}-${session.playId}`}
                    id={`wb-log-tab-${session.mode}`}
                    type="button"
                    role="tab"
                    tabIndex={active ? 0 : -1}
                    aria-selected={active}
                    aria-controls="wb-log-panel"
                    className={cx(tabBtnCls, active && tabBtnActiveCls)}
                    onClick={() => setSelectedMode(session.mode)}
                    onKeyDown={(event) => {
                      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
                      event.preventDefault();
                      const dir = event.key === 'ArrowRight' ? 1 : -1;
                      const next =
                        log.sessions[(idx + dir + log.sessions.length) % log.sessions.length];
                      if (next) {
                        setSelectedMode(next.mode);
                        document.getElementById(`wb-log-tab-${next.mode}`)?.focus();
                      }
                    }}
                  >
                    <span>{MODE_LABELS[session.mode]}</span>
                    <span
                      className={cx(
                        tabOutcomeCls,
                        session.status === 'won' ? tabWonCls : tabLostCls
                      )}
                    >
                      {session.status === 'won' ? 'WIN' : 'ESC'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div
            className={bodyCls}
            role={activeSession && log && log.sessions.length > 1 ? 'tabpanel' : undefined}
            id="wb-log-panel"
            aria-labelledby={
              activeSession && log && log.sessions.length > 1
                ? `wb-log-tab-${activeSession.mode}`
                : undefined
            }
          >
            {loading && !log ? (
              <div className={stateBoxCls}>Opening the battle scroll…</div>
            ) : error ? (
              <div className={stateBoxCls} role="alert">
                {error}
              </div>
            ) : activeSession ? (
              <div className={turnListCls}>
                {activeSession.turns.map((turn, displayIdx) => (
                  <React.Fragment key={`${activeSession.playId}-${turn.questionIndex}`}>
                    <TurnCard
                      session={activeSession}
                      turn={turn}
                      displayNumber={displayIdx + 1}
                      reviews={reviews}
                      onChallenge={(nextTarget) => setChallengeTarget(nextTarget)}
                    />
                    {activeSession.lastWord?.questionIndex === turn.questionIndex && (
                      <LastWordCard said={activeSession.lastWord} />
                    )}
                  </React.Fragment>
                ))}
              </div>
            ) : (
              <div className={stateBoxCls}>
                No questions were recorded for this battle.
              </div>
            )}
          </div>
        </div>
      </Modal>

      {challengeTarget && (
        <WordBattleChallengeModal
          isOpen
          target={challengeTarget}
          onClose={() => setChallengeTarget(null)}
          onCompleted={handleChallengeCompleted}
        />
      )}
    </>
  );
}

function LastWordCard({ said }: { said: BattleLogLastWord }) {
  const [first, second] = said.words;
  const choices = ['Both are right', `Only ${first?.word} is right`, `Only ${second?.word} is right`, 'Both are wrong'];
  return (
    <article className={cx(turnCardCls, said.correct ? turnRightCls : turnWrongCls)} data-testid="wb-log-last-word">
      <div className={turnHeadCls}>
        <div className={turnHeadLeftCls}>
          <span className={turnNumCls}>LAST WORD</span>
        </div>
        <span className={cx(resultChipCls, said.correct ? resultPassCls : resultMissCls)}>
          {said.correct ? '✓ PASS' : said.timedOut ? '⏱ TIMED OUT' : '✗ MISS'}
        </span>
      </div>
      {!said.correct && (
        <div className={promptCls}>
          Desperation attack!{' '}
          {said.left ? `It left you on ${heartsText(said.left)}.` : 'It knocked you out.'}
        </div>
      )}
      <div className={choicesListCls}>
        {said.words.map(({ word, shown, right }) => (
          <div key={word} className={choiceRowCls}>
            <span className={choiceTextCls}>
              <b>{word}</b>: {shown}
            </span>
            <span className={cx(miniTagCls, right ? miniTagGoodCls : miniTagBadCls)}>{right ? 'Right' : 'Wrong'}</span>
          </div>
        ))}
        {[...new Set([said.correctIndex, said.picked])].map((i) =>
          i === null ? null : (
            <div key={i} className={cx(choiceRowCls, i === said.correctIndex ? choiceKeyCls : choiceWrongPickCls)}>
              <span className={choiceTextCls}>{choices[i]}</span>
              <span className={choiceTagsCls}>
                {i === said.picked && (
                  <span className={cx(miniTagCls, said.correct ? miniTagGoodCls : miniTagBadCls)}>Your pick</span>
                )}
                {i === said.correctIndex && <span className={cx(miniTagCls, miniTagKeyCls)}>Correct</span>}
              </span>
            </div>
          )
        )}
      </div>
    </article>
  );
}

function TurnCard({
  session,
  turn,
  displayNumber,
  reviews,
  onChallenge
}: {
  session: BattleLogSession;
  turn: BattleLogTurn;
  displayNumber: number;
  reviews: ReturnType<typeof useWordBattleChallenges>['reviews'];
  onChallenge: (target: WordBattleChallengeTargetProps) => void;
}) {
  const { answerRecord } = turn;
  const isMultiClaimCombo =
    turn.type === 'truefalse' && Array.isArray(turn.claims) && turn.claims.length > 1;
  const singleClaimIndex = turn.type === 'truefalse' ? 0 : null;
  const singleChallengeKey = buildWordBattleChallengeKey({
    mode: session.mode,
    playId: session.playId,
    questionIndex: turn.questionIndex,
    claimIndex: singleClaimIndex
  });
  const singleReview = reviews[singleChallengeKey];
  const singleSaved: SavedWordBattleChallengeReview | null =
    turn.type === 'truefalse'
      ? turn.claimReviews?.[0] || turn.challengeReview
      : turn.challengeReview;
  const singleRewritten =
    turn.type === 'truefalse'
      ? Boolean(turn.claimRewritten?.[0])
      : turn.itemRewritten;

  return (
    <article
      className={cx(
        turnCardCls,
        answerRecord.correct ? turnRightCls : turnWrongCls
      )}
      data-testid={`wb-log-turn-${turn.questionIndex}`}
    >
      <div className={turnHeadCls}>
        <div className={turnHeadLeftCls}>
          <span className={turnNumCls}>TURN {displayNumber}</span>
          <span className={turnTypeCls}>
            {turn.side === 'monster' ? 'DEFEND · ' : ''}
            {TYPE_LABELS[turn.type] || turn.type.toUpperCase()}
          </span>
          {turn.side === 'monster' && turn.attacker && (
            <span className={attackerPillCls}>
              Monster word: {turn.attacker.word}
            </span>
          )}
        </div>
        <span
          className={cx(
            resultChipCls,
            answerRecord.correct ? resultPassCls : resultMissCls
          )}
        >
          {answerRecord.correct
            ? '✓ PASS'
            : answerRecord.timedOut
              ? '⏱ TIMED OUT'
              : '✗ MISS'}
        </span>
      </div>

      <div className={promptCls}>{turn.prompt}</div>

      {!answerRecord.recorded && (
        <div className={legacyNoticeCls}>
          Answer not recorded (older battle)
        </div>
      )}

      {turn.choices && turn.choices.length > 0 && (
        <div className={choicesListCls}>
          {turn.choices.map((choice, idx) => {
            const isKey = turn.answerIndex === idx;
            const isPicked =
              answerRecord.recorded && answerRecord.submitted === idx;
            const isWrongPick = isPicked && !isKey;
            return (
              <div
                key={idx}
                className={cx(
                  choiceRowCls,
                  isKey && choiceKeyCls,
                  isWrongPick && choiceWrongPickCls
                )}
              >
                <span className={choiceTextCls}>{choice}</span>
                <span className={choiceTagsCls}>
                  {isPicked && (
                    <span
                      className={cx(
                        miniTagCls,
                        isKey ? miniTagGoodCls : miniTagBadCls
                      )}
                    >
                      Your pick
                    </span>
                  )}
                  {isKey && (
                    <span className={cx(miniTagCls, miniTagKeyCls)}>
                      Correct
                    </span>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {turn.type === 'truefalse' && turn.claims && (
        <div className={claimsListCls}>
          {turn.claims.map((claim, ci) => {
            const truth = Boolean(turn.answers?.[ci]);
            const submittedArr = Array.isArray(answerRecord.submitted)
              ? answerRecord.submitted
              : null;
            const picked =
              answerRecord.recorded &&
              submittedArr &&
              typeof submittedArr[ci] === 'boolean'
                ? submittedArr[ci]
                : null;
            const claimReason = turn.claimReasons?.[ci];
            const claimKey = buildWordBattleChallengeKey({
              mode: session.mode,
              playId: session.playId,
              questionIndex: turn.questionIndex,
              claimIndex: ci
            });
            const claimLiveReview = reviews[claimKey];
            const claimSaved = turn.claimReviews?.[ci] || null;
            const claimRewritten = Boolean(turn.claimRewritten?.[ci]);
            const claimSettled = isWordBattleChallengeSettled(
              claimLiveReview,
              claimSaved,
              claimRewritten
            );
            const claimWrong = picked !== null && picked !== truth;

            return (
              <div
                key={ci}
                className={cx(claimCardCls, claimWrong && claimCardWrongCls)}
                data-testid={`wb-log-claim-${turn.questionIndex}-${ci}`}
              >
                <div className={claimTopRowCls}>
                  <span className={claimTextCls}>{claim}</span>
                  <span className={claimMetaRowCls}>
                    <span className={cx(miniTagCls, miniTagKeyCls)}>
                      Key: {truth ? 'TRUE' : 'FALSE'}
                    </span>
                    {answerRecord.recorded && (
                      <span
                        className={cx(
                          miniTagCls,
                          picked === null
                            ? miniTagNeutralCls
                            : picked === truth
                              ? miniTagGoodCls
                              : miniTagBadCls
                        )}
                      >
                        You:{' '}
                        {picked === null
                          ? 'Timed out'
                          : picked
                            ? 'TRUE'
                            : 'FALSE'}
                      </span>
                    )}
                  </span>
                </div>
                {claimReason && (
                  <div className={claimReasonCls}>{claimReason}</div>
                )}
                {isMultiClaimCombo && (
                  <div className={claimFooterCls}>
                    <button
                      type="button"
                      className={cx(
                        challengeBtnCls,
                        claimSettled && challengeBtnSettledCls
                      )}
                      data-testid={`wb-challenge-btn-${turn.questionIndex}-${ci}`}
                      onClick={() =>
                        onChallenge({
                          mode: session.mode,
                          playId: session.playId,
                          questionIndex: turn.questionIndex,
                          claimIndex: ci,
                          targetWord: turn.targetWord,
                          questionText: `COMBO claim: "${claim}" (Key: ${truth ? 'TRUE' : 'FALSE'})`,
                          savedReview: claimSaved,
                          rewritten: claimRewritten
                        })
                      }
                    >
                      {wordBattleChallengeButtonLabel(
                        claimLiveReview,
                        claimSaved,
                        claimRewritten
                      )}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {turn.type === 'bee' && (
        <div className={beeSummaryCls}>
          <div>
            <span className={beeLabelCls}>Accepted spelling:</span>{' '}
            <b className={beeRightValCls}>
              {(turn.spellings || []).join(' / ')}
            </b>
          </div>
          {answerRecord.recorded && (
            <div>
              <span className={beeLabelCls}>You typed:</span>{' '}
              <b
                className={
                  answerRecord.correct ? beeRightValCls : beeWrongValCls
                }
              >
                {typeof answerRecord.submitted === 'string' &&
                answerRecord.submitted
                  ? answerRecord.submitted
                  : 'Timed out'}
              </b>
            </div>
          )}
        </div>
      )}

      {turn.rationale && !isMultiClaimCombo && (
        <div className={rationaleCls}>{turn.rationale}</div>
      )}

      {!isMultiClaimCombo && (
        <div className={turnFooterCls}>
          <button
            type="button"
            className={cx(
              challengeBtnCls,
              isWordBattleChallengeSettled(
                singleReview,
                singleSaved,
                singleRewritten
              ) && challengeBtnSettledCls
            )}
            data-testid={`wb-challenge-btn-${turn.questionIndex}`}
            onClick={() =>
              onChallenge({
                mode: session.mode,
                playId: session.playId,
                questionIndex: turn.questionIndex,
                claimIndex: singleClaimIndex,
                targetWord: turn.targetWord,
                questionText:
                  turn.type === 'truefalse' && turn.claims?.[0]
                    ? `COMBO claim: "${turn.claims[0]}" (Key: ${turn.answers?.[0] ? 'TRUE' : 'FALSE'})`
                    : turn.prompt,
                savedReview: singleSaved,
                rewritten: singleRewritten
              })
            }
          >
            {wordBattleChallengeButtonLabel(
              singleReview,
              singleSaved,
              singleRewritten
            )}
          </button>
        </div>
      )}
    </article>
  );
}

const modalCls = css`
  width: min(
    68rem,
    calc(100vw - 1.4rem - env(safe-area-inset-left) - env(safe-area-inset-right))
  );
  max-width: 100%;
  background: #0f0b1a;
  color: #ffffff;
  border: 3px solid #ffffff;
  box-shadow: inset 0 0 0 3px #2c2442, 0 12px 40px rgba(0, 0, 0, 0.6);
  border-radius: 0 !important;
`;

const rootCls = css`
  display: flex;
  flex-direction: column;
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
`;

const headerCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.2rem 1.4rem;
  background: #1a1426;
  border-bottom: 3px solid #2c2442;
  @media (max-width: 480px) {
    padding: 1rem;
  }
`;

const headerLeftCls = css`
  display: flex;
  align-items: center;
  gap: 0.9rem;
  min-width: 0;
`;

const spriteWrapCls = css`
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #120d1f;
  border: 2px solid #352b52;
  padding: 2px;
`;

const headerMetaCls = css`
  min-width: 0;
`;

const eyebrowCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 9px;
  color: #ffd34d;
  letter-spacing: 0.5px;
`;

const wordTitleCls = css`
  margin: 0.35rem 0 0.25rem;
  font-size: 2rem;
  line-height: 1.2;
  color: #ffffff;
  overflow-wrap: anywhere;
  @media (max-width: 480px) {
    font-size: 1.7rem;
  }
`;

const subMetaCls = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55rem;
`;

const starsCls = css`
  font-size: 1.15rem;
  color: #ffd34d;
  letter-spacing: 1px;
`;

const statusPillCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 8px;
  padding: 3px 6px;
  border: 2px solid;
`;

const statusWonCls = css`
  color: #7ef0a8;
  border-color: #2e8b4e;
  background: rgba(75, 227, 109, 0.14);
`;

const statusLostCls = css`
  color: #ffb36b;
  border-color: #9e5d28;
  background: rgba(255, 179, 107, 0.14);
`;

const dateCls = css`
  font-size: 1.2rem;
  color: #b4aad0;
`;

const closeCls = css`
  flex: none;
  width: 44px;
  height: 44px;
  border: 2px solid #574a7a;
  background: #241c3b;
  color: #ffffff;
  font-size: 24px;
  line-height: 1;
  cursor: pointer;
  &:hover {
    border-color: #ffd34d;
  }
  &:focus-visible {
    outline: 3px solid #ffd34d;
    outline-offset: 2px;
  }
`;

const tabsCls = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  padding: 0.8rem 1.4rem;
  background: #140f24;
  border-bottom: 2px solid #2c2442;
  @media (max-width: 480px) {
    padding: 0.7rem 1rem;
  }
`;

const tabBtnCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 36px;
  padding: 0.45rem 0.85rem;
  background: #1e1733;
  border: 2px solid #3c3259;
  color: #d8d0ea;
  font-size: 1.25rem;
  font-weight: 700;
  cursor: pointer;
  &:hover {
    border-color: #ffd34d;
  }
`;

const tabBtnActiveCls = css`
  background: #2f254f;
  border-color: #ffd34d;
  color: #ffffff;
`;

const tabOutcomeCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 8px;
  padding: 2px 5px;
`;

const tabWonCls = css`
  color: #7ef0a8;
`;

const tabLostCls = css`
  color: #ffb36b;
`;

const bodyCls = css`
  padding: 1.2rem 1.4rem 1.6rem;
  max-height: min(68vh, 620px);
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  @media (max-width: 480px) {
    padding: 1rem 0.9rem 1.3rem;
    max-height: 70dvh;
  }
`;

const stateBoxCls = css`
  padding: 2rem 1.2rem;
  text-align: center;
  color: #d8d0ea;
  font-size: 1.45rem;
`;

const turnListCls = css`
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
`;

const turnCardCls = css`
  padding: 1.1rem 1.2rem;
  background: #181229;
  border: 2px solid #352b52;
  border-left-width: 5px;
  min-width: 0;
  overflow-wrap: anywhere;
  @media (max-width: 480px) {
    padding: 0.9rem;
  }
`;

const turnRightCls = css`
  border-left-color: #4be36d;
`;

const turnWrongCls = css`
  border-left-color: #ff7a7a;
`;

const turnHeadCls = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.7rem;
`;

const turnHeadLeftCls = css`
  display: flex;
  flex: 1 1 auto;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
`;

const turnNumCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 9px;
  color: #ffd34d;
`;

const turnTypeCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 8px;
  padding: 3px 6px;
  background: #292044;
  color: #e8e1f5;
  border: 1px solid #4c4070;
`;

const attackerPillCls = css`
  font-size: 1.2rem;
  font-weight: 700;
  padding: 0.15rem 0.55rem;
  background: rgba(255, 179, 107, 0.16);
  border: 1px solid #9e5d28;
  color: #ffd1a6;
`;

const resultChipCls = css`
  flex: none;
  margin-left: auto;
  font-family: ${PIXEL_FONT};
  font-size: 8px;
  padding: 3px 7px;
  white-space: nowrap;
`;

const resultPassCls = css`
  color: #7ef0a8;
  background: rgba(75, 227, 109, 0.14);
`;

const resultMissCls = css`
  color: #ff9c9c;
  background: rgba(255, 122, 122, 0.16);
`;

const promptCls = css`
  font-size: 1.5rem;
  font-weight: 700;
  line-height: 1.45;
  color: #ffffff;
  white-space: pre-wrap;
  margin-bottom: 0.85rem;
`;

const legacyNoticeCls = css`
  margin-bottom: 0.8rem;
  padding: 0.5rem 0.75rem;
  background: #231c38;
  border: 1px dashed #6a5d91;
  color: #c8bfe2;
  font-size: 1.25rem;
`;

const choicesListCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
`;

const choiceRowCls = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.65rem 0.85rem;
  background: #120d21;
  border: 2px solid #2b2245;
  color: #dfd8f0;
  font-size: 1.35rem;
  line-height: 1.4;
`;

const choiceKeyCls = css`
  border-color: #3da85b;
  background: rgba(75, 227, 109, 0.1);
  color: #ffffff;
`;

const choiceWrongPickCls = css`
  border-color: #d95757;
  background: rgba(255, 122, 122, 0.12);
  color: #ffffff;
`;

const choiceTextCls = css`
  min-width: 0;
  flex: 1 1 16rem;
`;

const choiceTagsCls = css`
  display: inline-flex;
  flex-wrap: wrap;
  gap: 0.4rem;
`;

const miniTagCls = css`
  font-size: 1.1rem;
  font-weight: 800;
  padding: 0.15rem 0.5rem;
  border: 1px solid;
  white-space: nowrap;
`;

const miniTagKeyCls = css`
  color: #7ef0a8;
  border-color: #3da85b;
  background: rgba(75, 227, 109, 0.15);
`;

const miniTagGoodCls = css`
  color: #fff3c7;
  border-color: #ffd34d;
  background: rgba(255, 211, 77, 0.18);
`;

const miniTagBadCls = css`
  color: #ffb3b3;
  border-color: #d95757;
  background: rgba(255, 122, 122, 0.18);
`;

const miniTagNeutralCls = css`
  color: #c8bfe2;
  border-color: #574a7a;
  background: #231c38;
`;

const claimsListCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
`;

const claimCardCls = css`
  padding: 0.8rem 0.9rem;
  background: #120d21;
  border: 2px solid #2f264a;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
`;

const claimCardWrongCls = css`
  border-color: #8f3a43;
`;

const claimTopRowCls = css`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.5rem 0.75rem;
`;

const claimTextCls = css`
  flex: 1 1 16rem;
  font-size: 1.38rem;
  line-height: 1.45;
  color: #ffffff;
`;

const claimMetaRowCls = css`
  display: inline-flex;
  flex-wrap: wrap;
  gap: 0.4rem;
`;

const claimReasonCls = css`
  font-size: 1.25rem;
  line-height: 1.45;
  color: #c8bfe2;
  padding-top: 0.25rem;
  border-top: 1px solid #27203d;
`;

const claimFooterCls = css`
  display: flex;
  justify-content: flex-end;
  padding-top: 0.25rem;
`;

const beeSummaryCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  padding: 0.75rem 0.9rem;
  background: #120d21;
  border: 2px solid #2f264a;
  font-size: 1.38rem;
`;

const beeLabelCls = css`
  color: #b4aad0;
`;

const beeRightValCls = css`
  color: #7ef0a8;
`;

const beeWrongValCls = css`
  color: #ff9c9c;
`;

const rationaleCls = css`
  margin-top: 0.75rem;
  padding: 0.7rem 0.85rem;
  background: #211a36;
  border-left: 3px solid #ffd34d;
  color: #e4dcf5;
  font-size: 1.3rem;
  line-height: 1.45;
`;

const turnFooterCls = css`
  display: flex;
  justify-content: flex-end;
  margin-top: 0.85rem;
`;

const challengeBtnCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 9px;
  min-height: 38px;
  padding: 8px 12px;
  color: #ffd34d;
  background: #261e3f;
  border: 2px solid #ffd34d;
  box-shadow: 0 2px 0 #100b1c;
  cursor: pointer;
  &:hover {
    background: #332854;
    color: #ffffff;
  }
  &:focus-visible {
    outline: 3px solid #ffd34d;
    outline-offset: 2px;
  }
`;

const challengeBtnSettledCls = css`
  color: #c8bfe2;
  border-color: #574a7a;
  background: #1c1630;
  &:hover {
    border-color: #a99fc4;
    color: #ffffff;
  }
`;
