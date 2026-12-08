import React from 'react';
import ConfirmModal from '~/components/Modals/ConfirmModal';
import Modal from '~/components/Modal';
import Button from '~/components/Button';

export default function RecommendNotice({
  message,
  onDismiss,
  onConfirm,
  style
}: {
  message: string;
  onDismiss: () => void;
  onConfirm?: () => Promise<void>;
  style?: React.CSSProperties;
}) {
  if (!message) return null;
  if (onConfirm) {
    return (
      <ConfirmModal
        title="Recommend for 1,000 Coins?"
        description={message}
        descriptionFontSize="1.5rem"
        confirmButtonLabel="Spend 1,000 Coins"
        onConfirm={onConfirm}
        onHide={onDismiss}
      />
    );
  }
  return (
    <Modal
      modalKey="RecommendationNotice"
      isOpen
      title="Recommendation"
      onClose={onDismiss}
      footer={<Button onClick={onDismiss}>Dismiss</Button>}
    >
      <p role="status" style={style}>
        {message}
      </p>
    </Modal>
  );
}
