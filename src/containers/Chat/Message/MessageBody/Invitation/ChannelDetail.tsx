import React, { useMemo, useState } from 'react';
import { Color } from '~/constants/css';
import { css } from '@emotion/css';
import { useChatContext, useAppContext, useKeyContext } from '~/contexts';
import UserListModal from '~/components/Modals/UserListModal';
import { useRoleColor } from '~/theme/hooks/useRoleColor';

const membersLabel = 'Members';

export default function ChannelDetail({
  allMemberIds,
  channelId,
  invitationMessageId,
  members,
  sourceChannelId
}: {
  allMemberIds: number[];
  channelId: number;
  invitationMessageId: number;
  members: {
    id: number;
    username: string;
    profilePicUrl: string;
  }[];
  sourceChannelId: number;
}) {
  const nextMemberCursor = useChatContext(
    (v) => v.state.channelsObj[channelId]?.nextMemberCursor
  );
  const userId = useKeyContext((v) => v.myState.userId);
  const linkRole = useRoleColor('link', {
    fallback: 'logoBlue'
  });
  const loadMoreChannelMembers = useAppContext(
    (v) => v.requestHelpers.loadMoreChannelMembers
  );
  const onLoadMoreChannelMembers = useChatContext(
    (v) => v.actions.onLoadMoreChannelMembers
  );
  const [userListModalShown, setUserListModalShown] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const more = Math.max(0, (allMemberIds?.length || 0) - 3);
  const shownNames = (members || [])
    .slice(0, 3)
    .map((member) => member?.username)
    .filter(Boolean);
  const loadMoreButtonShown = nextMemberCursor === undefined
    ? (members?.length || 0) < (allMemberIds?.length || 0)
    : nextMemberCursor !== null;
  const linkColor = useMemo(
    () => linkRole.getColor() || Color.logoBlue(),
    [linkRole]
  );
  const andMoreLabel = useMemo(() => {
    return `and ${more} more`;
  }, [more]);

  if (!shownNames.length && !more) return null;

  return (
    <div
      className={css`
        color: ${Color.darkerGray()};
        font-size: 1.3rem;
        font-weight: 700;
        line-height: 1.45;
        overflow-wrap: anywhere;
      `}
    >
      {membersLabel}: {shownNames.join(', ')}
      {more > 0 && (
        <>
          {' '}
          <button
            type="button"
            data-quote-own-click
            aria-label={`${andMoreLabel} members`}
            className={css`
              padding: 0;
              border: 0;
              background: none;
              font: inherit;
              cursor: pointer;
              color: ${linkColor};
              &:hover {
                text-decoration: underline;
              }
            `}
            onClick={() => setUserListModalShown(true)}
          >
            {andMoreLabel}
          </button>
        </>
      )}
      {userListModalShown && (
        <UserListModal
          onHide={() => setUserListModalShown(false)}
          title="Members"
          users={members}
          loadMoreButtonShown={loadMoreButtonShown}
          onLoadMore={handleLoadMore}
          loadingMore={loadingMore}
        />
      )}
    </div>
  );

  async function handleLoadMore() {
    if (loadingMore || nextMemberCursor === null) return;
    setLoadingMore(true);
    try {
      const page = await loadMoreChannelMembers({
        channelId,
        memberCursor: nextMemberCursor ?? 0,
        isForInvitation: true,
        invitationSourceChannelId: sourceChannelId,
        invitationMessageId
      });
      onLoadMoreChannelMembers({
        channelId,
        userId,
        page,
        requested: { nextMemberCursor, members, allMemberIds }
      });
    } catch (error) {
      console.error('Error loading invitation members:', error);
    } finally {
      setLoadingMore(false);
    }
  }
}
