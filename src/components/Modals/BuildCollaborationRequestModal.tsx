import React from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import Modal from '~/components/Modal';
import Textarea from '~/components/Texts/Textarea';
import { Color } from '~/constants/css';
import { joinTeamChatCopy } from '~/helpers/teamMembership';

import type { BuildViewerCollaborationRequest as CollaborationRequest } from '~/helpers/buildSummaryHelpers';

const footerClass = css`
  display: flex;
  justify-content: flex-end;
  gap: 0.65rem;
  flex-wrap: wrap;
`;

const bodyClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  width: 100%;
`;

const pendingStatusClass = css`
  color: ${Color.darkGray()};
  font-weight: 800;
  line-height: 1.4;
`;

const invitedStatusClass = css`
  color: ${Color.logoBlue()};
  font-weight: 800;
  line-height: 1.4;
`;

const requestPromptClass = css`
  color: ${Color.darkGray()};
  font-weight: 700;
  line-height: 1.45;
`;

const hiddenRequestClass = css`
  color: ${Color.darkGray(0.7)};
  font-size: 1.1rem;
  font-weight: 700;
`;

const errorClass = css`
  color: #be123c;
  font-weight: 800;
`;

export default function CollaborationRequestModal({
  buildId,
  canJoin,
  teamMembership,
  accepted,
  error,
  loading,
  unavailable,
  message,
  modalKey,
  request,
  onAcceptInvite,
  onCancelRequest,
  onClose,
  onDeclineInvite,
  onMessageChange,
  onOpenWorkspace,
  onSubmitRequest
}: {
  buildId: number;
  canJoin: boolean;
  teamMembership: boolean;
  accepted: boolean;
  error: string;
  loading: boolean;
  unavailable: boolean;
  message: string;
  modalKey?: string;
  request: CollaborationRequest | null;
  onAcceptInvite: () => void;
  onCancelRequest: () => void;
  onClose: () => void;
  onDeclineInvite: () => void;
  onMessageChange: (message: string) => void;
  onOpenWorkspace: () => void;
  onSubmitRequest: () => void;
}) {
  const pending = !accepted && request?.status === 'pending';
  const invited = !accepted && request?.status === 'invited';
  return (
    <Modal
      modalKey={modalKey || `BuildRuntimeCollaborationRequestModal-${buildId}`}
      isOpen
      onClose={loading ? () => {} : onClose}
      closeOnBackdropClick={false}
      title={
        accepted
          ? 'Team workspace'
          : invited || canJoin
            ? 'Join team'
            : 'Ask to join'
      }
      size="sm"
      footer={
        <div className={footerClass}>
          <Button variant="ghost" disabled={loading} onClick={onClose}>
            Close
          </Button>
          {pending ? (
            <Button
              color="darkerGray"
              variant="outline"
              loading={loading}
              disabled={loading || unavailable}
              onClick={onCancelRequest}
            >
              Cancel request
            </Button>
          ) : null}
          {invited ? (
            <>
              <Button
                color="darkerGray"
                variant="outline"
                loading={loading}
                disabled={loading || unavailable}
                onClick={onDeclineInvite}
              >
                Decline
              </Button>
              <Button
                color="logoBlue"
                loading={loading}
                disabled={loading || unavailable}
                onClick={onAcceptInvite}
              >
                Join team
              </Button>
            </>
          ) : accepted ? (
            <Button
              color="logoBlue"
              loading={loading}
              disabled={loading || unavailable}
              onClick={onOpenWorkspace}
            >
              Open workspace
            </Button>
          ) : !pending || canJoin ? (
            <Button
              color="pink"
              loading={loading}
              disabled={loading || unavailable}
              onClick={onSubmitRequest}
            >
              {canJoin ? 'Join team' : 'Send join request'}
            </Button>
          ) : null}
        </div>
      }
    >
      <div className={bodyClass}>
        {teamMembership && (canJoin || invited) ? (
          <div className={requestPromptClass}>{joinTeamChatCopy}</div>
        ) : canJoin ? (
          <div className={requestPromptClass}>
            Join now to see the project code and work on your own branch. The
            owner reviews your changes.
          </div>
        ) : pending ? (
          <div className={pendingStatusClass}>
            Your request has been sent. The owner can accept or decline it.
          </div>
        ) : invited ? (
          <div className={invitedStatusClass}>
            The owner invited you to join the team for this Build.
          </div>
        ) : accepted ? (
          <div className={invitedStatusClass}>
            You&apos;re on the team. Open the workspace to start a branch.
          </div>
        ) : (
          <div className={requestPromptClass}>
            Ask the owner if you can join the team.
          </div>
        )}
        {!canJoin && !accepted && !invited ? (
          <Textarea
            value={message}
            onChange={(event) => onMessageChange(event.target.value)}
            disabled={pending || loading || unavailable}
            maxLength={1000}
            minRows={4}
            maxRows={8}
            placeholder="Optional message"
          />
        ) : null}
        {!canJoin && request?.ownerHidden ? (
          <div className={hiddenRequestClass}>
            This request is saved in the owner&apos;s hidden request list.
          </div>
        ) : null}
        {error ? <div className={errorClass}>{error}</div> : null}
      </div>
    </Modal>
  );
}
