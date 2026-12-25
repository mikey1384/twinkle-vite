import useWritingProvenance from '~/helpers/hooks/useWritingProvenance';
import { WritingPolishButton, WritingPolishPreview } from '~/components/WritingPolish';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  stringIsEmpty,
  addEmoji,
  finalizeEmoji,
  generateFileName
} from '~/helpers/stringHelpers';
import Textarea from '~/components/Texts/Textarea';
import Button from '~/components/Button';
import Input from '~/components/Texts/Input';
import ErrorBoundary from '~/components/ErrorBoundary';
import SecretMessageInput from '~/components/Forms/SecretMessageInput';
import FileUploadStatusIndicator from '~/components/FileUploadStatusIndicator';
import { useAppContext, useContentContext, useInputContext } from '~/contexts';
import { useContentState } from '~/helpers/hooks';
import { returnImageFileFromUrl } from '~/helpers';
import { v1 as uuidv1 } from 'uuid';
import ThumbnailPicker from '~/components/ThumbnailPicker';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import { Color } from '~/constants/css';
import type { UploadCompletionMeta } from '~/types';

const cancelLabel = 'Cancel';
const submitLabel = 'Submit';

export default function SubjectInputForm({
  autoFocus,
  draftKey,
  contentId,
  contentType,
  isSubject,
  onClose,
  rows,
  titlePlaceholder,
  titleMaxChar = 300,
  descriptionMaxChar = 5000,
  descriptionPlaceholder,
  onSubmit
}: {
  autoFocus?: boolean;
  draftKey: string;
  contentId: number;
  contentType: string;
  isSubject?: boolean;
  onClose: () => void;
  rows?: any;
  titlePlaceholder?: string;
  titleMaxChar?: number;
  descriptionMaxChar?: number;
  descriptionPlaceholder?: string;
  onSubmit: any;
}) {
  const doneRole = useRoleColor('done', { fallback: 'blue' });
  const doneColor = useMemo(
    () => doneRole.getColor() || Color.blue(),
    [doneRole]
  );
  const { fileUploadProgress, uploadingFile } = useContentState({
    contentType,
    contentId
  });
  const uploadFile = useAppContext((v) => v.requestHelpers.uploadFile);
  const saveFileData = useAppContext((v) => v.requestHelpers.saveFileData);
  const uploadThumb = useAppContext((v) => v.requestHelpers.uploadThumb);
  const subjectInputForm =
    useInputContext((v) => v.state[draftKey]) || {};
  const onUpdateSecretFileUploadProgress = useContentContext(
    (v) => v.actions.onUpdateSecretFileUploadProgress
  );
  const onSetUploadingFile = useContentContext(
    (v) => v.actions.onSetUploadingFile
  );
  const onSetSubjectInputForm = useInputContext(
    (v) => v.actions.onSetSubjectInputForm
  );
  const {
    title: prevTitle = '',
    description: prevDescription = '',
    secretAnswer: prevSecretAnswer = '',
    secretAttachment: prevSecretAttachment = null
  } = subjectInputForm;
  const [title, setTitle] = useState(prevTitle);
  const titleRef = useRef(prevTitle);
  const [description, setDescription] = useState(prevDescription);
  const descriptionRef = useRef(prevDescription);
  const [secretAnswer, setSecretAnswer] = useState(prevSecretAnswer);
  const secretAnswerRef = useRef(prevSecretAnswer);
  const [secretAttachment, setSecretAttachment] =
    useState(prevSecretAttachment);
  const secretAttachmentRef = useRef(prevSecretAttachment);
  const [submitting, setSubmitting] = useState(false);
  const writing = useWritingProvenance({
    title, text: description, initial: subjectInputForm.writingActivity,
    healthDetail: 'subject',
    replaceText: (value, field) => field === 'title' ? handleSetTitle(value) : handleSetDescription(value)
  });

  const discarded = useRef(false);
  useEffect(() => {
    return function cleanUp() {
      if (discarded.current) return;
      onSetSubjectInputForm({
        draftKey,
        form: {
          writingActivity: writing.snapshot(),
          title: titleRef.current,
          description: descriptionRef.current,
          secretAnswer: secretAnswerRef.current,
          secretAttachment: secretAttachmentRef.current
        }
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <ErrorBoundary componentPath="SubjectInputForm">
      <div>
        {uploadingFile && secretAttachment ? (
          <FileUploadStatusIndicator
            style={{ fontSize: '1.7rem', fontWeight: 'bold', marginTop: 0 }}
            fileName={secretAttachment?.file?.name}
            uploadProgress={fileUploadProgress}
          />
        ) : (
          <>
            <Input
              emojiPicker
              readOnly={submitting}
              autoFocus={autoFocus}
              placeholder={titlePlaceholder}
              value={title}
              style={{
                borderColor: title.length > titleMaxChar ? 'red' : '',
                color: title.length > titleMaxChar ? 'red' : ''
              }}
              onChange={(value) => {
                writing.recordEdit(value, 'title');
                handleSetTitle(value);
              }}
              onPaste={writing.recordPaste}
              onKeyUp={(event: any) =>
                handleSetTitle(addEmoji(event.target.value))
              }
            />
            {title.length > titleMaxChar && (
              <small style={{ color: 'red', fontSize: '1.6rem' }}>
                {`Exceeded title's character limit of ${titleMaxChar} characters. You can write more in the description field below.`}
              </small>
            )}
            <div style={{ position: 'relative' }}>
              <Textarea
                emojiPicker
                style={{
                  marginTop: '1rem'
                }}
                hasError={description.length > descriptionMaxChar}
                readOnly={submitting}
                minRows={rows}
                placeholder={descriptionPlaceholder}
                value={description}
                onChange={(e: any) => {
                  writing.recordEdit(e.target.value);
                  handleSetDescription(e.target.value);
                }}
                onPaste={writing.recordPaste}
                onKeyUp={(event: any) =>
                  handleSetDescription(addEmoji(event.target.value))
                }
              />
              {description.length > descriptionMaxChar && (
                <small style={{ color: 'red', fontSize: '1.3rem' }}>
                  {`${descriptionMaxChar} character limit exceeded`}
                </small>
              )}
              <WritingPolishPreview writing={writing} disabled={submitting} />
              {isSubject && (
                <SecretMessageInput
                  autoFocus={false}
                  secretAnswer={secretAnswer}
                  secretAttachment={secretAttachment}
                  onSetSecretAnswer={handleSetSecretAnswer}
                  onSetSecretAttachment={handleSetSecretAttachment}
                  onThumbnailLoad={handleThumbnailLoad}
                />
              )}
              {secretAttachment?.thumbnails?.length > 0 && (
                <ThumbnailPicker
                  thumbnails={secretAttachment.thumbnails}
                  initialSelectedIndex={secretAttachment.selectedThumbnailIndex}
                  onSelect={(index) => {
                    handleSetSecretAttachment({
                      thumbnail: secretAttachment.thumbnails[index],
                      selectedThumbnailIndex: index
                    });
                  }}
                />
              )}
            </div>
          </>
        )}
        {(!uploadingFile || !secretAttachment) && (
          <div
            style={{
              marginTop: '1rem',
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.8rem'
            }}
          >
            {/* Polish sits on the footer with the actions, not an orphan row */}
            {!uploadingFile && (
              <WritingPolishButton writing={writing} disabled={submitting} />
            )}
            <span style={{ flex: 1 }} />
            <Button
              variant="ghost"
              style={{ fontSize: '1.7rem' }}
              disabled={submitting}
              onClick={handleCancel}
            >
              {cancelLabel}
            </Button>
            <Button
              loading={submitting}
              color={doneColor}
              style={{ fontSize: '1.7rem' }}
              onClick={handleSubmit}
              disabled={
                submitting ||
                !title ||
                stringIsEmpty(title) ||
                title.length > titleMaxChar ||
                description.length > descriptionMaxChar ||
                secretAnswer.length > descriptionMaxChar
              }
            >
              {submitLabel}
            </Button>
          </div>
        )}
      </div>
    </ErrorBoundary>
  );

  function handleCancel() {
    discarded.current = true;
    onSetSubjectInputForm({
      draftKey,
      form: null
    });
    onClose();
  }

  function handleSetTitle(text: string) {
    setTitle(text);
    titleRef.current = text;
  }

  function handleSetDescription(text: string) {
    setDescription(text);
    descriptionRef.current = text;
  }

  function handleSetSecretAnswer(text: string) {
    setSecretAnswer(text);
    secretAnswerRef.current = text;
  }

  function handleSetSecretAttachment(attachment: any) {
    setSecretAttachment((prev: any) =>
      attachment
        ? {
            ...prev,
            ...attachment
          }
        : null
    );
    secretAttachmentRef.current = attachment;
  }

  function handleThumbnailLoad({
    thumbnails,
    selectedIndex
  }: {
    thumbnails: string[];
    selectedIndex: number;
  }) {
    handleSetSecretAttachment({
      thumbnail: thumbnails[selectedIndex],
      thumbnails,
      selectedThumbnailIndex: selectedIndex
    });
  }

  async function handleSubmit(event: any) {
    event.preventDefault();
    setSubmitting(true);
    const filePath = uuidv1();
    let secretThumbUrl = '';
    let appliedFileName = '';
    try {
      if (secretAttachment) {
        appliedFileName = generateFileName(secretAttachment.file.name);
        let uploadId = '';
        let uploadToken = '';
        await uploadFile({
          fileName: appliedFileName,
          filePath,
          file: secretAttachment.file,
          onUploadCompletedMeta: (meta: UploadCompletionMeta) => {
            uploadId = meta.uploadId;
            uploadToken = meta.uploadToken;
          },
          onUploadProgress: ({
            loaded,
            total
          }: {
            loaded: number;
            total: number;
          }) =>
            onUpdateSecretFileUploadProgress({
              contentId,
              contentType,
              progress: loaded / total
            })
        });
        await saveFileData({
          fileName: appliedFileName,
          filePath,
          actualFileName: secretAttachment.file.name,
          rootType: 'subject',
          uploadId,
          uploadToken
        });
        if (secretAttachment.thumbnail) {
          const file = returnImageFileFromUrl({
            imageUrl: secretAttachment.thumbnail
          });
          secretThumbUrl = await uploadThumb({
            file,
            path: uuidv1()
          });
        }
        onSetUploadingFile({
          contentId,
          contentType,
          isUploading: true
        });
        onSetUploadingFile({
          contentId,
          contentType,
          isUploading: false
        });
      }
      await onSubmit({
        title: finalizeEmoji(title),
        description: finalizeEmoji(description),
        writingProvenance: writing.getProvenance(),
        secretAnswer: finalizeEmoji(secretAnswer),
        ...(secretAttachment
          ? {
              secretAttachmentFilePath: filePath,
              secretAttachmentFileName: appliedFileName,
              secretAttachmentFileSize: secretAttachment.file.size,
              secretAttachmentThumbUrl: secretThumbUrl
            }
          : {})
      });
      onUpdateSecretFileUploadProgress({
        contentId,
        contentType,
        progress: 0
      });
      discarded.current = true;
      onSetSubjectInputForm({
        draftKey,
        form: null
      });
      writing.restore();
      titleRef.current = '';
      descriptionRef.current = '';
      secretAnswerRef.current = '';
      secretAttachmentRef.current = null;
    } catch (error) {
      setSubmitting(false);
      console.error(error);
    }
  }
}
