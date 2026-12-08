import React, { useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import ProfilePic from '~/components/ProfilePic';
import Loading from '~/components/Loading';
import BlockUserModal from '~/components/ChatSafety/BlockUserModal';
import useBlockedUsers from '~/helpers/hooks/useBlockedUsers';
import ItemPanel from './ItemPanel';
import { mobileMaxWidth } from '~/constants/css';

// Settings > Blocked members: the canonical list, each with a confirmed Unblock.
export default function BlockedUsersItem() {
  const blockList = useBlockedUsers();
  const [unblockTarget, setUnblockTarget] = useState<{
    id: number;
    username: string;
  } | null>(null);

  return (
    <div data-scroll-anchor-id="home-settings:blocked-members">
      <ItemPanel
        itemKey="blockedUsers"
        itemName="Blocked members"
        itemDescription="Blocked members can’t message you, and their messages in group chats are hidden for you. They aren’t told. To block someone, open their profile or your chat with them and choose Block."
        showDescriptionWhenUnlocked
      >
        {blockList.status === 'loading' || blockList.status === 'idle' ? (
          <Loading style={{ height: '6rem' }} />
        ) : blockList.status === 'error' ? (
          <p className={statusCopyClass}>
            Your blocked members couldn’t be loaded. Please try again later.
          </p>
        ) : blockList.blockedUsers.length === 0 ? (
          <p className={emptyClass}>You haven’t blocked anyone.</p>
        ) : (
          <ul className={listClass}>
            {blockList.blockedUsers.map((user) => (
              <li key={user.id} className={rowClass}>
                <ProfilePic
                  userId={user.id}
                  profilePicUrl={user.profilePicUrl || undefined}
                  style={{ width: '3.6rem', flex: '0 0 auto' }}
                />
                <span className={nameClass}>{user.username || 'Member'}</span>
                <Button
                  variant="outline"
                  color="neutral"
                  shape="rounded"
                  size="sm"
                  onClick={() =>
                    setUnblockTarget({ id: user.id, username: user.username })
                  }
                >
                  Unblock
                </Button>
              </li>
            ))}
          </ul>
        )}
        {unblockTarget && (
          <BlockUserModal
            user={unblockTarget}
            mode="unblock"
            onHide={() => setUnblockTarget(null)}
          />
        )}
      </ItemPanel>
    </div>
  );
}

const statusCopyClass = css`
  margin: 0;
  color: #475569;
  font-size: 1.4rem;
  line-height: 1.5;
`;

const emptyClass = css`
  margin: 0;
  color: #64748b;
  font-size: 1.4rem;
  font-weight: 500;
`;

const listClass = css`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
`;

const rowClass = css`
  display: flex;
  align-items: center;
  gap: 1.1rem;
  padding: 0.9rem 1.15rem;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  background: #f8fafc;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0.85rem 1rem;
  }
`;

const nameClass = css`
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--tw-ink, #0f172a);
`;
