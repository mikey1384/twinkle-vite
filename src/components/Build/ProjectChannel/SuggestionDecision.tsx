import React, { Suspense, useState } from 'react';
import { css } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import { useAppContext } from '~/contexts';
import { lazyWithRetry } from '~/helpers/lazyImportHelpers';
import SuggestionDecisionView, {
  type SuggestionAnswer
} from './SuggestionDecisionView';
import type { ProjectChannelMessage } from './types';

// It mounts a whole app preview; keep it out of the chat until it's opened.
const SuggestionPlayModal = lazyWithRetry(
  () => import('~/containers/Build/SuggestionPlayModal')
);

// The card's own requests. Everything it shows comes back on the card from the
// server, so nothing here pretends a press worked.
export default function SuggestionDecision({
  suggestion,
  messageId,
  isCreator,
  viewerUserId
}: {
  suggestion: NonNullable<ProjectChannelMessage['branchSuggestion']>;
  messageId: number;
  isCreator: boolean;
  viewerUserId: number;
}) {
  const accept = useAppContext((v) => v.requestHelpers.acceptBuildSuggestion);
  const decline = useAppContext(
    (v) => v.requestHelpers.declineBuildOwnerSuggestion
  );
  const navigate = useNavigate();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [playing, setPlaying] = useState(false);
  const ids = {
    buildId: suggestion.rootBuildId,
    contributionBuildId: suggestion.branchBuildId,
    suggestionMessageId: messageId
  };

  return (
    <div className={wrapClass}>
      <SuggestionDecisionView
        suggestion={suggestion}
        isCreator={isCreator}
        viewerUserId={viewerUserId}
        busy={busy}
        error={error}
        onAccept={(answer: SuggestionAnswer) =>
          send('accept', () => accept({ ...ids, ...answer }))
        }
        onDecline={() => send('decline', () => decline(ids))}
        onPlay={() => setPlaying(true)}
        onPlayDraft={() => navigate(`/build/${suggestion.rootBuildId}`)}
      />
      {playing && (
        <Suspense fallback={null}>
          <SuggestionPlayModal
            rootBuildId={suggestion.rootBuildId}
            branchBuildId={suggestion.branchBuildId}
            messageId={messageId}
            onClose={() => setPlaying(false)}
          />
        </Suspense>
      )}
    </div>
  );

  async function send(name: string, request: () => Promise<any>) {
    if (busy) return;
    setBusy(name);
    setError('');
    try {
      const result = await request();
      if (!result?.success) setError(result?.error || 'That didn’t work. Try again.');
    } catch (err: any) {
      setError(err?.message || 'That didn’t work. Try again.');
    } finally {
      setBusy('');
    }
  }
}

const wrapClass = css`
  margin-top: 0.8rem;
`;
