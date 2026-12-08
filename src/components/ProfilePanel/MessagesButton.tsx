import React from 'react';
import Icon from '~/components/Icon';
import TactileActionButton from '~/components/ContentActions/TactileActionButton';
import { actionCountClass } from './styles';

export default function MessagesButton({
  commentsShown,
  loading,
  profileId,
  myId,
  onMessagesButtonClick,
  numMessages,
  style,
  className
}: {
  commentsShown: boolean;
  loading: boolean;
  profileId: number;
  myId: number;
  onMessagesButtonClick: () => void;
  numMessages: number;
  style?: React.CSSProperties;
  className?: string;
}) {
  const isOwnProfile = profileId === myId;
  const count = Number(numMessages) || 0;
  const countShown = count > 0 && !commentsShown;
  const label = isOwnProfile
    ? `Message${countShown && count > 1 ? 's' : ''}`
    : 'Leave Message';

  return (
    <TactileActionButton
      loading={loading}
      disabled={commentsShown && isOwnProfile}
      style={style}
      className={className}
      onClick={onMessagesButtonClick}
    >
      {loading ? null : <Icon icon="comment-alt" />}
      <span>{label}</span>
      {countShown ? (
        <span
          className={actionCountClass}
          aria-label={`${count} message${count === 1 ? '' : 's'}`}
        >
          {count}
        </span>
      ) : null}
    </TactileActionButton>
  );
}
