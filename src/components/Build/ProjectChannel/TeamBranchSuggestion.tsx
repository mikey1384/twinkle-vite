import React from 'react';
import { css } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import AskLumineSplitButton from './AskLumineSplitButton';
import SuggestionDecision from './SuggestionDecision';
import type { SuggestionProject } from './SuggestionDecisionView';
import useSuggestionCard from './useSuggestionCard';
import { projectActionTouchTarget } from './styles';
import type {
  AskLumineTargetOptions,
  ProjectChannelMessage,
  TeamBatteryOffersViewerPayload
} from './types';

type Suggestion = NonNullable<ProjectChannelMessage['branchSuggestion']>;

export { readTeamSuggestion } from './channelMessages';

export default function TeamBranchSuggestion({
  suggestion: suggestionFromChat,
  project,
  messageId,
  isFounder,
  viewerUserId = 0,
  batteryOffers,
  asking = false,
  running = false,
  testIdPrefix,
  onAskLumine
}: {
  suggestion: Suggestion;
  project?: SuggestionProject;
  messageId: number;
  isFounder: boolean;
  viewerUserId?: number;
  batteryOffers?: TeamBatteryOffersViewerPayload | null;
  asking?: boolean;
  running?: boolean;
  testIdPrefix?: string;
  onAskLumine?: (messageId: number, target?: AskLumineTargetOptions) => void;
}) {
  const { card: suggestion, refresh } = useSuggestionCard(
    suggestionFromChat,
    messageId
  );
  const { rootBuildId, ownerUserId, branchBuildId, status } = suggestion;
  const navigate = useNavigate();
  const isOpen = status === 'open';
  // While Lumine finishes an accepted one, nothing else should change it.
  const canReview =
    isFounder &&
    Number(viewerUserId) === Number(ownerUserId) &&
    isOpen &&
    suggestion.accept?.state !== 'working';
  const reply = isOpen ? suggestion.lumineReply : undefined;
  const note =
    reply === 'working'
      ? 'Lumine is replying in this chat.'
      : reply === 'answered'
        ? 'Lumine replied in this chat.'
        : canReview && onAskLumine
          ? 'Lumine replies here for the whole team, using AI Energy.'
          : '';
  const settled =
    status === 'declined'
      ? 'Declined'
      : status === 'closed' && suggestion.accept?.state !== 'accepted'
        ? 'Closed'
        : '';
  const title = (
    <div className={titleClass}>
      <strong>Suggested changes</strong>
      {settled && <span>{settled}</span>}
    </div>
  );

  return (
    <div className={cardClass}>
      {suggestion.canAccept || suggestion.accept ? (
        <SuggestionDecision
          suggestion={suggestion}
          project={project}
          title={title}
          messageId={messageId}
          isCreator={isFounder && Number(viewerUserId) === Number(ownerUserId)}
          viewerUserId={Number(viewerUserId)}
          onRefresh={refresh}
        />
      ) : (
        <div className={plainTitleClass}>{title}</div>
      )}
      {(canReview || note) && (
        <div className={helpClass}>
          {canReview && (
            <div className={actionsClass}>
              {onAskLumine && (
                // Only built-in Lumine takes suggestions, whatever the channel's
                // default helper is, so there is no helper list here either.
                <AskLumineSplitButton
                  messageId={messageId}
                  batteryOffers={batteryOffers}
                  viewerUserId={viewerUserId}
                  ownerUserId={ownerUserId}
                  busy={asking}
                  requested={Boolean(reply)}
                  disabled={running}
                  testIdPrefix={testIdPrefix}
                  onAskLumine={(id, target) =>
                    onAskLumine(id, { ...target, targetRunner: 'builtin' })
                  }
                />
              )}
              <button
                type="button"
                className={viewBtnClass}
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
          )}
          {note && (
            <small role="status" data-testid={`suggestion-lumine-${messageId}`}>
              {note}
            </small>
          )}
        </div>
      )}
    </div>
  );
}

const cardClass = css`
  max-width: 48rem;
  margin-top: 0.5rem;
  color: var(--tw-ink-2, #1e293b);
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, #ffffff);
  border-radius: 1.6rem;
  overflow-wrap: anywhere;
  small {
    display: block;
    margin-top: 0.6rem;
    color: var(--tw-body, #334155);
    font-size: 1.2rem;
    line-height: 1.4;
  }
`;

const titleClass = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.7rem;
  font-size: 1.6rem;
  line-height: 1.3;
  span {
    padding: 0.2rem 0.8rem;
    border-radius: 999px;
    background: var(--tw-well-hover, #f1f5f9);
    color: var(--tw-body, #334155);
    font-size: 1.2rem;
    font-weight: 700;
  }
`;

const plainTitleClass = css`
  padding: 1.1rem 1.3rem;
`;

// Getting help with it, apart from playing it and answering it.
const helpClass = css`
  padding: 1rem 1.3rem 1.1rem;
  border-top: 1px solid var(--tw-line, #e2e8f0);
`;

const actionsClass = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
`;

const viewBtnClass = css`
  ${projectActionTouchTarget};
  min-height: 30px;
  padding: 0.35rem 0.9rem;
  border-radius: 10px;
  border: 1px solid var(--tw-line-strong, #cbd5e1);
  background: var(--tw-surface, #ffffff);
  color: var(--tw-ink-2, #1e293b);
  font-size: 1.22rem;
  font-weight: 700;
  cursor: pointer;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: var(--tw-well-hover, #f1f5f9);
    }
  }
`;
