import React, { useState } from 'react';
import BuildMessageCard, { BuildMessageCardChip } from '../BuildMessageCard';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import ErrorBoundary from '~/components/ErrorBoundary';
import Textarea from '~/components/Texts/Textarea';
import { useAppContext } from '~/contexts';
import { birthdateFact, signupReasonFacts } from '~/helpers/approvalFacts';
import type { SignupReason } from '~/helpers/signupReason';
import { bodyClass, when } from './ParentReplyCard';
import ShownAppDetails, { type ShownApp } from './ShownAppDetails';

// An idea or feedback a parent sent from the parent page (twinkle-api
// controllers/user/services/parentFeedback.ts). What Mikey writes here shows on
// that parent's page. A grown-up outside the community sends the same card from
// their learning page, to say why they are here.
export interface ParentFeedback {
  from: string;
  kind: 'idea' | 'problem' | 'other' | 'parent' | 'teacher' | 'build' | 'app' | 'account';
  text: string;
  sentAt: number;
  answer: 'reply' | 'read' | 'letin' | '';
  reply: string;
  seenAt: number | null;
  byEmail?: boolean;
  // set when it came from a grown-up outside the community
  learner?: {
    username: string;
    joinedAt: number;
    level: string;
    birthday: string;
    signupReason: SignupReason | null;
  } | null;
  // someone who can't get into an account that has no email
  account?: {
    username: string;
    joinedAt: number;
    lastActive: number;
    branch: string;
  } | null;
  // the app they show with this note
  app?: ShownApp | null;
}

const LEVELS: Record<string, string> = {
  waiting: 'Waiting for your decision',
  learner: 'Learner',
  parent: 'Parent account',
  declined: 'Turned down',
  member: 'Member'
};

const LEARNER_TITLES: Record<string, string> = {
  parent: 'Says they’re a parent',
  teacher: 'Says they’re a teacher',
  build: 'Wants to build',
  app: 'Made an app to show you',
  other: 'Told us why they’re here'
};

// with the year: how old an account is helps tell whose it is
const day = (seconds: number) =>
  new Date(seconds * 1000).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });

const TITLES: Record<string, string> = {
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
  const [submitting, setSubmitting] = useState<'reply' | 'read' | 'letin' | null>(null);
  const [failed, setFailed] = useState('');
  const waiting = status === 'pending';
  const { learner, account } = feedback;

  return (
    <ErrorBoundary componentPath="Chat/Message/ApprovalRequest/ParentFeedbackCard">
      <BuildMessageCard
        bannerIcon="comment"
        bannerText={
          account
            ? 'Locked out'
            : learner
              ? 'Not in the community'
              : 'From a parent'
        }
        title={
          account
            ? `Can’t get into ${account.username}`
            : (learner ? LEARNER_TITLES : TITLES)[feedback.kind] || TITLES.other
        }
        chips={
          <BuildMessageCardChip icon={waiting ? 'clock' : 'check'} muted={!waiting}>
            {waiting ? 'New' : feedback.answer === 'letin' ? 'Let in' : feedback.answer === 'reply' ? 'Answered' : 'Read'}
          </BuildMessageCardChip>
        }
        actions={
          waiting ? (
            <>
              {account ? (
                <GameCTAButton
                  variant="success"
                  size="md"
                  icon="key"
                  loading={submitting === 'letin'}
                  disabled={!!submitting}
                  onClick={() => handleAnswer('letin')}
                >
                  Let them in
                </GameCTAButton>
              ) : null}
              <GameCTAButton
                variant={account ? 'neutral' : 'success'}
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
          {feedback.app ? (
            <ShownAppDetails app={feedback.app} requestId={requestId} />
          ) : null}
          {account ? (
            <p>
              Joined {day(account.joinedAt)}. Last here{' '}
              {day(account.lastActive)}.
              {account.branch ? ` Branch: ${account.branch}.` : ''}
            </p>
          ) : null}
          {learner ? (
            <div>
              {learnerFacts(learner).map(({ name, text }) => (
                <p key={name}>
                  {name}: {text}
                </p>
              ))}
            </div>
          ) : null}
          {waiting ? (
            <div>
              <Textarea
                aria-label={learner || account ? 'Answer to this person' : 'Answer to the parent'}
                placeholder="Write back (optional)"
                minRows={2}
                maxRows={12}
                maxLength={2000}
                value={reply}
                disabled={!!submitting}
                onChange={(event) => setReply(event.target.value)}
              />
              {account ? (
                <p>
                  Let them in saves this email on the account and sends it a
                  link to choose a new password. An answer goes to the same
                  email.
                </p>
              ) : <p>
                Your answer shows on their {learner ? 'learning' : 'parent'} page
                {feedback.byEmail ? ' and goes to them by email.' : '. They have no email with us.'}
              </p>}
            </div>
          ) : feedback.answer === 'reply' ? (
            <>
              <p>You answered:</p>
              <blockquote>{feedback.reply}</blockquote>
              {account ? null : <p>{feedback.seenAt ? `They opened it ${when(feedback.seenAt)}.` : 'They haven’t opened it yet.'}</p>}
            </>
          ) : null}
          {failed ? <p role="alert">{failed}</p> : null}
        </div>
      </BuildMessageCard>
    </ErrorBoundary>
  );

  async function handleAnswer(answer: 'reply' | 'read' | 'letin') {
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

// what we know, for deciding: only the first two are checked by us
function learnerFacts(learner: NonNullable<ParentFeedback['learner']>) {
  return [
    { name: 'Now', text: LEVELS[learner.level] || learner.level },
    ...(learner.joinedAt ? [{ name: 'Joined', text: when(learner.joinedAt) }] : []),
    ...(learner.birthday ? [birthdateFact(learner.birthday)] : []),
    ...signupReasonFacts(learner.signupReason).map(({ name, text }) => ({
      name: name === 'They say' ? 'When signing up' : name,
      text
    }))
  ];
}
