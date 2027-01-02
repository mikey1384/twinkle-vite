import React, { useId, useRef, useState } from 'react';
import Modal from '~/components/Modal';
import Button, { type ButtonColor } from '~/components/Button';
import { Color } from '~/constants/css';
import { describeContentMutationError } from '~/helpers/contentPermissions';

const areYouSureLabel = 'Are you sure?';
const cancelLabel = 'Cancel';
const confirmLabel = 'Confirm';

export default function ConfirmModal({
  disabled = false,
  description = areYouSureLabel,
  descriptionFontSize = '1.55rem',
  onHide,
  title,
  onConfirm,
  confirmButtonColor = 'theme',
  confirmButtonLabel = confirmLabel,
  isReverseButtonOrder,
  modalOverModal: _modalOverModal = false,
  modalLevel,
  portalTarget
}: {
  disabled?: boolean;
  description?: any;
  descriptionFontSize?: string;
  onHide: () => void;
  title: any;
  onConfirm: () => void | Promise<unknown>;
  confirmButtonColor?: ButtonColor;
  confirmButtonLabel?: string;
  isReverseButtonOrder?: boolean;
  modalOverModal?: boolean;
  modalLevel?: number;
  // mount inside this element instead of #modal (a fixed page above it)
  portalTarget?: HTMLElement;
}) {
  const id = useId();
  const [submitting, setSubmitting] = useState(false);
  const [failure, setFailure] = useState('');
  const submittingRef = useRef(false);
  const handleClose = () => {
    if (!submittingRef.current) onHide();
  };
  return (
    <Modal
      modalKey="ConfirmModal"
      isOpen
      portalTarget={portalTarget}
      onClose={handleClose}
      hasHeader
      title={title}
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-description`}
      size="sm"
      modalLevel={modalLevel}
      closeOnBackdropClick={!submitting}
      closeOnEscape={!submitting}
      showCloseButton={!submitting}
      footer={
        isReverseButtonOrder ? (
          <>
            <Button
              loading={submitting}
              disabled={disabled}
              style={{ marginRight: '0.8rem' }}
              color={confirmButtonColor}
              onClick={handleConfirm}
            >
              {confirmButtonLabel}
            </Button>
            <Button variant="ghost" disabled={submitting} onClick={handleClose}>
              {cancelLabel}
            </Button>
          </>
        ) : (
          <>
            <Button
              variant="ghost"
              disabled={submitting}
              style={{ marginRight: '0.8rem' }}
              onClick={handleClose}
            >
              {cancelLabel}
            </Button>
            <Button
              loading={submitting}
              disabled={disabled}
              color={confirmButtonColor}
              onClick={handleConfirm}
            >
              {confirmButtonLabel}
            </Button>
          </>
        )
      }
    >
      <div
        id={`${id}-description`}
        style={{
          fontSize: descriptionFontSize,
          lineHeight: 1.55,
          color: '#475569',
          padding: '0.6rem 0 1rem',
          textAlign: 'left',
          overflowWrap: 'anywhere'
        }}
      >
        {description}
        {failure ? (
          <p
            role="alert"
            style={{
              margin: '1rem 0 0',
              fontSize: '1.4rem',
              textAlign: 'center',
              color: Color.rose()
            }}
          >
            {failure}
          </p>
        ) : null}
      </div>
    </Modal>
  );

  // The window stays, busy, until onConfirm's promise settles, and says so when
  // it failed. Callers return the work and close the window after it: one that
  // closed first hid a five-second delete, and Mikey pressed it four times
  // (2027-01-02).
  async function handleConfirm() {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setFailure('');
    try {
      setSubmitting(true);
      await onConfirm();
    } catch (error) {
      console.error(error);
      setFailure(
        describeContentMutationError(
          error,
          "That didn't go through. Please try again."
        )
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }
}
