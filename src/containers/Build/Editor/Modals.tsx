import type { BuildContributionAccess } from '~/helpers/buildProjectHelpers';
import React from 'react';
import UploadModal from '~/components/Modals/UploadModal';
import UploadFileModal from '~/components/Modals/UploadFileModal';
import DescriptionModal from '~/components/Modals/BuildDescriptionModal';
import CollaborationSettingsModal from './CollaborationSettingsModal';
import ThumbnailModal, {
  type ThumbnailOption
} from './ThumbnailModal';

interface ModalsProps {
  build: {
    id: number;
    isPublic?: boolean;
    publishedArtifactVersionId?: number | null;
    collaborationMode?: 'private' | 'contribution' | 'open_source';
    contributionAccess?: BuildContributionAccess;
  };
  buildChatDraftMessage: string;
  buildChatUploadFileObj: File | File[] | null;
  buildChatUploadModalShown: boolean;
  canEditMetadata: boolean;
  canEditThumbnail: boolean;
  canShowLumineChatVisibilitySetting: boolean;
  buildDescription: string | null;
  buildTitle: string;
  collaborationSettingsModalShown: boolean;
  descriptionModalShown: boolean;
  isOwner: boolean;
  isAppOwner: boolean;
  savingDescription: boolean;
  savingThumbnail: boolean;
  sendingThumbnailToOwner: boolean;
  canSendThumbnailToOwner: boolean;
  thumbnailOwnerUsername?: string | null;
  thumbnailSentToOwnerAt: number;
  thumbnailInitialImageUrl: string | null;
  thumbnailModalShown: boolean;
  thumbnailOptions: ThumbnailOption[];
  thumbnailOptionsLoading: boolean;
  thumbnailSaveError: string;
  onCaptureThumbnailFromPreview?: () => Promise<string>;
  onCompleteBuildChatUpload: () => void;
  onCustomUploadSubmit: (args: {
    files: File[];
    caption: string;
  }) => Promise<boolean | void> | boolean | void;
  onHideBuildChatUploadFileModal: () => void;
  onHideBuildChatUploadModal: () => void;
  onHideCollaborationSettingsModal: () => void;
  onHideDescriptionModal: () => void;
  onHideThumbnailModal: () => void;
  onBuildCollaborationPatch: (
    patch: Record<string, any>,
    onlyForBuildId?: number
  ) => void;
  onSaveThumbnail: (croppedImageUrl: string | null) => Promise<void> | void;
  onSaveThumbnailAndSendToOwner: (
    croppedImageUrl: string | null
  ) => Promise<void> | void;
  onSelectBuildChatUploadFile: (file: File) => void;
  onSelectBuildChatUploadFiles: (files: File[]) => void;
  onSubmitBuildMetadata: (args: {
    title: string;
    description: string;
  }) => Promise<void> | void;
}

export default function Modals({
  build,
  buildChatDraftMessage,
  buildChatUploadFileObj,
  buildChatUploadModalShown,
  canEditMetadata,
  canEditThumbnail,
  canShowLumineChatVisibilitySetting,
  buildDescription,
  buildTitle,
  collaborationSettingsModalShown,
  descriptionModalShown,
  isOwner,
  isAppOwner,
  savingDescription,
  savingThumbnail,
  sendingThumbnailToOwner,
  canSendThumbnailToOwner,
  thumbnailOwnerUsername,
  thumbnailSentToOwnerAt,
  thumbnailInitialImageUrl,
  thumbnailModalShown,
  thumbnailOptions,
  thumbnailOptionsLoading,
  thumbnailSaveError,
  onCaptureThumbnailFromPreview,
  onCompleteBuildChatUpload,
  onCustomUploadSubmit,
  onHideBuildChatUploadFileModal,
  onHideBuildChatUploadModal,
  onHideCollaborationSettingsModal,
  onHideDescriptionModal,
  onHideThumbnailModal,
  onBuildCollaborationPatch,
  onSaveThumbnail,
  onSaveThumbnailAndSendToOwner,
  onSelectBuildChatUploadFile,
  onSelectBuildChatUploadFiles,
  onSubmitBuildMetadata
}: ModalsProps) {
  return (
    <>
      {isOwner && buildChatUploadModalShown ? (
        <UploadModal
          isOpen
          multiple
          allowMultipleGenericFileSelection
          onHide={onHideBuildChatUploadModal}
          onFileSelect={onSelectBuildChatUploadFile}
          onFilesSelect={onSelectBuildChatUploadFiles}
        />
      ) : null}
      {isOwner && buildChatUploadFileObj ? (
        <UploadFileModal
          initialCaption={buildChatDraftMessage}
          fileObj={buildChatUploadFileObj}
          onEmbed={() => {}}
          onScrollToBottom={() => {}}
          onCustomUploadSubmit={onCustomUploadSubmit}
          onUpload={onCompleteBuildChatUpload}
          onHide={onHideBuildChatUploadFileModal}
        />
      ) : null}
      {descriptionModalShown && canEditMetadata ? (
        <DescriptionModal
          initialTitle={buildTitle}
          initialDescription={buildDescription}
          loading={savingDescription}
          onHide={onHideDescriptionModal}
          onSubmit={onSubmitBuildMetadata}
        />
      ) : null}
      {collaborationSettingsModalShown && isAppOwner ? (
        <CollaborationSettingsModal
          build={build}
          canShowLumineChatVisibilitySetting={
            canShowLumineChatVisibilitySetting
          }
          onBuildPatch={onBuildCollaborationPatch}
          onHide={onHideCollaborationSettingsModal}
        />
      ) : null}
      {thumbnailModalShown && canEditThumbnail ? (
        <ThumbnailModal
          initialImageUrl={thumbnailInitialImageUrl}
          thumbnailOptions={thumbnailOptions}
          thumbnailOptionsLoading={thumbnailOptionsLoading}
          loading={savingThumbnail}
          saveError={thumbnailSaveError}
          canSendToOwner={canSendThumbnailToOwner}
          sendingToOwner={sendingThumbnailToOwner}
          sentToOwnerAt={thumbnailSentToOwnerAt}
          ownerUsername={thumbnailOwnerUsername}
          onHide={onHideThumbnailModal}
          onSave={onSaveThumbnail}
          onSaveAndSendToOwner={onSaveThumbnailAndSendToOwner}
          onCaptureFromPreview={onCaptureThumbnailFromPreview}
        />
      ) : null}
    </>
  );
}
