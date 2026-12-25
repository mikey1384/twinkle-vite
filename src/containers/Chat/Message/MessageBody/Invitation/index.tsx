import React, { useCallback, useEffect, useMemo, useState } from 'react';
import ChannelDetail from './ChannelDetail';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import BuildMessageCard, { BuildMessageCardChip } from '../BuildMessageCard';
import { Color } from '~/constants/css';
import { css } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import { parseChannelPath } from '~/helpers';
import { askTeamSentCopy } from '~/helpers/teamMembership';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { useReplyCardPresentation } from '../ReplyCardPresentation';

export default function Invitation({
  invitationChannelId,
  invitePath,
  channelId: currentChannelId,
  messageId,
  onAcceptGroupInvitation,
  sender
}: {
  invitationChannelId: number;
  invitePath: string;
  channelId: number;
  messageId: number;
  // 'requested': a teammate's card to a project team, now up to its owner
  onAcceptGroupInvitation: (channelId: string) => unknown;
  sender: {
    id: number;
    username: string;
    profilePicUrl?: string;
    profileTheme?: string | null;
  };
}) {
  const inReply = useReplyCardPresentation();
  const navigate = useNavigate();
  const [accepting, setAccepting] = useState(false);
  const [loadedChannelId, setLoadedChannelId] = useState(0);
  // The server's reason when it refuses the card (for example, its sender
  // has left the group); the button is usable again.
  const [acceptError, setAcceptError] = useState('');
  const [requested, setRequested] = useState(false);
  const userId = useKeyContext((v) => v.myState.userId);
  const loadChatChannel = useAppContext(
    (v) => v.requestHelpers.loadChatChannel
  );
  const channelPathIdHash = useChatContext((v) => v.state.channelPathIdHash);
  const onSetChatInvitationDetail = useChatContext(
    (v) => v.actions.onSetChatInvitationDetail
  );
  const onUpdateChannelPathIdHash = useChatContext(
    (v) => v.actions.onUpdateChannelPathIdHash
  );

  useEffect(() => {
    let active = true;
    if (!invitationChannelId) {
      void init().catch((error) => {
        if (active) console.error('Error loading invitation:', error);
      });
    }
    async function init() {
      const channelId =
        channelPathIdHash[invitePath] || parseChannelPath(invitePath);
      if (!channelPathIdHash[invitePath]) {
        onUpdateChannelPathIdHash({
          channelId,
          pathId: invitePath
        });
      }
      const { channel } = await loadChatChannel({
        channelId,
        isForInvitation: true,
        invitationSourceChannelId: currentChannelId,
        invitationMessageId: messageId,
        skipUpdateChannelId: true
      });
      if (!active || !channel?.id) return;
      setLoadedChannelId(Number(channel?.id || channelId));
      onSetChatInvitationDetail({
        channel,
        messageId,
        channelId: currentChannelId,
        userId
      });
    }
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invitationChannelId, invitePath, currentChannelId, messageId, userId]);

  const resolvedChannelId = invitationChannelId || loadedChannelId;
  // Id 0 holds the draft of a new DM, never the invited group.
  const invitationChannel = useChatContext((v) =>
    resolvedChannelId > 0 ? v.state.channelsObj[resolvedChannelId] : undefined
  );

  const alreadyJoined = useMemo(() => {
    return invitationChannel?.allMemberIds?.includes(userId);
  }, [invitationChannel, userId]);

  const handleAcceptGroupInvitation = useCallback(async () => {
    setAccepting(true);
    setAcceptError('');
    try {
      const outcome = await onAcceptGroupInvitation(invitePath);
      if (outcome === 'requested') setRequested(true);
    } catch (error: any) {
      // The server's own reason for a refusal (4xx); a server or network
      // failure gets a generic line instead of raw error text.
      const status = Number(error?.status || 0);
      setAcceptError(
        status >= 400 && status < 500 && error?.message
          ? error.message
          : 'Something went wrong. Please try again.'
      );
    } finally {
      setAccepting(false);
    }
  }, [invitePath, onAcceptGroupInvitation]);

  const sentByMe = Number(userId) === Number(sender.id);
  const groupName = invitationChannel?.channelName || 'Chat group';
  const requestShown = requested && !alreadyJoined;
  const isStudio = Number(invitationChannel?.projectChannel?.buildId || 0) > 0;
  const kindLabel = isStudio ? 'Studio invitation' : 'Chat invitation';
  const actionSize = inReply ? 'sm' : 'md';

  return (
    <BuildMessageCard
      themeName={sender.profileTheme}
      bannerIcon="user-plus"
      bannerText={sentByMe ? `${kindLabel} sent` : kindLabel}
      title={
        <span
          className={css`
            overflow-wrap: anywhere;
          `}
        >
          {groupName}
        </span>
      }
      chips={
        sentByMe ? null : (
          <BuildMessageCardChip
            themeName={sender.profileTheme}
            icon={alreadyJoined ? 'check' : 'comments'}
          >
            {alreadyJoined
              ? 'Joined'
              : requestShown
                ? 'Waiting for the owner'
                : 'Invitation pending'}
          </BuildMessageCardChip>
        )
      }
      actions={
        alreadyJoined ? (
          <GameCTAButton
            variant="logoBlue"
            size={actionSize}
            icon="comments"
            aria-label={`Open chat: ${groupName}`}
            onClick={() => navigate(`/chat/${invitePath}`)}
          >
            Open chat
          </GameCTAButton>
        ) : sentByMe || requestShown ? null : (
          <GameCTAButton
            variant="success"
            size={actionSize}
            icon="check"
            shiny
            loading={accepting}
            disabled={accepting}
            aria-label={`Accept invitation to ${groupName}`}
            onClick={handleAcceptGroupInvitation}
          >
            Accept
          </GameCTAButton>
        )
      }
    >
      {requestShown ? (
        <div className={bodyClass} role="status">
          {askTeamSentCopy}
        </div>
      ) : sentByMe || alreadyJoined ? null : (
        <div className={bodyClass}>
          {sender.username
            ? `${sender.username} invited you to join.`
            : 'You were invited to join.'}
        </div>
      )}
      {invitationChannel?.channelName ? (
        <ChannelDetail
          key={resolvedChannelId}
          members={invitationChannel.members}
          allMemberIds={invitationChannel.allMemberIds}
          channelId={resolvedChannelId}
          sourceChannelId={currentChannelId}
          invitationMessageId={messageId}
        />
      ) : null}
      {!sentByMe && acceptError && !alreadyJoined ? (
        <div
          role="alert"
          className={css`
            color: ${Color.rose()};
            font-size: 1.3rem;
            font-weight: 700;
            overflow-wrap: anywhere;
          `}
        >
          {acceptError}
        </div>
      ) : null}
    </BuildMessageCard>
  );
}

const bodyClass = css`
  color: ${Color.darkerGray()};
  font-size: 1.3rem;
  font-weight: 700;
  line-height: 1.45;
  overflow-wrap: anywhere;
`;
