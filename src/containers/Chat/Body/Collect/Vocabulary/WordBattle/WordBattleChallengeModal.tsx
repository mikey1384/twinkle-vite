import React, { useEffect, useId, useRef, useState } from 'react';
import { css, cx } from '@emotion/css';
import AIDisabledNotice from '~/components/AIDisabledNotice';
import Button from '~/components/Button';
import Modal from '~/components/Modal';
import ModalFooter from '~/components/Modal/Footer';
import StreamingThoughtContent from '~/components/StreamingThoughtContent';
import { SATCHEL_ICONS } from '~/components/Satchel/itemArt';
import { useAppContext, useViewContext } from '~/contexts';
import useWordBattleChallenges from './useWordBattleChallenges';
import {
  buildWordBattleChallengeKey,
  type SavedWordBattleChallengeReview,
  type WordBattleChallengeResult,
  type WordBattleLogMode
} from './wordBattleChallengeStore';

const PIXEL_FONT = "'Press Start 2P', monospace";

export interface WordBattleChallengeTargetProps {
  mode: WordBattleLogMode;
  playId: number;
  questionIndex: number;
  claimIndex?: number | null;
  targetWord: string;
  questionText: string;
  savedReview?: SavedWordBattleChallengeReview | null;
  rewritten?: boolean;
}

export default function WordBattleChallengeModal({
  isOpen,
  onClose,
  target,
  onCompleted
}: {
  isOpen: boolean;
  onClose: () => void;
  target: WordBattleChallengeTargetProps;
  onCompleted?: (result: WordBattleChallengeResult) => void;
}) {
  const aiUnavailable = useViewContext((v) => v.state.aiFeaturesDisabled);
  const { reviews, startReview } = useWordBattleChallenges();
  const [reportOpen, setReportOpen] = useState(false);
  const titleId = useId();
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const challengeKey = buildWordBattleChallengeKey({
    mode: target.mode,
    playId: target.playId,
    questionIndex: target.questionIndex,
    claimIndex: target.claimIndex
  });
  const review = reviews[challengeKey];
  const pending = review?.status === 'pending';
  const completed = review?.status === 'complete' ? review.result : null;
  const previous = !completed
    ? target.savedReview || (review?.status === 'error' ? review.savedReview : null)
    : null;
  const reviewed = completed || previous;
  const outcome = completed ? completed.outcome : previous?.outcome;
  const adminStatus = completed ? completed.adminStatus : previous?.adminStatus;
  const isPlainQueued = outcome === 'accepted' && adminStatus === 'needs_review';
  const failure = review?.status === 'error' ? review : null;
  const isRewritten = Boolean(
    !reviewed && (target.rewritten || failure?.rewritten)
  );

  const title = reviewed
    ? outcome === 'accepted'
      ? previous
        ? isPlainQueued
          ? 'Flagged for review'
          : 'Question corrected'
        : 'Good catch!'
      : outcome === 'broken'
        ? previous
          ? 'Item disabled for review'
          : 'Good catch!'
        : 'The answer checks out'
    : pending
      ? 'Checking the question…'
      : isRewritten
        ? 'Question updated since'
        : failure
          ? 'No review result yet'
          : aiUnavailable
            ? 'Review unavailable'
            : 'Think this question is wrong?';

  async function handleStart() {
    const result = await startReview({
      mode: target.mode,
      playId: target.playId,
      questionIndex: target.questionIndex,
      claimIndex: target.claimIndex
    });
    if (result) {
      onCompleted?.(result);
    }
  }

  const canStart =
    !reviewed &&
    !pending &&
    !isRewritten &&
    !aiUnavailable &&
    !(failure && !failure.canRetry);

  const primaryLabel = reviewed
    ? 'Back to log'
    : canStart
      ? failure
        ? 'Try review again'
        : 'Start review'
      : 'Back to log';

  return (
    <>
      <Modal
        modalKey="WordBattleChallengeModal"
        isOpen={isOpen}
        onClose={onClose}
        hasHeader={false}
        showCloseButton={false}
        className={modalCls}
        bodyPadding={0}
        aria-labelledby={titleId}
        xpActivity
        size="md"
      >
        <div className={contentCls} data-testid="wb-challenge-modal">
          <div className={headingCls}>
            <div className={headingTextCls}>
              <div className={eyebrowCls}>
                WORD BATTLE REVIEW
              </div>
              <h2 id={titleId} className={titleCls}>
                {title}
              </h2>
            </div>
            <button
              type="button"
              className={closeCls}
              aria-label="Back to log"
              onClick={onClose}
            >
              ×
            </button>
          </div>

          <blockquote className={questionCls}>
            <span className={wordChipCls}>{target.targetWord}</span>
            <span className={questionBodyCls}>{target.questionText}</span>
          </blockquote>

          <div aria-live="polite" aria-atomic="true">
            {reviewed ? (
              <>
                <div
                  className={cx(
                    outcomeBannerCls,
                    outcome === 'rejected'
                      ? outcomeRejectedCls
                      : outcomeAcceptedCls
                  )}
                >
                  <span className={outcomeIconCls} aria-hidden="true">
                    {outcome === 'rejected' ? '✓' : '⚑'}
                  </span>
                  <div className={outcomeCopyCls}>
                    <b>
                      {isPlainQueued
                        ? 'Challenge accepted · queued for review'
                        : outcome === 'accepted'
                          ? 'Challenge accepted · question fixed'
                          : outcome === 'broken'
                            ? 'Challenge accepted · item disabled'
                            : 'Challenge rejected · answer confirmed'}
                    </b>
                    <p>
                      {isPlainQueued
                        ? previous
                          ? 'An earlier challenge flagged this dictionary fallback question for Mikey to review and upgrade.'
                          : 'Thanks! We flagged this dictionary fallback question for Mikey to review and upgrade.'
                        : outcome === 'accepted'
                          ? previous
                            ? 'An earlier challenge caught a problem, and this question was fixed.'
                            : 'Thanks for helping improve Word Battle for everyone.'
                          : outcome === 'broken'
                            ? 'This item was turned off immediately so no one else gets it while Mikey reviews it.'
                            : 'The reviewer checked the dictionary senses and confirmed the answer is right.'}
                    </p>
                  </div>
                </div>

                {previous && (
                  <p className={smallCls}>
                    Already reviewed questions can’t be challenged again. Reading
                    this explanation uses no AI Energy.
                  </p>
                )}

                {completed?.justified &&
                  typeof completed.newBalance === 'number' && (
                    <div
                      className={rewardBannerCls}
                      data-testid="wb-challenge-reward-banner"
                    >
                      <img
                        src={SATCHEL_ICONS.coins}
                        alt=""
                        className={coinIconCls}
                      />
                      <span>
                        <b>+50,000 Coins earned!</b>
                      </span>
                    </div>
                  )}

                {completed?.rehuntCooldownWaived && (
                  <div
                    className={waiverBannerCls}
                    data-testid="wb-challenge-cooldown-waived"
                  >
                    <b>Re-hunt unlocked now!</b> Because this escaped battle had
                    a faulty question, your 24-hour wait has been waived.
                  </div>
                )}

                <div className={explanationCls}>
                  <h3>Reviewer’s explanation</h3>
                  <p>
                    {reviewed.explanation ||
                      'No explanation was saved for this earlier review.'}
                  </p>
                </div>
              </>
            ) : pending ? (
              <>
                <div className={cx(outcomeBannerCls, outcomePendingCls)}>
                  <span className={outcomeIconCls} aria-hidden="true">
                    ✦
                  </span>
                  <div className={outcomeCopyCls}>
                    <b>Your review is in progress</b>
                    <p>
                      The AI is checking “{target.targetWord}” against Twinkle’s
                      definitions and reference dictionary senses.
                    </p>
                  </div>
                </div>
                <p className={bodyTextCls}>
                  You can go back while it works. Open <b>View progress</b> on
                  this question to return here. Closing this panel won’t cancel
                  the review.
                </p>
              </>
            ) : isRewritten ? (
              <p role="alert" className={bodyTextCls}>
                {failure?.message ||
                  'This question was updated or retired after your battle, so it can no longer be challenged.'}
              </p>
            ) : failure ? (
              <>
                <p role="alert" className={errorCls}>
                  {failure.message}
                </p>
                <p className={bodyTextCls}>
                  We haven’t received a completed review. If the connection
                  dropped, it may still be running.
                </p>
                <div className={energyBoxCls}>
                  <b>About AI Energy</b>
                  <p>
                    AI Energy may already have been used.{' '}
                    {failure.canRetry
                      ? 'Trying again can use more Energy.'
                      : 'Go back and check the battle log again later.'}
                  </p>
                </div>
              </>
            ) : aiUnavailable ? (
              <AIDisabledNotice title="Question review unavailable" />
            ) : (
              <>
                <p className={bodyTextCls}>
                  Challenge this question if you think the answer key is wrong,
                  ambiguous, or unfair. The AI checks all definitions and
                  dictionary senses.
                </p>
                <div className={energyBoxCls}>
                  <b>Uses AI Energy</b>
                  <p>
                    The review uses Energy even if the answer checks out. The
                    amount depends on how much checking is needed.
                  </p>
                </div>
                <div className={rewardBannerCls}>
                  <img
                    src={SATCHEL_ICONS.coins}
                    alt=""
                    className={coinIconCls}
                  />
                  <span>
                    If a problem is confirmed, you earn <b>50,000 Coins</b> (and
                    escaped battles waive the 24h re-hunt wait).
                  </span>
                </div>
                <p className={smallCls}>
                  This is optional. Each exact question wording can be
                  challenged once.
                </p>
              </>
            )}
          </div>

          {pending && review.status === 'pending' && review.thought && (
            <details className={thoughtCls} open>
              <summary>See the review in progress</summary>
              <StreamingThoughtContent
                thoughtContent={review.thought}
                scrollRef={scrollRef}
                isThinkingHard
                label="Reviewing…"
              />
            </details>
          )}

          {!pending && (
            <div className={reportRowCls}>
              <span>Still looks off? Send Mikey the question and your note.</span>
              <button
                type="button"
                className={reportLinkBtnCls}
                onClick={() => setReportOpen(true)}
              >
                Report to Mikey
              </button>
            </div>
          )}
        </div>

        <ModalFooter className={footerCls}>
          {canStart && (
            <button
              type="button"
              className={secondaryBtnCls}
              onClick={onClose}
            >
              Back to log
            </button>
          )}
          <button
            type="button"
            className={cx(
              primaryBtnCls,
              reviewed && primaryDoneBtnCls
            )}
            onClick={canStart ? () => void handleStart() : onClose}
          >
            {primaryLabel}
          </button>
        </ModalFooter>
      </Modal>

      {reportOpen && (
        <WordBattleReportModal
          target={target}
          onHide={() => setReportOpen(false)}
        />
      )}
    </>
  );
}

function WordBattleReportModal({
  target,
  onHide
}: {
  target: WordBattleChallengeTargetProps;
  onHide: () => void;
}) {
  const reportWordBattleQuestion = useAppContext(
    (v) => v.requestHelpers.reportWordBattleQuestion
  );
  const noteId = useId();
  const busy = useRef(false);
  const doneButton = useRef<HTMLButtonElement>(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const close = () => {
    if (!busy.current) onHide();
  };

  useEffect(() => {
    if (sent) doneButton.current?.focus({ preventScroll: true });
  }, [sent]);

  async function handleSubmit() {
    if (!note.trim() || busy.current) return;
    busy.current = true;
    setSubmitting(true);
    setError('');
    try {
      const result = await reportWordBattleQuestion({
        mode: target.mode,
        playId: target.playId,
        questionIndex: target.questionIndex,
        claimIndex: target.claimIndex,
        note: note.trim()
      });
      if (!(result?.reportId > 0)) {
        throw new Error('The report was not confirmed. Please try again.');
      }
      setSent(true);
    } catch (err: any) {
      setError(
        err?.message && err.status !== 500
          ? err.message
          : 'The report couldn’t be sent. Please try again.'
      );
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  }

  return (
    <Modal
      modalKey="WordBattleQuestionReport"
      isOpen
      onClose={close}
      hasHeader
      title={sent ? 'Report sent' : 'Report to Mikey'}
      aria-label={sent ? 'Report sent' : 'Report to Mikey'}
      size="sm"
      closeOnBackdropClick={!submitting}
      footer={
        sent ? (
          <Button buttonRef={doneButton} color="blue" onClick={close}>
            Done
          </Button>
        ) : (
          <>
            <Button variant="ghost" disabled={submitting} onClick={close}>
              Cancel
            </Button>
            <Button
              color="blue"
              loading={submitting}
              disabled={!note.trim() || submitting}
              onClick={() => void handleSubmit()}
            >
              Send report
            </Button>
          </>
        )
      }
    >
      <div className={reportBodyCls}>
        {sent ? (
          <p role="status">
            Thanks. Your Word Battle question report has been saved for Mikey to
            review.
          </p>
        ) : (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void handleSubmit();
            }}
          >
            <p>
              The question, choices, and your battle details will be attached
              automatically.
            </p>
            <blockquote>
              <b>{target.targetWord}</b> — {target.questionText}
            </blockquote>
            <label htmlFor={noteId}>What seems wrong?</label>
            <textarea
              id={noteId}
              value={note}
              rows={4}
              maxLength={500}
              disabled={submitting}
              placeholder="Tell Mikey what needs another look."
              onChange={(event) => setNote(event.target.value)}
            />
            <p className="hint">
              This sends a report to Mikey. It does not use AI Energy.
            </p>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
          </form>
        )}
      </div>
    </Modal>
  );
}

const modalCls = css`
  width: min(
    60rem,
    calc(100vw - 1.6rem - env(safe-area-inset-left) - env(safe-area-inset-right))
  );
  max-width: 100%;
  background: #141022;
  color: #f4f1fb;
  border: 3px solid #ffd34d;
  border-radius: 0 !important;
  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.55);
`;

const contentCls = css`
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  padding: 1.6rem;
  font-size: 1.45rem;
  line-height: 1.55;
  overflow-wrap: anywhere;
  @media (max-width: 480px) {
    padding: 1.2rem;
    font-size: 1.35rem;
  }
`;

const headingCls = css`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.1rem;
`;

const headingTextCls = css`
  min-width: 0;
`;

const eyebrowCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 9px;
  line-height: 1.6;
  color: #ffd34d;
  letter-spacing: 0.5px;
`;

const titleCls = css`
  margin: 0.5rem 0 0;
  font-size: 2rem;
  line-height: 1.3;
  color: #ffffff;
  @media (max-width: 480px) {
    font-size: 1.75rem;
  }
`;

const closeCls = css`
  flex: none;
  width: 44px;
  height: 44px;
  border: 2px solid #574a7a;
  background: #211a35;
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

const questionCls = css`
  margin: 0 0 1.2rem;
  padding: 1rem 1.1rem;
  border-left: 4px solid #ffd34d;
  background: #1f1933;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
`;

const wordChipCls = css`
  align-self: flex-start;
  font-family: ${PIXEL_FONT};
  font-size: 9px;
  padding: 3px 7px;
  color: #1a1426;
  background: #ffd34d;
`;

const questionBodyCls = css`
  color: #ffffff;
  font-weight: 700;
  white-space: pre-wrap;
`;

const bodyTextCls = css`
  margin: 0.7rem 0;
  color: #dfd8f0;
`;

const outcomeBannerCls = css`
  display: flex;
  align-items: flex-start;
  gap: 0.9rem;
  padding: 1rem 1.1rem;
  margin: 1rem 0;
  border: 2px solid #4c4070;
  background: #1f1933;
`;

const outcomeAcceptedCls = css`
  border-color: #4be36d;
  background: rgba(75, 227, 109, 0.12);
`;

const outcomeRejectedCls = css`
  border-color: #7ea8ff;
  background: rgba(126, 168, 255, 0.12);
`;

const outcomePendingCls = css`
  border-color: #ffd34d;
  background: rgba(255, 211, 77, 0.1);
`;

const outcomeIconCls = css`
  flex: none;
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1.5rem;
  font-weight: 800;
  color: #ffd34d;
`;

const outcomeCopyCls = css`
  min-width: 0;
  b {
    color: #ffffff;
    display: block;
    margin-bottom: 0.25rem;
  }
  p {
    margin: 0;
    color: #dfd8f0;
  }
`;

const energyBoxCls = css`
  padding: 1rem 1.1rem;
  margin: 1rem 0;
  border: 2px solid #8a6c2f;
  background: #282012;
  color: #ffe9b8;
  b {
    display: block;
    color: #ffd34d;
    margin-bottom: 0.25rem;
  }
  p {
    margin: 0;
  }
`;

const rewardBannerCls = css`
  display: flex;
  align-items: center;
  gap: 0.85rem;
  padding: 0.95rem 1.1rem;
  margin: 1rem 0;
  border: 2px solid #ffd34d;
  background: linear-gradient(135deg, rgba(255, 211, 77, 0.2), rgba(255, 168, 43, 0.1));
  color: #fff3c7;
`;

const coinIconCls = css`
  width: 28px;
  height: 28px;
  flex: none;
  image-rendering: pixelated;
`;

const waiverBannerCls = css`
  padding: 0.9rem 1.1rem;
  margin: 0.9rem 0;
  border: 2px solid #4be36d;
  background: rgba(75, 227, 109, 0.14);
  color: #d8ffe2;
  b {
    color: #7ef0a8;
  }
`;

const explanationCls = css`
  padding: 1rem 1.1rem;
  margin-top: 1rem;
  border: 2px solid #3c3259;
  background: #1b162c;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  h3 {
    margin: 0 0 0.5rem;
    font-family: ${PIXEL_FONT};
    font-size: 9px;
    color: #ffd34d;
  }
  p {
    margin: 0;
    color: #efeaf9;
  }
`;

const smallCls = css`
  margin: 0.6rem 0;
  font-size: 1.25rem;
  color: #b4aad0;
`;

const errorCls = css`
  font-weight: 700;
  color: #ff9c9c;
  margin: 0.6rem 0;
`;

const thoughtCls = css`
  margin-top: 1rem;
  padding: 0.8rem 1rem;
  border: 2px solid #3c3259;
  background: #100d1c;
  summary {
    cursor: pointer;
    font-weight: 700;
    color: #ffd34d;
    padding: 0.3rem 0;
  }
`;

const reportRowCls = css`
  margin-top: 1.2rem;
  padding-top: 1rem;
  border-top: 1px solid #31284a;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  font-size: 1.25rem;
  color: #b4aad0;
`;

const reportLinkBtnCls = css`
  min-height: 40px;
  padding: 0.4rem 0.9rem;
  border: 2px solid #574a7a;
  background: #211a35;
  color: #e8e1f5;
  font-size: 1.25rem;
  font-weight: 700;
  cursor: pointer;
  &:hover {
    border-color: #ffd34d;
    color: #ffffff;
  }
`;

const footerCls = css`
  padding: 1rem 1.4rem;
  background: #1a142c;
  border-top: 2px solid #31284a;
  border-radius: 0 !important;
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 0.8rem;
  @media (max-width: 480px) {
    padding: 0.9rem 1.1rem;
    > button {
      flex: 1 1 11rem;
    }
  }
`;

const primaryBtnCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 10px;
  min-height: 44px;
  padding: 10px 14px;
  color: #3b2200;
  background: #ffd34d;
  border: 3px solid #ffffff;
  box-shadow: 0 3px 0 #b88a00;
  cursor: pointer;
  &:active {
    transform: translateY(2px);
    box-shadow: 0 1px 0 #b88a00;
  }
`;

const primaryDoneBtnCls = css`
  color: #0d2b18;
  background: #7ef0a8;
  box-shadow: 0 3px 0 #2e8b4e;
`;

const secondaryBtnCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 10px;
  min-height: 44px;
  padding: 10px 14px;
  color: #ffffff;
  background: #2c2442;
  border: 3px solid #a99fc4;
  box-shadow: 0 3px 0 #120d1f;
  cursor: pointer;
`;

const reportBodyCls = css`
  font-size: 1.45rem;
  line-height: 1.5;
  overflow-wrap: anywhere;
  p {
    margin: 0 0 0.9rem;
  }
  blockquote {
    margin: 0 0 0.9rem;
    padding: 0.8rem;
    background: #f1f5f9;
    border-left: 3px solid #64748b;
  }
  label {
    display: block;
    font-weight: 700;
    margin-bottom: 0.4rem;
  }
  textarea {
    width: 100%;
    box-sizing: border-box;
    font: inherit;
    padding: 0.8rem;
    resize: vertical;
  }
  .hint {
    margin-top: 0.8rem;
    color: #526171;
    font-size: 1.2rem;
  }
  .error {
    color: #b42318;
    font-weight: 700;
  }
`;
