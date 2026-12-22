import React, { useMemo, useState } from 'react';
import { css } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import Icon from '~/components/Icon';
import BuildMessageCard, { BuildMessageCardChip } from './BuildMessageCard';
import { Color } from '~/constants/css';
import { useAppContext, useChatContext } from '~/contexts';
import {
  getTeamChatRequestErrorInfo,
  pickFresherTeamChatRequestPayload,
  reconcileAlreadyActivatedPayload,
  resolveBuildTeamChatRequestView,
  type BuildTeamChatRequestPayload
} from '~/helpers/buildTeamChatRequestHelpers';

export default function BuildTeamChatRequest({
  channelId,
  content,
  messageId,
  request,
  myId,
  sender
}: {
  channelId?: number;
  content: string;
  messageId: number;
  request?: BuildTeamChatRequestPayload | null;
  myId: number;
  sender: {
    id: number;
    username: string;
    profileTheme?: string | null;
  };
}) {
  const navigate = useNavigate();
  const respondBuildTeamChatRequest = useAppContext(
    (v) => v.requestHelpers.respondBuildTeamChatRequest
  );
  const onUpdateMessageSettings = useChatContext(
    (v) => v.actions.onUpdateMessageSettings
  );
  const onUpsertProjectChannelSummary = useChatContext(
    (v) => v.actions.onUpsertProjectChannelSummary
  );
  const [localPayload, setLocalPayload] =
    useState<BuildTeamChatRequestPayload | null>(null);
  const [busyDecision, setBusyDecision] = useState<'activate' | 'decline' | ''>(
    ''
  );
  const [actionError, setActionError] = useState('');

  const payload = useMemo(
    () => pickFresherTeamChatRequestPayload(request, localPayload),
    [request, localPayload]
  );
  const view = useMemo(
    () => resolveBuildTeamChatRequestView({ payload, myId }),
    [payload, myId]
  );
  const note = String(content || '').trim();

  if (!view.rootBuildId) {
    return <span>{content}</span>;
  }

  return (
    <BuildMessageCard
      bannerIcon="comments"
      themeName={sender.profileTheme}
      bannerText={view.bannerText}
      title={view.title}
      chips={
        <>
          <BuildMessageCardChip icon="comments" themeName={sender.profileTheme}>
            Team Channel
          </BuildMessageCardChip>
          {view.settledChipLabel ? (
            <BuildMessageCardChip
              icon={view.status === 'activated' ? 'check' : 'times'}
              muted={view.status === 'declined'}
              themeName={sender.profileTheme}
            >
              {view.settledChipLabel}
            </BuildMessageCardChip>
          ) : null}
        </>
      }
      actions={
        <div className={actionGroupClass}>
          {view.canOwnerRespond ? (
            <>
              <GameCTAButton
                variant="success"
                size="md"
                icon="comments"
                shiny
                loading={busyDecision === 'activate'}
                disabled={busyDecision === 'decline'}
                onClick={() => handleRespond('activate')}
              >
                Turn on Team Chat
              </GameCTAButton>
              <GameCTAButton
                variant="neutral"
                size="md"
                loading={busyDecision === 'decline'}
                disabled={busyDecision === 'activate'}
                onClick={() => handleRespond('decline')}
              >
                Decline
              </GameCTAButton>
            </>
          ) : null}
          {view.canOpenTeamChat ? (
            <GameCTAButton
              variant="success"
              size="md"
              icon="comments"
              onClick={() => navigate(`/chat/${view.teamChannelPathId}`)}
            >
              Open Team Chat
            </GameCTAButton>
          ) : null}
          {view.canOpenProject ? (
            <GameCTAButton
              variant="neutral"
              size="md"
              icon="external-link-alt"
              onClick={() => navigate(`/build/${view.rootBuildId}`)}
            >
              Open project
            </GameCTAButton>
          ) : null}
        </div>
      }
    >
      {note ? <div className={noteBoxClass}>{note}</div> : null}

      {view.status === 'activated' && view.statusMessage ? (
        <div className={settledClass}>
          <Icon icon="check" />
          <span>{view.statusMessage}</span>
        </div>
      ) : null}

      {(view.status === 'declined' || view.status === 'gone') &&
      view.statusMessage ? (
        <div className={mutedClass}>
          <Icon
            icon={view.status === 'declined' ? 'times' : 'times-circle'}
          />
          <span>{view.statusMessage}</span>
        </div>
      ) : null}

      {actionError ? (
        <div className={errorClass} role="alert">
          {actionError}
        </div>
      ) : null}
    </BuildMessageCard>
  );

  function applyCanonicalRequestState(nextRequest: BuildTeamChatRequestPayload) {
    setLocalPayload(nextRequest);
    if (channelId) {
      onUpdateMessageSettings({
        channelId,
        messageId,
        settings: {
          buildTeamChatRequest: nextRequest
        }
      });
    }
  }

  async function handleRespond(decision: 'activate' | 'decline') {
    if (busyDecision || !view.rootBuildId || !messageId) return;
    setBusyDecision(decision);
    setActionError('');
    try {
      const result = await respondBuildTeamChatRequest({
        buildId: view.rootBuildId,
        messageId,
        decision
      });
      if (!result?.success || !result?.request) {
        setActionError(
          result?.error ||
            (decision === 'activate'
              ? 'Failed to turn on Team Chat'
              : 'Failed to decline request')
        );
        return;
      }
      const nextRequest = result.request as BuildTeamChatRequestPayload;
      applyCanonicalRequestState(nextRequest);
      if (
        decision === 'activate' &&
        result.projectChannelState?.chatChannelBootstrap &&
        typeof onUpsertProjectChannelSummary === 'function'
      ) {
        onUpsertProjectChannelSummary(
          result.projectChannelState.chatChannelBootstrap
        );
      }
    } catch (error: any) {
      const reconciled = reconcileAlreadyActivatedPayload({
        error,
        currentPayload: payload,
        rootBuildId: view.rootBuildId
      });
      if (reconciled) {
        applyCanonicalRequestState(reconciled);
        return;
      }
      const { message } = getTeamChatRequestErrorInfo(error);
      setActionError(
        message ||
          (decision === 'activate'
            ? 'Failed to turn on Team Chat'
            : 'Failed to decline request')
      );
    } finally {
      setBusyDecision('');
    }
  }
}

const actionGroupClass = css`
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-wrap: wrap;
  @media (pointer: coarse) {
    gap: 0.8rem;
  }
  > button {
    border-radius: 10px;
    @media (pointer: coarse) {
      min-height: 44px;
    }
  }
`;

const noteBoxClass = css`
  padding: 0.8rem 1rem;
  border-radius: 8px;
  border: 1px solid ${Color.borderGray()};
  background: ${Color.wellGray()};
  color: ${Color.black()};
  font-size: 1.2rem;
  font-weight: 700;
  line-height: 1.45;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
`;

const settledClass = css`
  display: flex;
  align-items: flex-start;
  gap: 0.45rem;
  color: var(--tw-success-hover, #15803d);
  font-size: 1.2rem;
  font-weight: 800;
  line-height: 1.4;
  > svg {
    flex-shrink: 0;
    margin-top: 0.25em;
  }
  > span {
    min-width: 0;
    overflow-wrap: anywhere;
  }
`;

const mutedClass = css`
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  color: ${Color.darkerGray()};
  font-size: 1.2rem;
  font-weight: 700;
  line-height: 1.4;
  > svg {
    flex-shrink: 0;
    margin-top: 0.25em;
  }
  > span {
    min-width: 0;
    overflow-wrap: anywhere;
  }
`;

const errorClass = css`
  color: ${Color.rose()};
  font-size: 1.2rem;
  font-weight: 700;
  line-height: 1.4;
`;
