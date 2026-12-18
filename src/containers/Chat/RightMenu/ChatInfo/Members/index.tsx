import React, { useMemo, useState } from 'react';
import MemberListItem from './MemberListItem';
import {
  useAppContext,
  useChatContext,
  useHomeContext,
  useKeyContext
} from '~/contexts';
import { Color, mobileMaxWidth } from '~/constants/css';
import ErrorBoundary from '~/components/ErrorBoundary';
import LoadMoreButton from '~/components/Buttons/LoadMoreButton';
import DropdownButton from '~/components/Buttons/DropdownButton';
import Icon from '~/components/Icon';
import luminePortrait from '~/components/ZeroPic/lumine-full.png';
import type {
  ProjectChannelCliAgent,
  ProjectChannelSidebarSummary
} from '~/components/Build/ProjectChannel/types';
import { css } from '@emotion/css';
import ConfirmModal from '~/components/Modals/ConfirmModal';
import { socket } from '~/constants/sockets/api';

const lumineMemberRowClass = css`
  display: flex;
  width: 100%;
  padding: 1rem;
  align-items: center;
`;

const lumineMemberAvatarWrapClass = css`
  position: relative;
  width: 4rem;
  height: 4rem;
  flex-shrink: 0;
  @media (max-width: ${mobileMaxWidth}) {
    width: 3rem;
    height: 3rem;
  }
`;

const lumineMemberAvatarCircleClass = css`
  width: 100%;
  height: 100%;
  border-radius: 50%;
  overflow: hidden;
  background-color: #1c2541;
  border: 1px solid rgba(28, 37, 65, 0.22);
`;

const lumineMemberAvatarImgClass = css`
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 18%;
  transform: scale(1.16);
  display: block;
`;

const lumineOnlineDotClass = css`
  position: absolute;
  right: 0;
  bottom: 0;
  width: 1.15rem;
  height: 1.15rem;
  border-radius: 50%;
  background-color: #22c55e;
  border: 2px solid #ffffff;
`;

const lumineMemberLabelWrapClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.7rem;
  margin-left: 2rem;
  min-width: 0;
`;

const lumineMemberNameClass = css`
  font-size: 1.5rem;
  font-weight: 700;
  color: ${Color.darkerGray()};
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.3rem;
  }
`;

const studioAiPillClass = css`
  display: inline-flex;
  align-items: center;
  padding: 0.15rem 0.65rem;
  border-radius: 999px;
  background-color: #eef2ff;
  border: 1px solid #c7d2fe;
  color: #4338ca;
  font-size: 1.1rem;
  font-weight: 800;
  white-space: nowrap;
  flex-shrink: 0;
`;

const cliAgentAvatarCircleClass = css`
  width: 100%;
  height: 100%;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background-color: var(--chat-side-bg, #f1f5f9);
  border: 1px solid var(--tw-line, var(--ui-border, #cbd5e1));
  color: var(--chat-muted-text, #475569);
  font-size: 1.5rem;
`;

const cliAgentStatusDotClass = css`
  position: absolute;
  right: 0;
  bottom: 0;
  width: 1.1rem;
  height: 1.1rem;
  border-radius: 50%;
  background-color: #cbd5e1;
  border: 2px solid #ffffff;
  &[data-online='true'] {
    background-color: #22c55e;
  }
`;

const cliAgentTextColClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  margin-left: 2rem;
  min-width: 0;
  flex: 1 1 auto;
`;

const cliAgentTitleRowClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  min-width: 0;
`;

const cliAgentOwnerSubClass = css`
  font-size: 1.18rem;
  color: var(--chat-muted-text, #64748b);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const cliDefaultBadgeClass = css`
  display: inline-flex;
  align-items: center;
  padding: 0.1rem 0.55rem;
  border-radius: 999px;
  background-color: rgba(37, 99, 235, 0.1);
  border: 1px solid rgba(37, 99, 235, 0.25);
  color: var(--tw-accent, #1d4ed8);
  font-size: 1.05rem;
  font-weight: 800;
  white-space: nowrap;
  flex-shrink: 0;
`;

export function AssignedCliAgentsRows({
  agents,
  defaultCliAgentId
}: {
  agents: ProjectChannelCliAgent[];
  defaultCliAgentId?: number | null;
}) {
  const enabledAgents = agents.filter((a) => a.isEnabled);
  if (enabledAgents.length === 0) return null;
  return (
    <>
      {enabledAgents.map((agent) => {
        const isDefault =
          defaultCliAgentId != null && Number(defaultCliAgentId) === agent.id;
        return (
          <div
            key={`cli-agent-${agent.id}`}
            className={lumineMemberRowClass}
            data-testid={`chat-members-cli-agent-${agent.id}`}
          >
            <div className={lumineMemberAvatarWrapClass}>
              <div className={cliAgentAvatarCircleClass} aria-hidden="true">
                <Icon icon="code" />
              </div>
              <span
                className={cliAgentStatusDotClass}
                data-online={agent.isOnline ? 'true' : 'false'}
                aria-label={agent.isOnline ? 'Online' : 'Offline'}
                title={agent.isOnline ? 'Online' : 'Offline'}
              />
            </div>
            <div className={cliAgentTextColClass}>
              <div className={cliAgentTitleRowClass}>
                <span
                  className={lumineMemberNameClass}
                  style={{
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {agent.agentName}
                </span>
                {isDefault ? (
                  <span className={cliDefaultBadgeClass}>Default</span>
                ) : null}
              </div>
              <span className={cliAgentOwnerSubClass}>
                by {agent.ownerUsername} &middot;{' '}
                {agent.isOnline ? 'Online' : 'Offline'}
              </span>
            </div>
          </div>
        );
      })}
    </>
  );
}

export function LuminePinnedMemberRow({
  cliAgents,
  defaultCliAgentId
}: {
  cliAgents?: ProjectChannelCliAgent[];
  defaultCliAgentId?: number | null;
} = {}) {
  return (
    <>
      <div
        className={lumineMemberRowClass}
        data-testid="chat-members-lumine-row"
      >
        <div className={lumineMemberAvatarWrapClass}>
          <div className={lumineMemberAvatarCircleClass}>
            <img
              src={luminePortrait}
              alt="Lumine"
              className={lumineMemberAvatarImgClass}
            />
          </div>
          <span
            className={lumineOnlineDotClass}
            aria-label="Online"
            title="Online"
          />
        </div>
        <div className={lumineMemberLabelWrapClass}>
          <span className={lumineMemberNameClass}>Lumine</span>
          <span className={studioAiPillClass}>Studio AI</span>
        </div>
      </div>
      {cliAgents && cliAgents.length > 0 ? (
        <AssignedCliAgentsRows
          agents={cliAgents}
          defaultCliAgentId={defaultCliAgentId}
        />
      ) : null}
    </>
  );
}

export default function Members({
  channelId,
  creatorId,
  footer,
  isAIChat,
  isClass,
  loadMoreMembersShown,
  members,
  onlineMemberObj,
  projectChannel: projectChannelProp,
  theme
}: {
  channelId: number;
  creatorId: number;
  // rendered under the member list (a crew chat's path checklist)
  footer?: React.ReactNode;
  isAIChat: boolean;
  isClass: boolean;
  loadMoreMembersShown: boolean;
  members: any[];
  onlineMemberObj: any;
  projectChannel?: ProjectChannelSidebarSummary | null;
  theme: string;
}) {
  const nextMemberCursor = useChatContext(
    (v) => v.state.channelsObj[channelId]?.nextMemberCursor
  );
  const rosterMembers = useChatContext(
    (v) => v.state.channelsObj[channelId]?.members
  );
  const allMemberIds = useChatContext(
    (v) => v.state.channelsObj[channelId]?.allMemberIds
  );
  const contextProjectChannel = useChatContext(
    (v) => v.state.channelsObj[channelId]?.projectChannel || null
  );
  const activeProjectChannel =
    projectChannelProp !== undefined ? projectChannelProp : contextProjectChannel;
  const userId = useKeyContext((v) => v.myState.userId);
  const [loadingMore, setLoadingMore] = useState(false);
  const [showRemoveButtons, setShowRemoveButtons] = useState(false);
  const [membersToRemove, setMembersToRemove] = useState(null);
  const loadMoreChannelMembers = useAppContext(
    (v) => v.requestHelpers.loadMoreChannelMembers
  );
  const removeMemberFromChannel = useAppContext(
    (v) => v.requestHelpers.removeMemberFromChannel
  );
  const channelOnCallId = useChatContext((v) => v.state.channelOnCall.id);
  const membersOnCallObj = useChatContext((v) => v.state.channelOnCall.members);
  const onSetGroupMemberState = useHomeContext(
    (v) => v.actions.onSetGroupMemberState
  );
  const onRemoveMemberFromChannel = useChatContext(
    (v) => v.actions.onRemoveMemberFromChannel
  );
  const onLoadMoreChannelMembers = useChatContext(
    (v) => v.actions.onLoadMoreChannelMembers
  );
  const membersOnCall = useMemo(
    () =>
      channelOnCallId === channelId
        ? members.filter((member) => !!membersOnCallObj[member.id])
        : [],
    [channelId, channelOnCallId, members, membersOnCallObj]
  );

  const membersNotOnCall = useMemo(
    () =>
      channelOnCallId === channelId
        ? members.filter((member) => !membersOnCallObj[member.id])
        : members,
    [channelId, channelOnCallId, members, membersOnCallObj]
  );

  const callIsOnGoing = useMemo(
    () => membersOnCall.length > 0,
    [membersOnCall.length]
  );

  const userIsOwner = useMemo(() => {
    return Number(creatorId) === Number(userId);
  }, [creatorId, userId]);

  const ownerInNotOnCall = useMemo(
    () =>
      membersNotOnCall.some(
        (member) => Number(member?.id) === Number(creatorId)
      ),
    [creatorId, membersNotOnCall]
  );
  const ownerInOnCall = useMemo(
    () =>
      membersOnCall.some((member) => Number(member?.id) === Number(creatorId)),
    [creatorId, membersOnCall]
  );
  const showPinnedLumine = Boolean(activeProjectChannel?.buildId);
  const pinnedCliAgents = activeProjectChannel?.cliDuty?.agents || [];
  const pinnedDefaultCliAgentId =
    activeProjectChannel?.cliDuty?.defaultCliAgentId ?? null;

  return (
    <ErrorBoundary componentPath="Chat/RightMenu/ChatInfo/Members/index">
      <div
        style={{
          width: '100%',
          paddingBottom: loadMoreMembersShown ? 0 : '10rem',
          ...(isAIChat ? { height: '15rem' } : {})
        }}
      >
        {isClass && userIsOwner && (
          <div
            style={{
              right: '0',
              position: 'absolute',
              display: 'flex',
              justifyContent: 'flex-end',
              padding: '0 1rem',
              marginTop: '-1rem'
            }}
          >
            {showRemoveButtons ? (
              <span
                className={css`
                  cursor: pointer;
                  color: ${Color.darkerGray()};
                  font-size: 1.4rem;
                  border: none;
                  padding: 0.5rem 1rem;
                  border-radius: 5px;
                  transition:
                    background 0.2s,
                    color 0.2s;

                  &:hover {
                    background: ${Color.highlightGray()};
                  }
                `}
                onClick={() => setShowRemoveButtons(false)}
              >
                Done
              </span>
            ) : (
              <DropdownButton
                icon="ellipsis-h"
                variant="solid"
                tone="raised"
                listStyle={{ minWidth: '30ch' }}
                menuProps={[
                  {
                    label: (
                      <div>
                        <Icon icon="times" />
                        <span style={{ marginLeft: '1rem' }}>
                          Remove Members
                        </span>
                      </div>
                    ),
                    key: 'remove-members',
                    onClick: () => setShowRemoveButtons(!showRemoveButtons)
                  }
                ]}
              />
            )}
          </div>
        )}
        {callIsOnGoing && (
          <div
            style={{
              textAlign: 'center',
              width: '100%',
              fontWeight: 'bold',
              color: Color.darkerGray()
            }}
          >
            on call
          </div>
        )}
        {callIsOnGoing && (
          <div style={{ marginBottom: '2rem' }}>
            {membersOnCall.map((member) =>
              member.id ? (
                <React.Fragment key={`oncall-member-${member.id}`}>
                  <MemberListItem
                    creatorId={creatorId}
                    onlineMemberObj={onlineMemberObj}
                    member={member}
                    showRemoveButton={showRemoveButtons}
                    onRemoveMember={() => setMembersToRemove(member.id)}
                  />
                  {showPinnedLumine &&
                  Number(member.id) === Number(creatorId) ? (
                    <LuminePinnedMemberRow
                      cliAgents={pinnedCliAgents}
                      defaultCliAgentId={pinnedDefaultCliAgentId}
                    />
                  ) : null}
                </React.Fragment>
              ) : null
            )}
          </div>
        )}
        {callIsOnGoing && membersNotOnCall.length > 0 && (
          <div
            style={{
              textAlign: 'center',
              width: '100%',
              fontWeight: 'bold',
              color: Color.darkerGray()
            }}
          >
            others
          </div>
        )}
        {showPinnedLumine && !ownerInNotOnCall && !ownerInOnCall ? (
          <LuminePinnedMemberRow
            cliAgents={pinnedCliAgents}
            defaultCliAgentId={pinnedDefaultCliAgentId}
          />
        ) : null}
        {membersNotOnCall.map((member) =>
          member.id ? (
            <React.Fragment key={`member-${member.id}`}>
              <MemberListItem
                creatorId={creatorId}
                onlineMemberObj={onlineMemberObj}
                member={member}
                showRemoveButton={showRemoveButtons}
                onRemoveMember={() => setMembersToRemove(member.id)}
              />
              {showPinnedLumine && Number(member.id) === Number(creatorId) ? (
                <LuminePinnedMemberRow
                  cliAgents={pinnedCliAgents}
                  defaultCliAgentId={pinnedDefaultCliAgentId}
                />
              ) : null}
            </React.Fragment>
          ) : null
        )}
        {loadMoreMembersShown && (
          <LoadMoreButton
            theme={theme}
            loading={loadingMore}
            onClick={handleLoadMore}
            filled
            style={{
              marginTop: '2rem',
              width: '100%',
              borderRadius: 0,
              border: 0
            }}
          />
        )}
        {footer}
      </div>
      {membersToRemove && (
        <ConfirmModal
          onHide={() => setMembersToRemove(null)}
          title="Remove Member"
          onConfirm={() => handleRemoveMember(membersToRemove)}
        />
      )}
    </ErrorBoundary>
  );

  async function handleRemoveMember(memberId: number) {
    await removeMemberFromChannel({
      channelId,
      memberId
    });
    onRemoveMemberFromChannel({ channelId, memberId });
    socket.emit('remove_user_from_channel', {
      channelId,
      userId: memberId,
      username: members.find((member) => member.id === memberId).username,
      profilePicUrl: members.find((member) => member.id === memberId)
        .profilePicUrl
    });
    onSetGroupMemberState({
      groupId: channelId,
      action: 'remove',
      memberId
    });
    setMembersToRemove(null);
  }

  async function handleLoadMore() {
    if (loadingMore || nextMemberCursor === null) return;
    setLoadingMore(true);
    try {
      const page = await loadMoreChannelMembers({
        channelId,
        memberCursor: nextMemberCursor ?? 0
      });
      onLoadMoreChannelMembers({
        channelId,
        userId,
        page,
        requested: { nextMemberCursor, members: rosterMembers, allMemberIds }
      });
    } catch (error) {
      console.error('Error loading more channel members:', error);
    } finally {
      setLoadingMore(false);
    }
  }
}
