import React from 'react';
import { cx } from '@emotion/css';
import FriendButton, { type FriendState } from '~/components/FriendButton';
import Icon from '~/components/Icon';
import TactileActionButton, {
  getTactileActionClass
} from '~/components/ContentActions/TactileActionButton';
import useOpenDirectMessage, {
  type DirectMessageRecipient
} from '~/helpers/hooks/useOpenDirectMessage';
import usePendingAction from '~/helpers/hooks/usePendingAction';

// Message + friend, the two things you can do with another member. Every
// surface that offers them as buttons renders this; the host lays them out
// (they are plain siblings in its row) and passes classes for size and place.
export default function MemberActions({
  buttonClassName,
  componentPath,
  friendClassName,
  member,
  messageClassName,
  messageLabel,
  preselectChannel
}: {
  buttonClassName?: string;
  componentPath: string;
  friendClassName?: (state: FriendState) => string | undefined;
  member: DirectMessageRecipient;
  messageClassName?: string;
  messageLabel: string;
  preselectChannel?: boolean;
}) {
  const openDirectMessage = useOpenDirectMessage(componentPath);
  const { pendingAction, runAction } = usePendingAction();
  const opening = !!pendingAction;

  return (
    <>
      {/* the one calm accent in the row */}
      <TactileActionButton
        variant="accent"
        className={cx(buttonClassName, messageClassName)}
        loading={opening}
        disabled={!member.username}
        onClick={handleMessageClick}
      >
        {opening ? null : <Icon icon="comments" />}
        <span>{messageLabel}</span>
      </TactileActionButton>
      <FriendButton
        userId={member.id}
        variant="panel"
        buttonProps={getFriendButtonProps}
      />
    </>
  );

  function handleMessageClick() {
    return runAction('openDirectMessage', () =>
      openDirectMessage(member, { preselectChannel })
    );
  }

  // Neutral until there is a link; "Friends" / "Requested" get the soft tint.
  function getFriendButtonProps(state: FriendState) {
    return {
      uppercase: false,
      className: getTactileActionClass({
        variant:
          state === 'friends' || state === 'requested'
            ? 'accentTint'
            : 'neutral',
        className: cx(buttonClassName, friendClassName?.(state))
      })
    };
  }
}
