import React, { useEffect } from 'react';
import { css } from '@emotion/css';
import Modal from '~/components/Modal';
import Button from '~/components/Button';
import BranchSubmitToOwnerPanel from '~/containers/Build/Editor/BranchSubmitToOwnerPanel';
import BranchMainStatus from './BranchMainStatus';
import type { ProjectChannelState } from './types';
import type { useBranchMainUpdate } from './useBranchMainUpdate';

export default function BranchSuggestionDialog({
  build,
  link,
  branchBuildId,
  requestedRevision,
  main,
  onOpen,
  onClose
}: {
  build: ProjectChannelState['build'];
  link: NonNullable<ProjectChannelState['link']>;
  branchBuildId: number;
  requestedRevision?: string;
  main: NonNullable<ReturnType<typeof useBranchMainUpdate>>;
  onOpen: () => void;
  onClose: () => void;
}) {
  // Main or the draft can change while a chat stays open, even if no
  // activity event arrived. Refresh before the member reviews this version.
  const { onCheck } = main;
  useEffect(() => onCheck(), [onCheck]);
  const changed = requestedRevision && requestedRevision !== main.revisionHash;
  const ready = main.status === 'current';
  return (
    <Modal
      modalKey="BranchSuggestionDialog"
      isOpen
      onClose={onClose}
      size="md"
      title="Suggest to Main"
      closeOnBackdropClick
      footer={
        <Button variant="ghost" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className={bodyClass}>
        {!ready && (
          <BranchMainStatus
            status={main.status}
            onCheck={main.onCheck}
            onUpdate={main.onUpdate}
            onOpen={onOpen}
          />
        )}
        {ready && !main.revisionHash ? (
          <p role="status">There are no saved changes to suggest yet.</p>
        ) : null}
        {main.revisionHash && (ready || main.status === 'checking') ? (
          <div hidden={!ready}>
            <p role="status">
              {changed ? 'Your branch has changed since this reply. ' : ''}
              Branch v{main.version} · Sharing sends your saved changes to{' '}
              {build.ownerUsername || 'the owner'} for review. Main stays
              unchanged.
            </p>
            <BranchSubmitToOwnerPanel
              key={main.revisionHash}
              rootBuildId={build.id}
              branchBuildId={branchBuildId}
              ownerUserId={build.ownerId}
              ownerUsername={build.ownerUsername}
              revisionHash={main.revisionHash}
              hasWorkToSend
              chatTarget={{
                channelId: link.channelId,
                bindingId: link.id,
                onRefresh: main.onCheck
              }}
            />
          </div>
        ) : null}
      </div>
    </Modal>
  );
}

const bodyClass = css`
  width: 100%;
  min-width: 0;
  container-type: inline-size;
  color: #334155;
  font-size: 1.45rem;
  line-height: 1.5;
  text-align: left;
  overflow-wrap: anywhere;
  button {
    min-height: 4.4rem;
  }
  textarea {
    min-height: 7rem;
    font-size: 1.6rem;
  }
  p {
    margin: 0 0 1.2rem;
  }
`;
