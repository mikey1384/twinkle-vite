import React, { useState } from 'react';
import { css } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import { useAppContext, useKeyContext } from '~/contexts';
import { parseMessageSettings } from '~/containers/Chat/Message/MessageBody/messageSettings';
import type { ProjectChannelMessage } from './types';

type Suggestion = NonNullable<ProjectChannelMessage['branchSuggestion']>;

export function readTeamSuggestion(msg: {
  rootType?: string;
  settings?: unknown;
  branchSuggestion?: Suggestion | null;
}) {
  if (msg.branchSuggestion) return msg.branchSuggestion;
  if (msg.rootType !== 'buildTeamBranchSuggestion') return null;
  return parseMessageSettings(msg.settings).buildTeamBranchSuggestion as
    Suggestion | undefined;
}

export default function TeamBranchSuggestion({
  suggestion,
  messageId,
  isFounder,
  busy
}: {
  suggestion: Suggestion;
  messageId: number;
  isFounder: boolean;
  busy: boolean;
}) {
  const { rootBuildId, ownerUserId, branchBuildId, status } = suggestion;
  const viewer = useKeyContext((v) => v.myState.userId);
  const ask = useAppContext(
    (v) => v.requestHelpers.askLumineOnProjectChannelMessage
  );
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const [review, setReview] = useState('');
  const [error, setError] = useState('');
  const canReview =
    isFounder && Number(viewer) === Number(ownerUserId) && status === 'open';

  return (
    <div className={cardClass}>
      <strong>
        Suggested changes
        {status === 'declined'
          ? ' · Declined'
          : status === 'closed'
            ? ' · Closed'
            : ''}
      </strong>
      {canReview && (
        <>
          <div>
            <button
              type="button"
              disabled={busy || pending}
              onClick={reviewBranch}
            >
              {pending ? 'Reviewing…' : '✦ Ask Lumine'}
            </button>
            <button
              type="button"
              onClick={() =>
                navigate(`/build/${rootBuildId}`, {
                  state: {
                    openVersionsPanel: true,
                    contributionBuildId: branchBuildId
                  }
                })
              }
            >
              View changes
            </button>
          </div>
          <small>
            Built-in Lumine reviews the changes privately for you using AI
            Energy.
          </small>
          {error && <div role="alert">{error}</div>}
          {review && (
            <div role="status">
              <strong>Only you can see this review</strong>
              <p>{review}</p>
            </div>
          )}
        </>
      )}
    </div>
  );

  async function reviewBranch() {
    if (!canReview || pending || busy) return;
    setPending(true);
    setError('');
    setReview('');
    try {
      const result = await ask({
        buildId: rootBuildId,
        messageId,
        targetRunner: 'builtin',
        branchReview: true
      });
      const reply = result?.branchReview;
      if (
        Number(reply?.branchBuildId) !== Number(branchBuildId) ||
        !reply?.summary?.trim()
      ) {
        throw new Error(
          'Could not review this suggestion. Check the latest changes.'
        );
      }
      setReview(reply.summary);
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Could not review this suggestion.'
      );
    } finally {
      setPending(false);
    }
  }
}

const cardClass = css`
  margin-top: 0.5rem;
  padding: 0.8rem 1rem;
  color: #243566;
  border: 1px solid #bfd5fa;
  background: #f3f7ff;
  border-radius: 1rem;
  overflow-wrap: anywhere;
  button {
    cursor: pointer;
    border: 1px solid #b8c9e8;
    border-radius: 0.8rem;
    padding: 0.5rem 0.9rem;
    margin: 0.5rem 0.5rem 0.5rem 0;
    color: #255293;
    background: white;
    font-weight: 800;
    &:first-child {
      color: white;
      background: #4654c4;
    }
    &:disabled {
      opacity: 0.55;
      cursor: wait;
    }
  }
  small {
    display: block;
  }
  [role] {
    margin-top: 0.75rem;
  }
  [role='alert'] {
    color: #ab2121;
  }
  p {
    white-space: pre-wrap;
    margin: 0.5rem 0;
  }
`;
