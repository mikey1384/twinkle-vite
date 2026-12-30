import React, { useState } from 'react';
import { css } from '@emotion/css';
import BuildMessageCard, { BuildMessageCardChip } from '../BuildMessageCard';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import ErrorBoundary from '~/components/ErrorBoundary';
import Icon from '~/components/Icon';
import Textarea from '~/components/Texts/Textarea';
import { useAppContext } from '~/contexts';

// A parent replied to the email about an under-14 sign-up
// (twinkle-api controllers/user/services/guardianReplies.ts). An agent read it
// and the server checked it; Mikey decides here.
type Answer = 'approve' | 'answer' | 'decline' | 'wait';

export interface ParentReply {
  childFirstName: string;
  requestId: number;
  childAge: number;
  guardianEmail: string;
  askedAt: number;
  receivedAt: number;
  text: string;
  english: string;
  checks: { ok: boolean; text: string }[];
  suggestion: Answer;
  canApprove: boolean;
  canDecline: boolean;
  draft: string;
  draftEnglish: string;
  answer: Answer | '';
  emailSentAt: number | null;
}

const BUTTONS: Record<Answer, { label: string; icon?: string }> = {
  approve: { label: 'Approve', icon: 'check' },
  answer: { label: 'Send this answer', icon: 'paper-plane' },
  decline: { label: 'Close the request', icon: 'times' },
  wait: { label: 'Not yet' }
};

const SUGGESTIONS: Record<Answer, string> = {
  approve: 'Suggestion: approve. The child can finish signing up, and the parent gets an email saying how.',
  answer: 'Suggestion: answer them. The request stays open.',
  decline: 'Suggestion: close the request. No account is made, and no email goes out.',
  wait: 'Suggestion: wait. Something above needs a closer look.'
};

const ANSWERS: Record<Answer, { icon: string; text: string; muted?: boolean }> =
  {
    approve: { icon: 'check', text: 'Approved' },
    answer: { icon: 'check', text: 'Answered' },
    decline: { icon: 'times', text: 'Closed', muted: true },
    wait: { icon: 'clock', text: 'Not yet', muted: true }
  };

export default function ParentReplyCard({
  reply,
  requestId,
  status,
  onAnswered
}: {
  reply: ParentReply;
  requestId: number;
  status: string;
  onAnswered: (status: string) => void;
}) {
  const answerParentReply = useAppContext(
    (v) => v.requestHelpers.answerParentReply
  );
  const [submitting, setSubmitting] = useState<Answer | 'undo' | null>(null);
  const [draft, setDraft] = useState(reply.draft);
  const [failed, setFailed] = useState('');
  const waiting = status === 'pending';
  // settled without an answer: the parent sent the same yes twice
  const answered = waiting
    ? null
    : reply.answer
      ? ANSWERS[reply.answer]
      : { icon: 'check', text: 'Same yes, already handled', muted: true };
  const showDraft = waiting && !!reply.draft;
  const shown = answered || { icon: 'clock', text: 'Waiting for you' };

  return (
    <ErrorBoundary componentPath="Chat/Message/ApprovalRequest/ParentReplyCard">
      <BuildMessageCard
        bannerIcon="envelope"
        bannerText="Parent’s reply"
        title={`A parent answered for ${reply.childFirstName}`}
        chips={
          <BuildMessageCardChip icon={shown.icon} muted={answered?.muted}>
            {shown.text}
          </BuildMessageCardChip>
        }
        actions={renderActions()}
      >
        <div className={bodyClass}>
          <p>
            Request {reply.requestId} · {reply.childAge} years old
            <br />
            Asked {when(reply.askedAt)}, answered {when(reply.receivedAt)}
          </p>
          <blockquote>
            {reply.text || '(They sent an empty reply.)'}
            {reply.english ? <span>{reply.english}</span> : null}
          </blockquote>
          <ul>
            {reply.checks.map((check, index) => (
              <li key={index}>
                <Icon
                  icon={check.ok ? 'check' : 'exclamation-triangle'}
                  style={{
                    color: check.ok
                      ? 'var(--tw-success, #15803d)'
                      : 'var(--tw-warning, #b45309)'
                  }}
                />
                <span>{check.text}</span>
              </li>
            ))}
          </ul>
          {showDraft ? (
            <div>
              <p>Answer to {reply.guardianEmail}</p>
              <Textarea
                aria-label="Answer to the parent"
                minRows={3}
                maxRows={12}
                value={draft}
                disabled={!!submitting}
                onChange={(event) => setDraft(event.target.value)}
              />
              {reply.draftEnglish ? (
                <p>In English: {reply.draftEnglish}</p>
              ) : null}
            </div>
          ) : null}
          {waiting ? <strong>{SUGGESTIONS[reply.suggestion]}</strong> : null}
          {!waiting && ['approve', 'answer'].includes(reply.answer) ? (
            <p>
              {reply.emailSentAt
                ? `The parent was emailed ${when(reply.emailSentAt)}.`
                : 'The email to the parent hasn’t gone out yet. It’s tried again every minute.'}
            </p>
          ) : null}
          {failed ? <p role="alert">{failed}</p> : null}
        </div>
      </BuildMessageCard>
    </ErrorBoundary>
  );

  function renderActions() {
    if (!waiting) {
      return reply.answer === 'wait' ? (
        <GameCTAButton
          variant="neutral"
          size="md"
          icon="undo"
          loading={submitting === 'undo'}
          disabled={!!submitting}
          onClick={() => handleAnswer(null)}
        >
          Undo
        </GameCTAButton>
      ) : null;
    }
    const possible: Answer[] = [
      ...(reply.canApprove ? (['approve'] as const) : []),
      ...(showDraft ? (['answer'] as const) : []),
      // only offered when they said no
      ...(reply.canDecline && reply.suggestion === 'decline'
        ? (['decline'] as const)
        : []),
      'wait'
    ];
    // the suggested one comes first
    possible.sort(
      (a, b) => Number(b === reply.suggestion) - Number(a === reply.suggestion)
    );
    return possible.map((answer) => {
      const suggested = answer === reply.suggestion && answer !== 'wait';
      return (
        <GameCTAButton
          key={answer}
          variant={suggested ? 'success' : 'neutral'}
          size="md"
          icon={BUTTONS[answer].icon}
          shiny={suggested}
          loading={submitting === answer}
          disabled={!!submitting || (answer === 'answer' && !draft.trim())}
          onClick={() => handleAnswer(answer)}
        >
          {BUTTONS[answer].label}
        </GameCTAButton>
      );
    });
  }

  async function handleAnswer(answer: Answer | null) {
    setSubmitting(answer || 'undo');
    setFailed('');
    try {
      onAnswered(
        await answerParentReply({
          itemId: requestId,
          answer,
          ...(answer === 'answer' ? { text: draft } : {})
        })
      );
    } catch (error: any) {
      console.error('Could not answer the parent’s reply:', error);
      setFailed(
        error?.response?.data?.error || 'That didn’t go through. Try again.'
      );
    } finally {
      setSubmitting(null);
    }
  }
}

export function when(seconds: number) {
  return new Date(seconds * 1000).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
}

export const bodyClass = css`
  display: flex;
  flex-direction: column;
  gap: calc(12 * var(--px));
  width: 100%;
  text-align: left;
  font-size: 1.5rem;
  line-height: 1.5;
  color: var(--tw-ink, #0f172a);
  p {
    margin: 0;
    font-size: 1.4rem;
    color: var(--tw-muted, #64748b);
    overflow-wrap: anywhere;
  }
  blockquote {
    margin: 0;
    padding: calc(12 * var(--px)) calc(14 * var(--px));
    border-radius: calc(12 * var(--px));
    background: var(--tw-surface-muted, #f1f5f9);
    font-weight: 700;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    > span {
      display: block;
      margin-top: calc(4 * var(--px));
      font-weight: 400;
    }
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    grid-template-columns: calc(22 * var(--px)) minmax(0, 1fr);
    align-items: baseline;
    padding: calc(3 * var(--px)) 0;
  }
  > div > p {
    margin-bottom: calc(6 * var(--px));
  }
  > div > p:last-child {
    margin: calc(6 * var(--px)) 0 0;
  }
  p[role='alert'] {
    color: var(--tw-danger, #b91c1c);
  }
`;
