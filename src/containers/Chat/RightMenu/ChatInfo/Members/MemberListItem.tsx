import React, { useMemo } from 'react';
import ProfilePic from '~/components/ProfilePic';
import UsernameText from '~/components/Texts/UsernameText';
import Icon from '~/components/Icon';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { css } from '@emotion/css';
import { Color, mobileMaxWidth } from '~/constants/css';
import { timeSinceShort } from '~/helpers/timeStampHelpers';
import { isPresenceHidden } from '~/helpers/hiddenPresence';

const EMPTY_MEMBER_STATE = {};

export default function MemberListItem({
  onlineMemberObj,
  creatorId,
  member,
  realName,
  stacked,
  style
}: {
  onlineMemberObj: any;
  creatorId: number;
  member: any;
  // shown only when the search matched it, so the row explains itself
  realName?: string;
  // search results: the name gets the whole width, the rest goes under it
  stacked?: boolean;
  style?: React.CSSProperties;
}) {
  const chatStatus = useChatContext((v) => v.state.chatStatus);
  const updatedMemberState =
    useAppContext((v) => v.user.state.userObj[member.id]) ||
    EMPTY_MEMBER_STATE;
  const { username: memberName, profilePicUrl: memberProfilePicUrl } =
    updatedMemberState;
  const { isAway, isBusy, username, profilePicUrl, lastActive } = useMemo(
    () => chatStatus[member.id] || member || {},
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chatStatus, member.id]
  );

  const myId = useKeyContext((v) => v.myState.userId);
  return username || member.username ? (
    <div
      style={{
        display: 'flex',
        width: '100%',
        padding: '1rem',
        ...style
      }}
    >
      <div
        style={{
          height: '100%',
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            flex: 1,
            minWidth: 0
          }}
        >
          <div>
            <ProfilePic
              className={css`
                width: 4rem;
                @media (max-width: ${mobileMaxWidth}) {
                  width: 3rem;
                }
              `}
              userId={member.id}
              profilePicUrl={
                memberProfilePicUrl || member.profilePicUrl || profilePicUrl
              }
              online={!!onlineMemberObj[member.id]}
              isAway={member.id === myId ? false : isAway}
              isBusy={member.id === myId ? false : isBusy}
              statusShown
            />
          </div>
          <div
            className={css`
              display: inline-flex;
              align-items: baseline;
              gap: 0.8rem;
              margin-left: 2rem;
              ${stacked
                ? `margin-left: 1.2rem;
              flex: 1;
              min-width: 0;
              flex-wrap: wrap;
              gap: 0 0.6rem;
              > div { flex: 0 0 100%; }`
                : ''}
              max-width: 100%;
              overflow-x: auto;
              overflow-y: hidden;
              white-space: nowrap;
              -webkit-overflow-scrolling: touch;
              touch-action: pan-x;
              overscroll-behavior: contain;
            `}
          >
            <UsernameText
              keyboardAccessible
              style={{
                color: Color.darkerGray()
              }}
              className={css`
                font-size: 1.5rem;
                @media (max-width: ${mobileMaxWidth}) {
                  font-size: 1.3rem;
                }
              `}
              user={{
                ...updatedMemberState,
                id: member.id,
                username: memberName || member.username || username
              }}
            />
            {realName ? (
              <span
                className={css`
                  color: ${Color.darkGray()};
                  font-size: 1.2rem;
                  flex: 0 0 auto;
                `}
              >
                ({realName})
              </span>
            ) : null}
            {!onlineMemberObj[member.id] &&
            !isPresenceHidden(member.id) &&
            (lastActive || member.lastActive) ? (
              <small
                className={css`
                  color: ${Color.gray()};
                  font-size: 1.2rem;
                  flex: 0 0 auto;
                `}
                title="Last online"
              >
                {timeSinceShort(lastActive || member.lastActive)}
              </small>
            ) : null}
          </div>
          {creatorId === member.id ? (
            <div
              style={{
                width: '2.5rem',
                marginLeft: '1rem'
              }}
            >
              <Icon icon="crown" style={{ color: Color.brownOrange() }} />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  ) : null;
}
