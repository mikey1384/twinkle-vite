import React, { useState } from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { useAppContext, useKeyContext } from '~/contexts';
import { reportFeatureHealth } from '~/helpers/featureHealthBeacon';
import { formatShortUtcDateKey } from './helpers';

export interface NewspaperPollData {
  editionId: number;
  dayIndex: number;
  dateKey: string;
  question: string;
  isCustom: boolean;
  options: Array<{ index: number; label: string; votes: number; pct: number }>;
  totalVotes: number;
  viewerChoiceIndex: number | null;
  canEditPoll: boolean;
  yesterday: {
    dayIndex: number;
    dateKey: string;
    question: string;
    options: Array<{ index: number; label: string; votes: number; pct: number }>;
    totalVotes: number;
  } | null;
}

const cardClass = css`
  border-radius: 14px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, #ffffff);
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.04);
  padding: 20px 22px;
  display: flex;
  flex-direction: column;
  gap: 14px;
`;

const kickerRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
`;

const kickerClass = css`
  font-size: 11.5px;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--tw-accent-ink, #1d4ed8);
`;

const sourceNoteClass = css`
  font-size: 12px;
  color: #64748b;
`;

const questionClass = css`
  margin: 0;
  font-size: 18px;
  font-weight: 800;
  color: #0f172a;
  line-height: 1.3;
`;

const optionBtnClass = css`
  width: 100%;
  text-align: left;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 14px;
  border-radius: 9px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, #ffffff);
  color: #0f172a;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.14s ease, background-color 0.14s ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      border-color: var(--tw-accent-border, #bfdbfe);
      background: var(--tw-accent-tint, #eff6ff);
    }
  }
  &:disabled {
    opacity: 0.65;
    cursor: not-allowed;
  }
`;

const optionMarkClass = css`
  width: 24px;
  height: 24px;
  border-radius: 6px;
  background: var(--tw-accent-tint, #eff6ff);
  color: var(--tw-accent-ink, #1d4ed8);
  font-size: 12px;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
`;

const resultRowClass = css`
  position: relative;
  overflow: hidden;
  border-radius: 9px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, #ffffff);
  padding: 10px 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
`;

const resultBarClass = css`
  position: absolute;
  top: 0;
  left: 0;
  bottom: 0;
  background: #f1f5f9;
  z-index: 0;
  transition: width 0.25s ease;
`;

const resultMineBarClass = css`
  background: var(--tw-accent-tint, #dbeafe);
`;

const resultLabelClass = css`
  position: relative;
  z-index: 1;
  font-size: 13.5px;
  font-weight: 600;
  color: #0f172a;
`;

const resultPctClass = css`
  position: relative;
  z-index: 1;
  font-size: 13px;
  font-weight: 800;
  color: #1e293b;
  white-space: nowrap;
`;

const statusRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12.5px;
  color: #64748b;
`;

const linkButtonClass = css`
  background: none;
  border: none;
  padding: 0;
  color: var(--tw-accent-ink, #1d4ed8);
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
`;

const yesterdayBoxClass = css`
  margin-top: 6px;
  padding-top: 14px;
  border-top: 1px solid var(--tw-line, #e2e8f0);
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const ownerDeskClass = css`
  margin-top: 6px;
  padding: 14px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

export default function DailyPollCard({
  poll,
  isToday,
  onPollChange
}: {
  poll: NewspaperPollData | null;
  isToday: boolean;
  onPollChange: (nextPoll: NewspaperPollData) => void;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const voteNewspaperPoll = useAppContext(
    (v) => v.requestHelpers.voteNewspaperPoll
  );
  const setNewspaperPollQuestion = useAppContext(
    (v) => v.requestHelpers.setNewspaperPollQuestion
  );

  const [changingVote, setChangingVote] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [ownerOpen, setOwnerOpen] = useState(false);
  const [draftQuestion, setDraftQuestion] = useState('');
  const [draftOptions, setDraftOptions] = useState('');
  const [ownerStatus, setOwnerStatus] = useState('');

  if (!poll || (poll.options.length < 2 && !poll.canEditPoll && !poll.yesterday)) {
    return null;
  }

  const hasVoted = poll.viewerChoiceIndex !== null;
  const canVote = Boolean(userId && poll.options.length >= 2);
  const showResults = (!canVote || hasVoted) && !changingVote;

  async function handleVote(optionIndex: number) {
    if (!poll || busy || !canVote) return;
    setBusy(true);
    setErrorText('');
    try {
      const res = await voteNewspaperPoll({
        dayIndex: poll.dayIndex,
        optionIndex,
        includeYesterday: isToday
      });
      if (res?.poll) {
        onPollChange(res.poll);
        setChangingVote(false);
        reportFeatureHealth({
          feature: 'explore_engagement',
          outcome: 'newspaper_action',
          detail: 'poll_vote',
          attemptKey: `poll:${poll.dayIndex}:${optionIndex}`
        });
      }
    } catch {
      setErrorText('That vote could not be saved. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveOwnerQuestion(e: React.FormEvent) {
    e.preventDefault();
    if (!poll || busy) return;
    const question = draftQuestion.trim();
    const options = draftOptions
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 4);
    if (!question || options.length < 2) {
      setOwnerStatus('Write a question and at least two answers (one per line).');
      return;
    }
    setBusy(true);
    setOwnerStatus('');
    try {
      const res = await setNewspaperPollQuestion({
        dayIndex: poll.dayIndex,
        question,
        options,
        includeYesterday: isToday
      });
      if (res?.poll) {
        onPollChange(res.poll);
        setOwnerStatus('Today’s poll question is saved.');
        setOwnerOpen(false);
      }
    } catch (err: any) {
      setOwnerStatus(
        err?.response?.data?.error || 'The question could not be saved.'
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={cardClass} data-testid="newspaper-daily-poll">
      {poll.options.length >= 2 ? (
        <>
          <div className={kickerRowClass}>
            <span className={kickerClass}>
              {isToday
                ? 'Today’s Poll'
                : `Poll of ${formatShortUtcDateKey(poll.dateKey)}`}
            </span>
            <span className={sourceNoteClass}>
              {poll.isCustom ? 'Asked by the editor' : 'Picked from today’s stories'}
            </span>
          </div>

          <h3 className={questionClass}>{poll.question}</h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {poll.options.map((option) => {
              const isMine = poll.viewerChoiceIndex === option.index;
              if (showResults) {
                return (
                  <div
                    key={option.index}
                    className={resultRowClass}
                    style={
                      isMine
                        ? { borderColor: 'var(--tw-accent-border, #93c5fd)' }
                        : undefined
                    }
                    title={`${option.votes} ${option.votes === 1 ? 'vote' : 'votes'}`}
                  >
                    <div
                      className={`${resultBarClass} ${isMine ? resultMineBarClass : ''}`}
                      style={{ width: `${option.pct}%` }}
                      aria-hidden="true"
                    />
                    <span className={resultLabelClass}>
                      {option.label}
                      {isMine ? ' · your pick' : ''}
                    </span>
                    <span className={resultPctClass}>{option.pct}%</span>
                  </div>
                );
              }
              return (
                <button
                  key={option.index}
                  type="button"
                  className={optionBtnClass}
                  style={
                    isMine
                      ? { borderColor: 'var(--tw-accent, #418ceb)' }
                      : undefined
                  }
                  disabled={busy}
                  onClick={() => handleVote(option.index)}
                >
                  <span className={optionMarkClass}>
                    {String.fromCharCode(65 + option.index)}
                  </span>
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>

          <div className={statusRowClass}>
            <span>
              {errorText
                ? errorText
                : !userId
                  ? poll.totalVotes
                    ? `${poll.totalVotes} ${poll.totalVotes === 1 ? 'vote' : 'votes'} so far. Sign in to add yours.`
                    : 'Sign in to cast the first vote.'
                  : hasVoted
                    ? `${poll.totalVotes} ${poll.totalVotes === 1 ? 'vote' : 'votes'}. Results print again in tomorrow’s edition.`
                    : poll.totalVotes
                      ? `${poll.totalVotes} ${poll.totalVotes === 1 ? 'vote' : 'votes'} so far — yours is anonymous.`
                      : 'Be the first to vote — one vote per reader, anonymous.'}
            </span>
            <div style={{ display: 'inline-flex', gap: '12px' }}>
              {hasVoted && canVote && !changingVote ? (
                <button
                  type="button"
                  className={linkButtonClass}
                  onClick={() => setChangingVote(true)}
                >
                  Change my vote
                </button>
              ) : null}
              {changingVote ? (
                <button
                  type="button"
                  className={linkButtonClass}
                  onClick={() => setChangingVote(false)}
                >
                  Cancel
                </button>
              ) : null}
              {poll.canEditPoll ? (
                <button
                  type="button"
                  className={linkButtonClass}
                  onClick={() => {
                    if (!ownerOpen) {
                      setDraftQuestion(poll.question);
                      setDraftOptions(poll.options.map((o) => o.label).join('\n'));
                    }
                    setOwnerOpen((v) => !v);
                  }}
                >
                  <Icon icon="edit" /> Editor’s desk
                </button>
              ) : null}
            </div>
          </div>
        </>
      ) : poll.canEditPoll ? (
        <div className={kickerRowClass}>
          <span className={kickerClass}>Daily Poll</span>
          <button
            type="button"
            className={linkButtonClass}
            onClick={() => setOwnerOpen((v) => !v)}
          >
            <Icon icon="edit" /> Set custom poll question
          </button>
        </div>
      ) : null}

      {ownerOpen && poll.canEditPoll ? (
        <form className={ownerDeskClass} onSubmit={handleSaveOwnerQuestion}>
          <strong style={{ fontSize: '13.5px', color: '#0f172a' }}>
            Editor’s desk — customize today’s poll
          </strong>
          <input
            type="text"
            maxLength={160}
            value={draftQuestion}
            onChange={(e) => setDraftQuestion(e.target.value)}
            placeholder="Poll question..."
            style={{
              padding: '8px 10px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              fontSize: '13.5px'
            }}
          />
          <textarea
            rows={4}
            value={draftOptions}
            onChange={(e) => setDraftOptions(e.target.value)}
            placeholder="2 to 4 answers (one per line)..."
            style={{
              padding: '8px 10px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              fontSize: '13.5px',
              resize: 'vertical'
            }}
          />
          {ownerStatus ? (
            <div style={{ fontSize: '12.5px', color: '#475569' }}>
              {ownerStatus}
            </div>
          ) : null}
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="submit"
              disabled={busy}
              style={{
                height: '34px',
                padding: '0 14px',
                borderRadius: '8px',
                border: 'none',
                background: '#2563eb',
                color: '#fff',
                fontWeight: 700,
                fontSize: '13px',
                cursor: 'pointer'
              }}
            >
              {busy ? 'Saving…' : 'Save poll'}
            </button>
            <button
              type="button"
              onClick={() => setOwnerOpen(false)}
              style={{
                height: '34px',
                padding: '0 12px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: '#fff',
                color: '#334155',
                fontWeight: 600,
                fontSize: '13px',
                cursor: 'pointer'
              }}
            >
              Close
            </button>
          </div>
        </form>
      ) : null}

      {poll.yesterday && poll.yesterday.totalVotes > 0 ? (
        <div className={yesterdayBoxClass}>
          <div className={kickerRowClass}>
            <span className={kickerClass}>Yesterday’s Result</span>
            <span className={sourceNoteClass}>
              {poll.yesterday.totalVotes}{' '}
              {poll.yesterday.totalVotes === 1 ? 'reader' : 'readers'} voted on{' '}
              {formatShortUtcDateKey(poll.yesterday.dateKey)}
            </span>
          </div>
          <div style={{ fontSize: '14.5px', fontWeight: 700, color: '#1e293b' }}>
            {poll.yesterday.question}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {poll.yesterday.options.map((opt) => (
              <div key={opt.index} className={resultRowClass}>
                <div
                  className={resultBarClass}
                  style={{ width: `${opt.pct}%` }}
                  aria-hidden="true"
                />
                <span className={resultLabelClass}>{opt.label}</span>
                <span className={resultPctClass}>{opt.pct}%</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
