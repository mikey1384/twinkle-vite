import React, { useId, useRef } from 'react';
import { css } from '@emotion/css';
import AIDisabledNotice from '~/components/AIDisabledNotice';
import Modal from '~/components/Modal';
import ModalFooter from '~/components/Modal/Footer';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import StreamingThoughtContent from '~/components/StreamingThoughtContent';
import { useViewContext } from '~/contexts';
import { useAgentScreenState } from '~/helpers/websiteAgentScreenState';
import PixelIcon from '../Quest/PixelIcon';
import {
  BLUE,
  GOLD,
  INK,
  PARCHMENT,
  PIXEL_FONT,
  button,
  frame
} from '../Quest/pixelUi';
import useChallengeReviews from './useChallengeReviews';
import type { SavedChallengeReview } from './challengeReviews';
import QuestQuestionReview, { type QuestPresentation } from './QuestQuestionReview';
import ReportQuestionButton from './ReportQuestionButton';

export default function ChallengeModal({
  isOpen,
  onClose,
  questionId,
  questionText,
  presentation,
  savedReview,
  questKind,
  questCounter = false,
  questRef,
  returnLabel = 'Back to review',
  continueLabel,
  onContinue
}: {
  isOpen: boolean;
  onClose: () => void;
  questionId: number;
  questionText?: string;
  // the question as Quest showed it, to lay it out with its choices
  presentation?: QuestPresentation;
  savedReview?: SavedChallengeReview | null;
  questKind?: 'stop' | 'fort' | 'castle' | 'nemesis';
  questCounter?: boolean;
  // where Quest asked it, so the review sees the question as the learner did
  questRef?: { runId: number; position: number };
  returnLabel?: string;
  continueLabel?: string;
  onContinue?: () => void;
}) {
  const aiUnavailable = useViewContext((v) => v.state.aiFeaturesDisabled);
  const { reviews, startReview } = useChallengeReviews();
  const review = reviews[questionId];
  const pending = review?.status === 'pending';
  const completed = review?.status === 'complete' ? review.result : null;
  const previous = !completed
    ? savedReview || (review?.status === 'error' ? review.savedReview : null)
    : null;
  const reviewed = completed || previous;
  const outcome = completed
    ? completed.justified
      ? 'accepted'
      : 'rejected'
    : previous?.outcome;
  const failure = review?.status === 'error' ? review : null;
  const quest = !!questKind;
  const titleId = useId();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const title = reviewed
    ? outcome === 'accepted'
      ? previous
        ? 'This question was fixed'
        : 'Good catch!'
      : outcome === 'rejected'
        ? 'The answer checks out'
        : 'Already reviewed'
    : pending
      ? 'Checking the question…'
      : failure?.rewritten
        ? 'Question reworded'
        : failure
          ? 'No review result yet'
          : aiUnavailable
            ? 'Review unavailable'
            : 'Think this question is wrong?';

  useAgentScreenState(
    'grammarblesChallenge',
    isOpen
      ? {
          questionId,
          aiUnavailable: !!aiUnavailable,
          challenging: pending,
          accepted: !!completed?.justified,
          outcome: reviewed ? outcome || 'reviewed' : review?.status || 'ready',
          explanation: reviewed?.explanation?.slice(0, 1000) || null,
          error: failure?.message.slice(0, 500) || null
        }
      : null
  );

  const primaryLabel = reviewed
    ? continueLabel || returnLabel
    : pending || aiUnavailable || (failure && !failure.canRetry)
      ? returnLabel
      : failure
        ? 'Try review again'
        : 'Start review';
  const primaryAction = reviewed
    ? onContinue || onClose
    : pending || aiUnavailable || (failure && !failure.canRetry)
      ? onClose
      : () => {
          void startReview(questionId, questRef);
        };

  return (
    <Modal
      modalKey="ChallengeModal"
      isOpen={isOpen}
      onClose={onClose}
      hasHeader={false}
      showCloseButton={false}
      className={quest ? questModalCls : modalCls}
      bodyPadding={0}
      aria-labelledby={titleId}
      xpActivity
      size="md"
    >
      <div className={contentCls}>
        <div className={headingCls}>
          <div>
            <div className={quest ? questEyebrowCls : eyebrowCls}>
              {quest ? 'QUEST · QUESTION REVIEW' : 'QUESTION REVIEW'}
            </div>
            <h2 id={titleId} className={titleCls}>
              {title}
            </h2>
          </div>
          <button
            className={closeCls}
            aria-label={returnLabel}
            onClick={onClose}
          >
            ×
          </button>
        </div>
        {presentation ? (
          <div className={questionCls}>
            <QuestQuestionReview question={presentation} />
          </div>
        ) : questionText ? (
          <p className={questionCls}>{questionText}</p>
        ) : null}
        <div aria-live="polite" aria-atomic="true">
          {reviewed ? (
            <>
              <div className={outcomeCls}>
                <PixelIcon
                  name={outcome === 'accepted' ? 'flag' : 'check'}
                  scale={3}
                />
                <p>
                  {outcome === 'accepted'
                    ? previous
                      ? 'Someone challenged it, and it had a problem. It’s fixed now.'
                      : 'You were right: this question had a problem. Thanks for helping fix it.'
                    : outcome === 'rejected'
                      ? previous
                        ? 'Someone challenged it, and the answer turned out to be right.'
                        : 'The question and its answer are right.'
                      : 'This question has already been checked.'}
                </p>
              </div>
              {completed?.justified &&
              typeof completed.newBalance === 'number' ? (
                <div className={rewardCls}>
                  <PixelIcon name="coin" scale={3} /> 50,000 Coins earned
                </div>
              ) : null}
              {reviewed.changes?.length || reviewed.fixNotes?.length ? (
                <div className={explanationCls}>
                  <h3>What changed</h3>
                  {reviewed.changes?.map((change, i) => (
                    <div key={i} className={changeCls}>
                      <small>{change.label}</small>
                      <div>
                        <del>{change.before}</del>
                        <span>
                          <span aria-hidden="true">→</span>{' '}
                          <ins>{change.after}</ins>
                        </span>
                      </div>
                    </div>
                  ))}
                  {reviewed.fixNotes?.map((note, i) => (
                    <p key={i}>{note}</p>
                  ))}
                </div>
              ) : null}
              <div className={explanationCls}>
                <h3>{previous ? 'Why this answer is right' : 'Reviewer’s reply'}</h3>
                <p>
                  {reviewed.explanation ||
                    'No explanation was saved for this earlier review.'}
                </p>
              </div>
              {previous && (
                <p className={smallCls}>
                  Each question can be challenged once.
                </p>
              )}
              {completed?.justified && questKind && (
                <p className={nextStepCls}>
                  {completed.questMissForgiven !== true
                    ? 'The question has been corrected. Check your saved Review for any changes to your result.'
                    : questKind === 'stop'
                    ? 'In practice, an accepted challenge forgives the miss. Keep going with the corrected question.'
                    : questKind === 'fort' || questKind === 'castle'
                      ? questCounter
                        ? 'This counter is forgiven. You also have a free rematch with full rewards.'
                        : 'This hit is forgiven and no longer counts against your grade. You also have a free rematch with full rewards.'
                      : completed.questScheduleReviewPending
                        ? 'This Ghost question is forgiven. Its earlier review schedule still needs review.'
                        : 'This Ghost question is forgiven and won’t count against your result.'}
                </p>
              )}
            </>
          ) : pending ? (
            <>
              <div className={outcomeCls}>
                <PixelIcon name="flag" scale={3} />
                <div>
                  <b>Your review is in progress</b>
                  <p>
                    The AI is checking the original question format, its options and every valid answer. This
                    can take a few minutes.
                  </p>
                </div>
              </div>
              <p>
                You can go back while it works. Open <b>View progress</b> on
                this question to return here. Closing this panel won’t cancel
                the review.
              </p>
              <p className={smallCls}>
                Keep Grammarbles open so the result can reach you.
              </p>
            </>
          ) : failure?.rewritten ? (
            // nothing ran and nothing was charged: the reply says why
            <p role="alert">{failure.message}</p>
          ) : failure ? (
            <>
              <p role="alert" className={errorCls}>
                {failure.message}
              </p>
              <p>
                We haven’t received a completed review. If the connection
                dropped, it may still be running.
              </p>
              <div className={energyCls}>
                <b>About AI Energy</b>
                <p>
                  AI Energy may already have been used.{' '}
                  {failure.canRetry
                    ? 'Trying again can use more Energy.'
                    : 'Go back and check the question again later.'}
                </p>
              </div>
            </>
          ) : aiUnavailable ? (
            <AIDisabledNotice title="Question review unavailable" />
          ) : (
            <>
              <p>
                Challenge it if you think the question or marked answer needs
                fixing. The AI will check all four choices.
              </p>
              <div className={energyCls}>
                <b>Uses AI Energy</b>
                <p>
                  The review uses Energy even if the answer is correct. The
                  amount depends on how much checking is needed.
                </p>
              </div>
              <div className={rewardCls}>
                <PixelIcon name="coin" scale={3} />
                <span>
                  If a problem is found and fixed, you earn <b>50,000 Coins</b>.
                </span>
              </div>
              <p className={smallCls}>
                This is optional. You can keep playing without challenging.
              </p>
            </>
          )}
        </div>
        {pending && review.status === 'pending' && review.thought && (
          <details className={thoughtCls}>
            <summary>See the review in progress</summary>
            <StreamingThoughtContent
              thoughtContent={review.thought}
              scrollRef={scrollRef}
              isThinkingHard
              label="Reviewing…"
            />
          </details>
        )}
        {questRef && !pending && (
          <div className={smallCls}>
            <p>If this still seems faulty, send Mikey the question and your note.</p>
            <ReportQuestionButton
              quest={quest}
              target={{ questionId, questionText, ...questRef }}
            />
          </div>
        )}
      </div>
      <ModalFooter className={quest ? questFooterCls : footerCls}>
        {!pending &&
          !aiUnavailable &&
          !(failure && !failure.canRetry) &&
          (!completed || onContinue) &&
          (quest ? (
            <button className={secondaryCls} onClick={onClose}>
              {returnLabel}
            </button>
          ) : (
            <GameCTAButton variant="neutral" size="sm" onClick={onClose}>
              {returnLabel}
            </GameCTAButton>
          ))}
        {quest ? (
          <button className={primaryCls} onClick={primaryAction}>
            {primaryLabel}
          </button>
        ) : (
          <GameCTAButton
            variant={completed ? 'success' : 'magenta'}
            size="sm"
            onClick={primaryAction}
          >
            {primaryLabel}
          </GameCTAButton>
        )}
      </ModalFooter>
    </Modal>
  );
}

const modalCls = css`
  width: min(
    60rem,
    calc(100vw - 2rem - env(safe-area-inset-left) - env(safe-area-inset-right))
  );
  max-width: 100%;
  min-height: 0;
  /* Respect both the browser bars and the shared modal's keyboard inset. */
  max-height: min(calc(100% - 2rem), calc(100vh - 2rem));
  max-height: min(
    calc(100% - 2rem),
    calc(100dvh - 2rem - env(safe-area-inset-top) - env(safe-area-inset-bottom))
  );
`;
const questModalCls = css`
  ${modalCls}
  ${frame(PARCHMENT, 3)}
  color: ${INK};
  border-radius: 0;
`;
const contentCls = css`
  width: 100%;
  min-width: 0;
  padding: min(1.8rem, 24px);
  font-size: 1.5rem;
  line-height: 1.55;
  overflow-wrap: anywhere;
  p {
    margin: 0.7rem 0;
  }
  @media (max-width: 480px) {
    padding: min(1.2rem, 16px);
  }
`;
const headingCls = css`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: min(1rem, 12px);
  > div {
    min-width: 0;
  }
`;
const eyebrowCls = css`
  font-size: 1.1rem;
  font-weight: 800;
  color: #68502c;
`;
const questEyebrowCls = css`
  ${eyebrowCls}
  font-family: ${PIXEL_FONT};
  font-size: 1rem;
  line-height: 1.8;
`;
const titleCls = css`
  font-size: 2.2rem;
  line-height: 1.3;
  margin: 0.7rem 0 1.2rem;
`;
const closeCls = css`
  flex: none;
  width: 44px;
  height: 44px;
  border: 2px solid #b59a64;
  background: transparent;
  color: #513d23;
  font-size: calc(24 * var(--px));
  cursor: pointer;
`;
const questionCls = css`
  margin: 0 0 1.4rem;
  padding: 1rem 1.2rem;
  background: rgba(255, 255, 255, 0.42);
  font-weight: 700;
  line-height: 1.5;
  /* Single words sit two across, as in the game. */
  [data-question-format='blank'] ol {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.6rem 2.6rem;
    li {
      margin: 0;
      font-weight: 500;
    }
  }
`;
const energyCls = css`
  padding: 1.1rem 1.3rem;
  margin: 1.3rem 0;
  border: 2px solid #bb9550;
  background: #fff2ce;
  color: #573f17;
  p {
    margin-bottom: 0;
  }
`;
const rewardCls = css`
  display: flex;
  align-items: center;
  gap: 1rem;
  margin: 1.4rem 0;
  font-size: 1.5rem;
  color: #654307;
`;
const smallCls = css`
  font-size: 1.3rem;
  color: #665438;
`;
const outcomeCls = css`
  display: flex;
  align-items: flex-start;
  gap: 1.2rem;
  margin: 1.4rem 0 0.6rem;
  img {
    margin-top: 0.4rem;
  }
  > p {
    margin: 0;
    font-weight: 700;
  }
`;
const changeCls = css`
  margin-top: 0.9rem;
  small {
    display: block;
    font-size: 1.2rem;
    font-weight: 700;
    color: #665438;
  }
  > div {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.2rem 0.8rem;
  }
  del {
    color: #665438;
  }
  ins {
    font-weight: 700;
    text-decoration: none;
  }
`;
const explanationCls = css`
  padding: 1.2rem;
  margin-top: 1.4rem;
  border: 1px solid #c5ac7a;
  background: rgba(255, 255, 255, 0.5);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  h3 {
    font-size: 1.4rem;
    margin: 0;
  }
`;
const nextStepCls = css`
  font-weight: 700;
  color: #31553b;
`;
const errorCls = css`
  font-weight: 700;
  color: #8e233d;
`;
const thoughtCls = css`
  margin-top: 1.2rem;
  summary {
    cursor: pointer;
    padding: 1rem 0;
  }
`;
const footerCls = css`
  padding: min(1.2rem, 16px);
  gap: min(1rem, 12px);
  > button {
    min-width: 0;
    max-width: 100%;
    white-space: normal;
  }
`;
const questFooterCls = css`
  ${footerCls}
  background: #ead5a7;
  border-top: 2px solid #cfb271;
  border-radius: 0 !important;
  flex-wrap: wrap;
  align-items: stretch;
  > button {
    flex: 1 1 12rem;
    font-size: 1.1rem;
    overflow-wrap: anywhere;
  }
`;
const primaryCls = css`
  ${button(GOLD, '#8a5200')}
  min-height: 48px;
  margin-bottom: 4px;
  padding: min(0.7rem, 10px) min(1.1rem, 14px);
`;
const secondaryCls = css`
  ${button(BLUE, '#2a5fb0', '#ffffff')}
  min-height: 48px;
  margin-bottom: 4px;
  padding: min(0.7rem, 10px) min(1.1rem, 14px);
`;
