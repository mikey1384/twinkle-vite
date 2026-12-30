import React, { useEffect, useState } from 'react';
import ModalFooter from '~/components/Modal/Footer';
import Modal from '~/components/Modal';
import Button from '~/components/Button';
import { useKeyContext } from '~/contexts';
import ChatPeoplePicker, { ChatInvitePerson } from './ChatPeoplePicker';
import useChatDialogRequest from './useChatDialogRequest';
import { chatFormClass, chatFormModalClass } from './chatFormStyles';

// The server sends at most this many invitation cards per request
// (POST /chat/invitation).
const MAX_INVITATION_RECIPIENTS = 50;

// When the server says no, it says why (chat requests carry its words as
// `message`, with the status). Any other failure keeps the general message.
function refusal(error: any) {
  const { status, message } = error || {};
  return status >= 400 &&
    status < 500 &&
    typeof message === 'string' &&
    message !== 'An unexpected error occurred' &&
    !message.trim().startsWith('<')
    ? message.trim()
    : undefined;
}

export default function InviteUsersModal({ selectedChannelId, onDone, onHide, currentChannel }: {
  currentChannel: any;
  onDone: (data: any) => void | Promise<void>;
  onHide: () => void;
  selectedChannelId: number;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const doneColor = useKeyContext((v) => v.theme.done.color);
  const [selectedUsers, setSelectedUsers] = useState<ChatInvitePerson[]>([]);
  const request = useChatDialogRequest(userId + ':' + selectedChannelId);
  const overInvitationLimit =
    selectedUsers.length > MAX_INVITATION_RECIPIENTS;
  useEffect(() => {
    setSelectedUsers([]);
  }, [userId, selectedChannelId]);

  return <Modal modalKey="InviteUsers" isOpen aria-label="Invite people to this channel"
    className={chatFormModalClass} showCloseButton={!request.busy}
    onClose={() => { if (!request.pending.current) onHide(); }}
    closeOnEscape={!request.busy} closeOnBackdropClick={!request.busy} hasHeader={false} bodyPadding={0}>
    <section className={chatFormClass}>
      <header><h2>Invite people</h2><p className="description">Choose who you’d like to join the conversation.</p></header>
      <main>
        <ChatPeoplePicker autoFocus key={userId + ':' + selectedChannelId} channelId={selectedChannelId} selected={selectedUsers}
          onChange={setSelectedUsers} disabled={request.busy} excludedIds={currentChannel?.allMemberIds || []} />
        {overInvitationLimit && <p className="error" role="alert">You can invite up to {MAX_INVITATION_RECIPIENTS} people at a time.</p>}
        {request.error && <p ref={request.errorRef} id={request.errorId} className="error" role="alert">{request.error}</p>}
      </main>
      <ModalFooter>
        <Button variant="ghost" disabled={request.busy} onClick={onHide}>Cancel</Button>
        <Button color={doneColor}
          loading={request.busy}
          disabled={!selectedUsers.length || overInvitationLimit} aria-busy={request.busy} aria-describedby={request.error ? request.errorId : undefined} aria-label={request.busy ? 'Inviting people' : 'Invite selected people'}
          onClick={handleDone}>{request.busy ? 'Inviting…' : 'Invite people'}</Button>
      </ModalFooter>
    </section>
  </Modal>;

  async function handleDone() {
    if (!selectedUsers.length || overInvitationLimit) return;
    await request.run('Couldn’t finish inviting these people. Your selection is kept. Please try again.', async (isCurrent) => {
      await onDone({ users: selectedUsers, canApply: isCurrent });
    }, refusal);
  }
}
