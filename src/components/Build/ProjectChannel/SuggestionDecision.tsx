import React, { Suspense, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import { useAppContext } from '~/contexts';
import { lazyWithRetry } from '~/helpers/lazyImportHelpers';
import SuggestionDecisionView, {
  type SuggestionAnswer,
  type SuggestionProject
} from './SuggestionDecisionView';
import type { ProjectChannelMessage } from './types';

// It mounts a whole app preview; keep it out of the chat until it's opened.
const SuggestionPlayModal = lazyWithRetry(
  () => import('~/containers/Build/SuggestionPlayModal')
);

// The card's own requests. Everything it shows comes back on the card from the
// server, so nothing here pretends a press worked: it looks again after each.
export default function SuggestionDecision({
  suggestion,
  project,
  title,
  messageId,
  isCreator,
  viewerUserId,
  onRefresh
}: {
  suggestion: NonNullable<ProjectChannelMessage['branchSuggestion']>;
  project?: SuggestionProject;
  title?: React.ReactNode;
  messageId: number;
  isCreator: boolean;
  viewerUserId: number;
  onRefresh: () => Promise<void>;
}) {
  const accept = useAppContext((v) => v.requestHelpers.acceptBuildSuggestion);
  const decline = useAppContext(
    (v) => v.requestHelpers.declineBuildOwnerSuggestion
  );
  const navigate = useNavigate();
  const [busy, setBusy] = useState('');
  const sending = useRef(false);
  const [error, setError] = useState('');
  const [playing, setPlaying] = useState(false);
  const ids = {
    buildId: suggestion.rootBuildId,
    contributionBuildId: suggestion.branchBuildId,
    suggestionMessageId: messageId
  };

  return (
    <div className={title ? undefined : wrapClass}>
      <SuggestionDecisionView
        suggestion={suggestion}
        project={project}
        title={title}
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
    if (sending.current) return;
    sending.current = true;
    setBusy(name);
    setError('');
    try {
      const result = await request();
      if (!result?.success) setError(result?.error || 'That didn’t work. Try again.');
    } catch (err: any) {
      setError(err?.message || 'That didn’t work. Try again.');
    } finally {
      // Still busy until the card shows what the press did.
      await onRefresh();
      sending.current = false;
      setBusy('');
    }
  }
}

const wrapClass = css`
  margin-top: 0.8rem;
`;
