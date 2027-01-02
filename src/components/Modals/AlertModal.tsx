import React from 'react';
import Modal from '~/components/Modal';
import Button from '~/components/Button';

export default function AlertModal({
  isOpen = true,
  onHide,
  modalLevel,
  title,
  content
}: {
  isOpen?: boolean;
  onHide: () => void;
  modalLevel?: number;
  title: string;
  content: string | React.ReactNode;
}) {

  return (
    <Modal
      modalKey="AlertModal"
      isOpen={isOpen}
      onClose={onHide}
      title={title}
      size="sm"
      modalLevel={modalLevel}
      footer={
        <Button
          variant="ghost"
          color="theme"
          onClick={onHide}
        >
          OK
        </Button>
      }
    >
      <div
        style={{
          textAlign: 'center',
          padding: '1rem 0',
          minHeight: '4rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
        {content}
      </div>
    </Modal>
  );
}
