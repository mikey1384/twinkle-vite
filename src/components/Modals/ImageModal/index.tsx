import useEditPolish from '~/helpers/hooks/useEditPolish';
import React, { useMemo, useRef, useState } from 'react';
import Button from '~/components/Button';
import Modal from '~/components/Modal';
import Caption from './Caption';
import ImageEditModal from './ImageEditModal';
import Icon from '~/components/Icon';
import { useAppContext, useContentContext } from '~/contexts';
import {
  exceedsCharLimit,
  stringIsEmpty,
  finalizeEmoji,
  generateFileName,
  getPlainPreviewText
} from '~/helpers/stringHelpers';
import { v1 as uuidv1 } from 'uuid';
import type { UploadCompletionMeta } from '~/types';
import { downloadImage } from '~/helpers/imageHelpers';
import { Color } from '~/constants/css';
import {
  canReplaceContentAttachment,
  describeContentMutationError,
  RECOMMENDER_PROTECTION_NOTICE
} from '~/helpers/contentPermissions';

export default function ImageModal({
  caption = '',
  editedAt,
  isAiPolished,
  altText,
  hasCaption,
  onEditCaption,
  onHide,
  fileName,
  src,
  downloadSrc,
  downloadable = true,
  userIsUploader = false,
  contentType,
  contentId,
  isReplaceable,
  attachmentLocked = false,
  extraActions,
  editedImageAction,
  onEditEvent,
  className
}: {
  caption?: string;
  editedAt?: number;
  isAiPolished?: boolean;
  altText?: string;
  hasCaption?: boolean;
  onEditCaption?: (caption: string, polishOriginal?: string) => void | Promise<void>;
  onHide: () => void;
  fileName?: string;
  src: string;
  downloadSrc?: string;
  downloadable?: boolean;
  userIsUploader?: boolean;
  contentType?: string;
  contentId?: number;
  isReplaceable?: boolean;
  // a higher-level recommender protects the post: Change Image is a write
  // the API refuses. Viewing, downloading and Edit Image (a separate copy)
  // stay available.
  attachmentLocked?: boolean;
  extraActions?: React.ReactNode;
  // Edit Image's result can replace the owner's picture (Picture Day); the
  // viewer closes once it has
  editedImageAction?: {
    label: string;
    onUse: (requestId: string) => Promise<string | null>;
    editSource?: { responseId: number; path: string };
  };
  onEditEvent?: (event: 'opened' | 'started' | 'completed' | 'failed') => void;
  className?: string;
}) {
  const uploadFile = useAppContext((v) => v.requestHelpers.uploadFile);
  const saveFileData = useAppContext((v) => v.requestHelpers.saveFileData);
  const replaceSubjectAttachment = useAppContext(
    (v) => v.requestHelpers.replaceSubjectAttachment
  );
  const replaceCommentAttachment = useAppContext(
    (v) => v.requestHelpers.replaceCommentAttachment
  );
  const onEditContent = useContentContext((v) => v.actions.onEditContent);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [editedCaption, setEditedCaption] = useState(caption || '');
  const writing = useEditPolish(editedCaption, setEditedCaption);
  const [isEditing, setIsEditing] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [replaceError, setReplaceError] = useState('');
  // the author's own lock is never set (callers name the owner), so an author
  // keeps Change Image on their recommended post
  const canReplace = canReplaceContentAttachment({
    isReplaceable,
    contentType,
    contentId,
    userIsUploader,
    attachmentLocked
  });
  // read at each step of a replacement, so protection that arrives while the
  // file picker is open stops it before anything is uploaded
  const canReplaceRef = useRef(canReplace);
  canReplaceRef.current = canReplace;
  const captionExceedChatLimit = useMemo(
    () =>
      exceedsCharLimit({
        contentType: 'comment',
        text: editedCaption
      }),
    [editedCaption]
  );

  const modalHeight = useMemo(
    () => (hasCaption ? 'min(92vh, calc(80vh + 6rem))' : '80vh'),
    [hasCaption]
  );

  return (
    <Modal
      modalKey="ImageModal"
      className={className}
      isOpen
      onClose={onHide}
      hasHeader={!!fileName}
      title={fileName}
      size="lg"
      style={{
        height: modalHeight,
        maxHeight: '95vh',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center'
      }}
      footer={
        <>
          {extraActions}
          {downloadable && (
            <Button
              color="orange"
              loading={downloading}
              onClick={handleDownload}
            >
              <Icon icon="download" />
              <span style={{ marginLeft: '0.5rem' }}>Download</span>
            </Button>
          )}
          {downloadError && (
            <span
              role="alert"
              style={{ color: Color.rose(), fontWeight: 600 }}
            >
              {downloadError}
            </span>
          )}
          {replaceError && (
            <span role="alert" style={{ color: Color.rose(), fontWeight: 600 }}>
              {replaceError}
            </span>
          )}
          {canReplace && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handleReplace}
              />
              <Button
                color="purple"
                loading={replacing}
                onClick={() => fileInputRef.current?.click()}
              >
                <Icon icon="exchange-alt" />
                <span style={{ marginLeft: '0.7rem' }}>Change Image</span>
              </Button>
            </>
          )}
          <Button
            color="blue"
            onClick={() => {
              setIsEditModalOpen(true);
              onEditEvent?.('opened');
            }}
          >
            <Icon icon="pencil-alt" />
            <span style={{ marginLeft: '0.5rem' }}>Edit Image</span>
          </Button>
          {hasCaption &&
            !stringIsEmpty(caption) &&
            userIsUploader &&
            !isEditing && (
              <Button variant="ghost" onClick={() => setIsEditing(true)}>
                <Icon icon="pencil-alt" />
                <span style={{ marginLeft: '0.7rem' }}>Edit Caption</span>
              </Button>
            )}
          {hasCaption && isEditing && (
            <Button
              variant="ghost"
              onClick={() => {
                setIsEditing(false);
                writing.restore();
                setEditedCaption(caption || '');
              }}
            >
              Cancel
            </Button>
          )}
          {hasCaption &&
            editedCaption !== caption &&
            !(stringIsEmpty(caption) && stringIsEmpty(editedCaption)) && (
              <Button
                disabled={!!captionExceedChatLimit || writing.pending || !!writing.preview || !userIsUploader}
                style={{ marginLeft: '1rem' }}
                color="green"
                loading={submitting}
                onClick={async () => {
                  setSubmitting(true);
                  try {
                    await onEditCaption?.(finalizeEmoji(editedCaption), writing.original);
                    writing.restore();
                    setIsEditing(false);
                  } catch (error) {
                    console.error(error);
                  } finally {
                    setSubmitting(false);
                  }
                }}
              >
                {stringIsEmpty(caption) ? 'Submit Caption' : 'Apply Changes'}
              </Button>
            )}
          <Button
            style={{ marginLeft: '1rem' }}
            variant="ghost"
            onClick={onHide}
          >
            Close
          </Button>
        </>
      }
    >
      <div
        style={{
          margin: 'auto',
          alignSelf: 'center',
          width: '100%',
          maxHeight: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          gap: 'clamp(2rem, 4vh, 4rem)'
        }}
      >
        <div
          style={{
            width: '100%',
            flex: '0 1 auto',
            maxHeight: hasCaption ? '60vh' : '70vh',
            minHeight: 0,
            display: 'flex',
            height: '100%',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 'clamp(1rem, 3vh, 3rem) 0',
            boxSizing: 'border-box'
          }}
        >
          <img
            alt={altText || getPlainPreviewText(caption) || fileName || 'Full-size image'}
            loading="lazy"
            style={{
              maxWidth: '100%',
              marginTop: '1rem',
              height: '100%',
              maxHeight: '60vh',
              width: 'auto',
              objectFit: 'contain'
            }}
            src={src}
          />
        </div>
        {hasCaption && (
          <div
            style={{
              width: '100%',
              display: 'flex',
              justifyContent: 'center',
              marginTop: '1rem'
            }}
          >
            <Caption
              writing={writing}
              submitting={submitting}
              editedAt={editedAt}
              isAiPolished={isAiPolished}
              editedCaption={editedCaption}
              onSetEditedCaption={setEditedCaption}
              isEditing={isEditing}
              caption={caption}
              userIsUploader={userIsUploader}
              style={{
                marginTop: 0,
                textAlign: 'center',
                maxWidth: '100%'
              }}
            />
          </div>
        )}
      </div>
      {isEditModalOpen && (
        <ImageEditModal
          imageUrl={src}
          onClose={() => setIsEditModalOpen(false)}
          onEditEvent={onEditEvent}
          editedImageAction={
            editedImageAction && {
              label: editedImageAction.label,
              editSource: editedImageAction.editSource,
              onUse: async (requestId) => {
                const useError = await editedImageAction.onUse(requestId);
                if (!useError) {
                  setIsEditModalOpen(false);
                  onHide();
                }
                return useError;
              }
            }
          }
        />
      )}
    </Modal>
  );

  async function handleDownload() {
    setDownloading(true);
    setDownloadError('');
    try {
      await downloadImage(downloadSrc || src, fileName);
    } catch (error) {
      console.error('Failed to download image:', error);
      setDownloadError('Download failed. Please try again.');
    } finally {
      setDownloading(false);
    }
  }

  async function handleReplace(event: React.ChangeEvent<HTMLInputElement>) {
    try {
      const selected = event.target.files?.[0];
      event.target.value = '';
      if (!selected || !contentId) return;
      setReplaceError('');
      if (!canReplaceRef.current) {
        setReplaceError(RECOMMENDER_PROTECTION_NOTICE);
        return;
      }
      setReplacing(true);
      const appliedFileName = generateFileName(selected.name);
      const filePath = uuidv1();
      let uploadId = '';
      let uploadToken = '';
      await uploadFile({
        context: contentType === 'chat' ? 'chat' : 'feed',
        fileName: appliedFileName,
        filePath,
        file: selected,
        onUploadCompletedMeta: (meta: UploadCompletionMeta) => {
          uploadId = meta.uploadId;
          uploadToken = meta.uploadToken;
        },
        onUploadProgress: () => {}
      });
      await saveFileData({
        fileName: appliedFileName,
        filePath,
        actualFileName: selected.name,
        rootType:
          contentType === 'subject'
            ? 'subject'
            : contentType === 'comment'
              ? 'comment'
              : 'chat',
        uploadId,
        uploadToken
      });
      if (!canReplaceRef.current) {
        // protection arrived during the upload: stop before the swap
        throw Object.assign(new Error(RECOMMENDER_PROTECTION_NOTICE), {
          status: 403,
          code: 'HIGHER_LEVEL_RECOMMENDER'
        });
      }
      if (contentType === 'subject') {
        const {
          filePath: replacedFilePath,
          fileName: replacedFileName,
          fileSize: replacedFileSize,
          thumbUrl
        } = await replaceSubjectAttachment({
          subjectId: contentId,
          filePath,
          fileName: appliedFileName,
          fileSize: selected.size
        });
        onEditContent({
          data: {
            filePath: replacedFilePath,
            fileName: replacedFileName,
            fileSize: replacedFileSize,
            thumbUrl
          },
          contentType: 'subject',
          contentId
        });
      } else if (contentType === 'comment') {
        const {
          filePath: replacedFilePath,
          fileName: replacedFileName,
          fileSize: replacedFileSize,
          thumbUrl
        } = await replaceCommentAttachment({
          commentId: contentId,
          filePath,
          fileName: appliedFileName,
          fileSize: selected.size
        });
        onEditContent({
          data: {
            filePath: replacedFilePath,
            fileName: replacedFileName,
            fileSize: replacedFileSize,
            thumbUrl
          },
          contentType: 'comment',
          contentId
        });
      }
      setReplacing(false);
      onHide();
    } catch (error) {
      console.error(error);
      setReplacing(false);
      setReplaceError(
        describeContentMutationError(
          error,
          'Could not change the image. Please try again.'
        )
      );
    }
  }
}
