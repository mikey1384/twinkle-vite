import React, { useCallback, useEffect, useMemo, useState } from 'react';
import ChannelDetail from './ChannelDetail';
import Button from '~/components/Button';
import { Color, mobileMaxWidth } from '~/constants/css';
import { css } from '@emotion/css';
import { parseChannelPath } from '~/helpers';
import { askTeamSentCopy } from '~/helpers/teamMembership';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { useReplyCardPresentation } from '../ReplyCardPresentation';
const alreadyJoinedLabel = 'Already Joined';
const requestSentLabel = 'Request Sent';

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
  };
}) {
  const inReply = useReplyCardPresentation();
  const [accepting, setAccepting] = useState(false);
  const [loadedChannelId, setLoadedChannelId] = useState(0);
  // The server's reason when it refuses the card (for example, its sender
  // has left the group); the button is usable again.
  const [acceptError, setAcceptError] = useState('');
  const [requested, setRequested] = useState(false);
  const userId = useKeyContext((v) => v.myState.userId);
  const chatInvitationColor = useKeyContext(
    (v) => v.theme.chatInvitation.color
  );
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
  const invitationChannel = useChatContext(
    (v) => v.state.channelsObj[resolvedChannelId]
  );

  const alreadyJoined = useMemo(() => {
    return invitationChannel?.allMemberIds?.includes(userId);
  }, [invitationChannel, userId]);

  const desktopHeight = useMemo(() => {
    if (userId === sender.id) {
      if (!invitationChannel || invitationChannel.members?.length > 3) {
        return '10rem';
      } else {
        return '8rem';
      }
    } else {
      if (!invitationChannel || invitationChannel.members?.length > 3) {
        return '15rem';
      } else {
        return '13rem';
      }
    }
  }, [invitationChannel, sender.id, userId]);

  const mobileHeight = useMemo(() => {
    if (userId === sender.id) {
      if (!invitationChannel || invitationChannel.members?.length > 3) {
        return '8rem';
      } else {
        return '6rem';
      }
    } else {
      if (!invitationChannel || invitationChannel.members?.length > 3) {
        return '13rem';
      } else {
        return '11rem';
      }
    }
  }, [invitationChannel, sender.id, userId]);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invitePath]);

  const acceptGroupInvitationLabel = useMemo(() => {
    return `Accept ${sender.username}'s Invitation`;
  }, [sender?.username]);

  const requestShown = requested && !alreadyJoined;
  const noteShown = !!acceptError || requestShown;

  return (
    <div
      className={css`
        height: ${inReply || noteShown ? 'auto' : desktopHeight};
        min-height: ${inReply ? '0' : desktopHeight};
        @media (max-width: ${mobileMaxWidth}) {
          height: ${inReply || noteShown ? 'auto' : mobileHeight};
          min-height: ${inReply ? '0' : mobileHeight};
        }
      `}
    >
      {invitationChannel?.channelName && (
        <ChannelDetail
          key={resolvedChannelId}
          invitePath={invitePath}
          alreadyJoined={alreadyJoined}
          channelName={invitationChannel.channelName}
          members={invitationChannel.members}
          allMemberIds={invitationChannel?.allMemberIds}
          channelId={resolvedChannelId}
          sourceChannelId={currentChannelId}
          invitationMessageId={messageId}
        />
      )}
      {userId !== sender.id && (
        <Button
          size={inReply ? 'sm' : undefined}
          variant="soft"
          tone="raised"
          color={chatInvitationColor}
          onClick={handleAcceptGroupInvitation}
          loading={accepting}
          disabled={alreadyJoined || requestShown}
        >
          {alreadyJoined
            ? alreadyJoinedLabel
            : requestShown
              ? requestSentLabel
              : acceptGroupInvitationLabel}
        </Button>
      )}
      {userId !== sender.id && requestShown && (
        <div
          role="status"
          className={css`
            margin-top: 0.7rem;
            color: ${Color.darkerGray()};
            font-size: 1.3rem;
          `}
        >
          {askTeamSentCopy}
        </div>
      )}
      {userId !== sender.id && acceptError && !alreadyJoined && (
        <div
          role="alert"
          className={css`
            margin-top: 0.7rem;
            color: ${Color.rose()};
            font-size: 1.3rem;
            font-weight: 700;
          `}
        >
          {acceptError}
        </div>
      )}
    </div>
  );
}
