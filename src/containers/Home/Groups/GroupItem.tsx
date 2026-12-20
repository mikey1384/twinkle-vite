import React, { useState, useMemo } from 'react';
import { css } from '@emotion/css';
import ErrorBoundary from '~/components/ErrorBoundary';
import { cloudFrontURL } from '~/constants/defaultValues';
import {
  useAppContext,
  useKeyContext,
  useChatContext,
  useHomeContext
} from '~/contexts';
import { socket } from '~/constants/sockets/api';
import { useNavigate } from 'react-router-dom';
import { Color, mobileMaxWidth } from '~/constants/css';
import { builderAiTagClass } from '~/components/Build/ProjectChannel/styles';
import Icon from '~/components/Icon';
import UsernameText from '~/components/Texts/UsernameText';
import { getColorFromName } from '~/helpers/stringHelpers';
import TactileActionButton from '~/components/ContentActions/TactileActionButton';
import { emitAcceptedChatGroupMembership } from '~/helpers/chatGroupMembership';

export interface GroupProject {
  buildId: number;
  title: string;
  thumbnailUrl: string | null;
}

export default function GroupItem({
  project,
  groupId,
  groupName,
  allMemberIds,
  description,
  isOwner,
  isMember,
  pathId,
  thumbPath,
  members,
  ownerId
}: {
  project?: GroupProject;
  groupId: number;
  groupName: string;
  allMemberIds: number[];
  description: string;
  isOwner: boolean;
  isMember: boolean;
  thumbPath: string;
  pathId: number;
  members: { id: number; username: string; profilePicUrl: string }[];
  ownerId: number;
}) {
  const navigate = useNavigate();
  const userId = useKeyContext((v) => v.myState.userId);
  const onUpdateChannelPathIdHash = useChatContext(
    (v) => v.actions.onUpdateChannelPathIdHash
  );
  const onSetGroupMemberState = useHomeContext(
    (v) => v.actions.onSetGroupMemberState
  );
  const channelPathIdHash = useChatContext((v) => v.state.channelPathIdHash);
  const acceptInvitation = useAppContext(
    (v) => v.requestHelpers.acceptInvitation
  );
  const [joining, setJoining] = useState(false);
  const numTotalMembers = allMemberIds?.length;

  const owner = useMemo(() => {
    return members.find((member) => member.id === ownerId) || null;
  }, [members, ownerId]);

  const imageUrl =
    project?.thumbnailUrl ||
    (thumbPath ? `${cloudFrontURL}/thumbs/${thumbPath}/thumb.png` : null);
  const bgColor = getColorFromName(groupName);

  return (
    <ErrorBoundary componentPath="Home/Groups/GroupItem">
      <div
        className={css`
          display: grid;
          grid-template-columns: auto minmax(0, 1fr);
          gap: 0.7rem 1.4rem;
          padding: 1.8rem;
          font-family: var(--tw-font-ui, Inter, sans-serif);
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          color: #0f172a;
          @media (max-width: ${mobileMaxWidth}) {
            padding: 1.4rem;
          }
        `}
      >
        <div
          className={css`
            grid-row: 1 / 5;
            grid-column: 1 / 2;
            width: 7rem;
            height: 7rem;
            margin-right: 1rem;
            @media (max-width: ${mobileMaxWidth}) {
              grid-row: ${project ? '1 / 4' : '1 / 5'};
              width: 5.6rem;
              height: 5.6rem;
              margin-right: 0.4rem;
            }
          `}
        >
          {imageUrl ? (
            <img
              loading="lazy"
              src={imageUrl}
              alt="Group"
              className={css`
                border-radius: ${project?.thumbnailUrl ? '18%' : '50%'};
                width: 100%;
                height: 100%;
                object-fit: cover;
              `}
            />
          ) : (
            <div
              className={css`
                border-radius: 50%;
                width: 100%;
                height: 100%;
                background-color: ${bgColor};
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 3rem;
                font-weight: bold;
                color: white;
              `}
            >
              {groupName.charAt(0).toUpperCase()}
            </div>
          )}
        </div>
        <div
          className={css`
            grid-row: 1 / 2;
            grid-column: 2 / 3;
            display: flex;
            flex-direction: column;
          `}
        >
          <div
            className={css`
              display: flex;
              align-items: center;
              flex-wrap: wrap;
              row-gap: 0.5rem;
              overflow-wrap: anywhere;
            `}
          >
            <h2
              className={css`
                margin: 0;
                font-size: 1.7rem;
                font-weight: 700;
              `}
            >
              {groupName}
            </h2>
            {project && (
              <span className={builderAiTagClass} style={{ marginLeft: '0.6rem' }}>
                Lumine Project
              </span>
            )}
            {isOwner && (
              <span
                className={css`
                  margin-left: 0.6rem;
                  padding: 0.2rem 0.5rem;
                  background: ${Color.brightGold(0.18)};
                  color: ${Color.darkBrownOrange()};
                  border: 1px solid ${Color.brightGold(0.45)};
                  border-radius: 6px;
                  font-size: 1.1rem;
                  font-weight: 700;
                `}
              >
                Owner
              </span>
            )}
            {isMember && !isOwner && (
              <span
                className={css`
                  margin-left: 0.6rem;
                  padding: 0.2rem 0.5rem;
                  background: var(--tw-accent-soft, #eff6ff);
                  color: var(--tw-tab-ink, #1e40af);
                  border: 1px solid #e2e8f0;
                  border-radius: 6px;
                  font-size: 1.1rem;
                  font-weight: 700;
                `}
              >
                Member
              </span>
            )}
          </div>
          <div
            className={css`
              display: flex;
              align-items: center;
              margin-top: 0.5rem;
              color: #475569;
              font-size: 1.2rem;
            `}
          >
            {owner && (
              <>
                <Icon
                  icon="crown"
                  style={{
                    marginRight: '0.5rem',
                    color: Color.gold()
                  }}
                />
                <UsernameText user={owner} />
              </>
            )}
          </div>
        </div>
        <p
          className={css`
            grid-row: 2 / 3;
            grid-column: 2 / 3;
            margin: 0;
            color: #475569;
            font-size: 1.3rem;
          `}
        >
          Member{numTotalMembers === 1 ? '' : 's'}:{' '}
          <strong>{numTotalMembers}</strong>
        </p>
        <p
          className={css`
            grid-row: 3 / 4;
            grid-column: 2 / 3;
            margin: 0;
            font-size: 1.5rem;
            color: #475569;
            overflow-wrap: anywhere;
            word-break: break-word;
          `}
        >
          {project && !groupName.toLowerCase().includes(project.title.toLowerCase()) && (
            <strong style={{ display: 'block' }}>{project.title}</strong>
          )}
          {description}
        </p>
        <div
          className={css`
            grid-row: 4 / 5;
            grid-column: 2 / 3;
            margin-top: 1.2rem;
            display: flex;
            justify-content: center;
            @media (max-width: ${mobileMaxWidth}) {
              grid-column: ${project ? '1 / -1' : '2 / 3'};
            }
          `}
        >
          <TactileActionButton
            onClick={
              isMember || isOwner
                ? () => navigate(`/chat/${pathId}`)
                : handleJoinGroup
            }
            loading={joining}
            variant={isMember ? 'accentTint' : 'accent'}
            style={{
              fontWeight: 700,
              minWidth: '18rem',
              justifyContent: 'center'
            }}
          >
            <Icon
              icon={isMember || isOwner ? 'right-from-bracket' : 'user-plus'}
            />
            <span style={{ marginLeft: '0.7rem' }}>
              {isMember || isOwner ? 'Open chat' : 'Join group'}
            </span>
          </TactileActionButton>
        </div>
      </div>
    </ErrorBoundary>
  );

  async function handleJoinGroup() {
    setJoining(true);
    try {
      if (!channelPathIdHash[pathId]) {
        onUpdateChannelPathIdHash({
          channelId: groupId,
          pathId
        });
      }
      const response = await acceptInvitation(groupId);
      if (response.channel.id === groupId) {
        emitAcceptedChatGroupMembership({
          response,
          memberId: userId,
          socket
        });
        onSetGroupMemberState({
          groupId,
          action: 'add',
          memberId: userId
        });
        navigate(`/chat/${pathId}`);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setJoining(false);
    }
  }
}
