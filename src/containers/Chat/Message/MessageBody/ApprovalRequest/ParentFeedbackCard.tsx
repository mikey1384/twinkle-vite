import React, { useState } from 'react';
import BuildMessageCard, { BuildMessageCardChip } from '../BuildMessageCard';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import ErrorBoundary from '~/components/ErrorBoundary';
import Textarea from '~/components/Texts/Textarea';
import { useAppContext } from '~/contexts';
import { bodyClass, when } from './ParentReplyCard';

// An idea or feedback a parent sent from the parent page (twinkle-api
// controllers/user/services/parentFeedback.ts). What Mikey writes here shows on
// that parent's page.
export interface ParentFeedback {
  from: string;
  kind: 'idea' | 'problem' | 'other';
  text: string;
  sentAt: number;
  answer: 'reply' | 'read' | '';
  reply: string;
  seenAt: number | null;
  byEmail?: boolean;
}

const TITLES = {
  idea: 'A parent has an idea',
  problem: 'A parent had a problem',
  other: 'A parent wrote to us'
};

export default function ParentFeedbackCard({
  feedback,
  requestId,
  status,
  onAnswered
}: {
  feedback: ParentFeedback;
  requestId: number;
  status: string;
  onAnswered: (status: string) => void;
}) {
  const answerParentFeedback = useAppContext((v) => v.requestHelpers.answerParentFeedback);
  const [reply, setReply] = useState('');
  const [submitting, setSubmitting] = useState<'reply' | 'read' | null>(null);
  const [failed, setFailed] = useState('');
  const waiting = status === 'pending';

  return (
    <ErrorBoundary componentPath="Chat/Message/ApprovalRequest/ParentFeedbackCard">
      <BuildMessageCard
        bannerIcon="comment"
        bannerText="From a parent"
        title={TITLES[feedback.kind]}
        chips={
          <BuildMessageCardChip icon={waiting ? 'clock' : 'check'} muted={!waiting}>
            {waiting ? 'New' : feedback.answer === 'reply' ? 'Answered' : 'Read'}
          </BuildMessageCardChip>
        }
        actions={
          waiting ? (
            <>
              <GameCTAButton
                variant="success"
                size="md"
                icon="paper-plane"
                loading={submitting === 'reply'}
                disabled={!!submitting || !reply.trim()}
                onClick={() => handleAnswer('reply')}
              >
                Send answer
              </GameCTAButton>
              <GameCTAButton
                variant="neutral"
                size="md"
                loading={submitting === 'read'}
                disabled={!!submitting}
                onClick={() => handleAnswer('read')}
              >
                Mark as read
              </GameCTAButton>
            </>
          ) : null
        }
      >
        <div className={bodyClass}>
          <p>
            {feedback.from} · {when(feedback.sentAt)}
          </p>
          <blockquote>{feedback.text}</blockquote>
          {waiting ? (
            <div>
              <Textarea
                aria-label="Answer to the parent"
                placeholder="Write back (optional)"
                minRows={2}
                maxRows={12}
                maxLength={2000}
                value={reply}
                disabled={!!submitting}
                onChange={(event) => setReply(event.target.value)}
              />
              <p>
                Your answer shows on their parent page
                {feedback.byEmail ? ' and goes to them by email.' : '. They have no email with us.'}
              </p>
            </div>
          ) : feedback.answer === 'reply' ? (
            <>
              <p>You answered:</p>
              <blockquote>{feedback.reply}</blockquote>
              <p>{feedback.seenAt ? `They opened it ${when(feedback.seenAt)}.` : 'They haven’t opened it yet.'}</p>
            </>
          ) : null}
          {failed ? <p role="alert">{failed}</p> : null}
        </div>
      </BuildMessageCard>
    </ErrorBoundary>
  );

  async function handleAnswer(answer: 'reply' | 'read') {
    setSubmitting(answer);
    setFailed('');
    try {
      onAnswered(await answerParentFeedback({ itemId: requestId, answer, ...(answer === 'reply' ? { text: reply } : {}) }));
    } catch (error: any) {
      console.error('Could not answer the parent’s message:', error);
      setFailed(error?.message || 'That didn’t go through. Try again.');
    } finally {
      setSubmitting(null);
    }
  }
}
