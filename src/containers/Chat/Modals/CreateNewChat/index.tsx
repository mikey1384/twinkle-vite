import React from 'react';
import Modal from '~/components/Modal';
import RegularMenu from './RegularMenu';
import { useKeyContext } from '~/contexts';
import ErrorBoundary from '~/components/ErrorBoundary';
import { chatFormModalClass } from '../chatFormStyles';

export default function CreateNewChatModal({
  creatingChat,
  onHide,
  onDone
}: {
  creatingChat: boolean;
  onHide: () => void;
  onDone: (v: any) => void;
}) {
  const userId = useKeyContext((v) => v.myState.userId);

  return (
    <ErrorBoundary componentPath="Chat/Modals/CreateNewChat">
      <Modal
        modalKey="CreateNewChat"
        isOpen
        aria-label="Create a chat"
        className={chatFormModalClass}
        showCloseButton={!creatingChat}
        onClose={() => { if (!creatingChat) onHide(); }}
        closeOnEscape={!creatingChat}
        closeOnBackdropClick={!creatingChat}
        hasHeader={false}
        bodyPadding={0}
      >
        <React.Fragment key={userId}>
          <RegularMenu
            creatingChat={creatingChat}
            onHide={onHide}
            onDone={onDone}
          />
        </React.Fragment>
      </Modal>
    </ErrorBoundary>
  );
}
