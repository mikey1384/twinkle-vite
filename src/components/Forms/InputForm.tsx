import React, {
  useCallback,
  useState,
  useMemo,
  useRef,
  useEffect
} from 'react';
import Button from '~/components/Button';
import Textarea from '~/components/Texts/Textarea';
import Icon from '../Icon';
import UploadButton from '~/components/Buttons/UploadButton';
import Attachment from '~/components/Attachment';
import ConfirmModal from '~/components/Modals/ConfirmModal';
import FullTextReveal from '~/components/Texts/FullTextReveal';
import ProgressBar from '~/components/ProgressBar';
import AlertModal from '~/components/Modals/AlertModal';
import DraftSaveIndicator from '~/components/DraftSaveIndicator';
import { Color, mobileMaxWidth } from '~/constants/css';
import {
  FILE_UPLOAD_XP_REQUIREMENT,
  mb,
  returnMaxUploadSize,
  MOD_LEVEL
} from '~/constants/defaultValues';
import {
  addCommasToNumber,
  exceedsCharLimit,
  stringIsEmpty,
  addEmoji,
  finalizeEmoji,
  getFileInfoFromFileName
} from '~/helpers/stringHelpers';
import { css } from '@emotion/css';
import { useContentContext, useInputContext, useKeyContext } from '~/contexts';
import { Content } from '~/types';
import { inputStates } from '~/constants/state';
import { useDraft } from '~/helpers/hooks';
import useEmbedFileUpload from '~/helpers/hooks/useEmbedFileUpload';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import {
  needsImageConversion,
  convertToWebFriendlyFormat
} from '~/helpers/imageHelpers';
import PhotoUploadModal from '~/components/Modals/PhotoUploadModal';
import WandDraftPreview from '~/components/SponsoredHelp/WandDraftPreview';
import {
  CommentWandModal,
  CommentWandTrigger,
  useCommentOpenWand
} from '~/components/SponsoredHelp/CommentWandButton';
import { appendOpenWandEmbed } from '~/helpers/sponsoredHelp';

const recentlySubmittedContent: Record<string, number> = {};
const areYouSureLabel = 'Are you sure?';
const commentsMightNotBeRewardedLabel =
  'The comments you post on this subject might not be rewarded';
const tapThisButtonToSubmitLabel = 'Tap this button to submit';
const viewWithoutRespondingLabel = 'View without responding';
const viewSecretMessageWithoutRespondingLabel =
  'View secret message without responding';

function InputForm({
  isComment,
  autoFocus,
  className = '',
  disableReason,
  effortBarColor,
  expectedContentLength = 0,
  formGroupStyle = {},
  innerRef,
  onSubmit,
  parent,
  placeholder,
  rows,
  onViewSecretAnswer,
  style = {},
  submitButtonLabel,
  theme,
  targetCommentId,
  extraButton,
  enableOpenWand
}: {
  // a button shown beside the upload button
  extraButton?: React.ReactNode;
  // allow inserting an open wand card (/wand/<id>) into this composer's text
  enableOpenWand?: boolean;
  isComment?: boolean;
  autoFocus?: boolean;
  className?: string;
  disableReason?: string;
  effortBarColor?: string;
  expectedContentLength?: number;
  formGroupStyle?: any;
  innerRef?: any;
  onSubmit: (text: string, attachment?: any) => void;
  parent: Content;
  placeholder?: string;
  rows?: number;
  onViewSecretAnswer?: () => void;
  style?: React.CSSProperties;
  submitButtonLabel?: string;
  theme?: string;
  targetCommentId?: number | null;
}) {
  const level = useKeyContext((v) => v.myState.level);
  const userId = useKeyContext((v) => v.myState.userId);
  const twinkleXP = useKeyContext((v) => v.myState.twinkleXP);
  const fileUploadLvl = useKeyContext((v) => v.myState.fileUploadLvl);
  const { colorKey: buttonColor } = useRoleColor('button', {
    themeName: theme,
    fallback: 'logoBlue'
  });
  const { colorKey: buttonHoverColor } = useRoleColor('buttonHovered', {
    themeName: theme,
    fallback: buttonColor || 'logoBlue'
  });
  const { color: skeuomorphicDisabledColor } = useRoleColor(
    'skeuomorphicDisabled',
    {
      themeName: theme,
      fallback: 'darkerGray',
      opacity: 0.4
    }
  );
  const { colorKey: dangerColor } = useRoleColor('danger', {
    themeName: theme,
    fallback: 'red'
  });
  const maxSize = useMemo(
    () => returnMaxUploadSize(fileUploadLvl),
    [fileUploadLvl]
  );
  const [confirmModalShown, setConfirmModalShown] = useState(false);
  const [draggedFile, setDraggedFile] = useState<File | undefined>();
  const [submitting, setSubmitting] = useState(false);
  const [secretViewMessageSubmitting, setSecretViewMessageSubmitting] =
    useState(false);
  const [alertModalShown, setAlertModalShown] = useState(false);
  const [multiSelectAlertShown, setMultiSelectAlertShown] = useState(false);
  const [multiSelectAlertContent, setMultiSelectAlertContent] = useState(
    'Please select one non-image file at a time.'
  );
  const [photoUploadModalShown, setPhotoUploadModalShown] = useState(false);
  const [photoUploadFileObj, setPhotoUploadFileObj] = useState<
    File | File[] | null
  >(null);
  const secretViewMessageSubmittingRef = useRef(false);
  const [onHover, setOnHover] = useState(false);
  const [wandRevealed, setWandRevealed] = useState(false);
  const emojiDeferTimerRef = useRef<number | null>(null);

  const contentType = useMemo(
    () => (targetCommentId ? 'comment' : parent.contentType),
    [parent, targetCommentId]
  );
  const contentId = useMemo(
    () => targetCommentId || parent.contentId,
    [parent.contentId, targetCommentId]
  );

  const { savingState, saveDraft, deleteDraft, loadDraft, cancelPendingSave } =
    useDraft({
      contentType: 'comment',
      rootType: targetCommentId ? 'comment' : parent.contentType,
      rootId: targetCommentId || parent.contentId,
      enabled: !!isComment && !!userId && !disableReason
    });

  useEffect(() => {
    return () => {
      if (emojiDeferTimerRef.current) {
        clearTimeout(emojiDeferTimerRef.current);
        emojiDeferTimerRef.current = null;
      }
    };
  }, []);

  const onSetCommentAttachment = useInputContext(
    (v) => v.actions.onSetCommentAttachment
  );
  const onClearCommentFileUploadProgress = useContentContext(
    (v) => v.actions.onClearCommentFileUploadProgress
  );
  const onSetUploadingFile = useContentContext(
    (v) => v.actions.onSetUploadingFile
  );
  const {
    uploadForEmbed,
    uploading: embedUploading,
    uploadErrorType: embedUploadErrorType,
    setUploadErrorType: setEmbedUploadErrorType,
    errorModalContent: embedErrorModalContent
  } = useEmbedFileUpload();

  const inputState = inputStates[`${contentType}${contentId}`] as any;
  const initialText = disableReason ? '' : inputState?.text || '';
  const attachment = useInputContext(
    (v) => v.state[contentType + contentId]?.attachment
  );
  const textRef = useRef(initialText);
  const [text, setText] = useState(initialText);

  const cleansedContentLength = useMemo(() => {
    if (!expectedContentLength) return 0;
    return text.replace(/[\W_]+/g, '').length || 0;
  }, [expectedContentLength, text]);
  const textIsEmpty = useMemo(() => stringIsEmpty(text), [text]);
  const commentExceedsCharLimit = useMemo(
    () =>
      exceedsCharLimit({
        contentType: 'comment',
        text
      }),
    [text]
  );
  const submitDisabled = useMemo(
    () =>
      !!disableReason ||
      submitting ||
      (textIsEmpty && !attachment) ||
      !!commentExceedsCharLimit,
    [
      attachment,
      commentExceedsCharLimit,
      disableReason,
      submitting,
      textIsEmpty
    ]
  );
  const uploadDisabledForXP = useMemo(
    () => level < MOD_LEVEL && twinkleXP < FILE_UPLOAD_XP_REQUIREMENT,
    [level, twinkleXP]
  );
  const uploadDisabled = useMemo(
    () => !!disableReason || uploadDisabledForXP,
    [disableReason, uploadDisabledForXP]
  );

  useEffect(() => {
    return function saveTextBeforeUnmount() {
      if (textRef.current !== initialText) {
        inputStates[`${contentType}${contentId}`] = {
          ...(inputStates[`${contentType}${contentId}`] as any),
          text: textRef.current
        };
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (isComment && userId && !disableReason) {
      handleLoadDraft();
    }
    async function handleLoadDraft() {
      const contentKey = `${parent.contentType}${parent.contentId}`;
      if (recentlySubmittedContent[contentKey]) {
        return;
      }
      const draft = await loadDraft();
      if (draft && !textRef.current && !disableReason) {
        setText(draft.content || '');
        textRef.current = draft.content || '';
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disableReason, isComment, userId]);

  useEffect(() => {
    if (disableReason && (textRef.current || '').length > 0) {
      setText('');
      textRef.current = '';
    }
  }, [disableReason]);

  useEffect(() => {
    if (!disableReason && !textRef.current) {
      const restored = (inputStates[`${contentType}${contentId}`] as any)?.text;
      if (restored) {
        setText(restored);
        textRef.current = restored;
      }
    }
  }, [contentId, contentType, disableReason]);

  const handleUpload = useCallback(
    async (fileObj: File) => {
      onSetUploadingFile({
        contentId,
        contentType,
        isUploading: false
      });
      onClearCommentFileUploadProgress({
        contentType,
        contentId
      });
      if (fileObj.size / mb > maxSize) {
        return setAlertModalShown(true);
      }
      const { fileType } = getFileInfoFromFileName(fileObj.name);

      // Check if image needs conversion (HEIC, TIFF, AVIF, etc.) BEFORE fileType check
      // These formats may not be classified as 'image' but are images that need conversion
      if (needsImageConversion(fileObj.name)) {
        try {
          const {
            file: convertedFile,
            dataUrl,
            converted
          } = await convertToWebFriendlyFormat(fileObj);
          if (converted) {
            // Note: We don't re-check size after conversion. The user selected a file
            // within their limit - they shouldn't be penalized if our conversion inflates it.
            onSetCommentAttachment({
              attachment: {
                file: convertedFile,
                contentType: 'file',
                fileType: 'image',
                imageUrl: dataUrl
              },
              contentType,
              contentId
            });
            return;
          }
        } catch (error) {
          console.warn('Image conversion failed:', error);
        }
      }

      if (fileType === 'image') {
        const reader = new FileReader();
        reader.onload = (upload: any) => {
          const payload = upload.target.result;
          const extension = fileObj.name.split('.').pop()?.toLowerCase();
          if (extension === 'gif' || extension === 'svg') {
            onSetCommentAttachment({
              attachment: {
                file: fileObj,
                contentType: 'file',
                fileType,
                imageUrl: payload
              },
              contentType,
              contentId
            });
          } else {
            window.loadImage(
              payload,
              function (img) {
                // loadImage returns a canvas on success, or an error/HTMLImageElement on failure
                if (img && typeof img.toDataURL === 'function') {
                  const outputFormat = extension === 'png' ? 'png' : 'jpeg';
                  const imageUrl = img.toDataURL(`image/${outputFormat}`);
                  const dataUri = imageUrl.replace(
                    /^data:image\/\w+;base64,/,
                    ''
                  );
                  const binary = window.atob(dataUri);
                  const bytes = new Uint8Array(binary.length);
                  for (let i = 0; i < binary.length; i += 1) {
                    bytes[i] = binary.charCodeAt(i);
                  }
                  const outputFileName =
                    outputFormat === 'png'
                      ? fileObj.name
                      : fileObj.name.replace(/\.[^.]+$/, '.jpg');
                  const file = new File([bytes], outputFileName, {
                    type: `image/${outputFormat}`
                  });
                  onSetCommentAttachment({
                    attachment: {
                      file,
                      thumbnails: [],
                      selectedIndex: 0,
                      contentType: 'file',
                      fileType,
                      imageUrl
                    },
                    contentType,
                    contentId
                  });
                } else {
                  // loadImage couldn't process - use original file
                  onSetCommentAttachment({
                    attachment: {
                      file: fileObj,
                      contentType: 'file',
                      fileType,
                      imageUrl: payload
                    },
                    contentType,
                    contentId
                  });
                }
              },
              { orientation: true, canvas: true }
            );
          }
        };
        reader.readAsDataURL(fileObj);
      } else {
        onSetCommentAttachment({
          attachment: {
            file: fileObj,
            contentType: 'file',
            fileType
          },
          contentType,
          contentId
        });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [contentId, contentType, maxSize]
  );

  const handleViewAnswer = useCallback(async () => {
    if (secretViewMessageSubmittingRef.current) {
      return;
    }
    secretViewMessageSubmittingRef.current = true;
    setSecretViewMessageSubmitting(true);
    try {
      await onViewSecretAnswer?.();
      setSecretViewMessageSubmitting(false);
      secretViewMessageSubmittingRef.current = false;
    } catch (error) {
      console.error(error);
      setSecretViewMessageSubmitting(false);
      secretViewMessageSubmittingRef.current = false;
    }
    setConfirmModalShown(false);
  }, [onViewSecretAnswer]);

  const effortBarDisplayLabel = useMemo(() => {
    if (cleansedContentLength < expectedContentLength) {
      return `${Math.floor(
        100 * (cleansedContentLength / expectedContentLength)
      )}%`;
    }
    return <Icon icon="check" />;
  }, [cleansedContentLength, expectedContentLength]);

  const effortBarShown = useMemo(
    () =>
      parent.contentType === 'subject' &&
      isComment &&
      !attachment &&
      !!text.length &&
      !!expectedContentLength,
    [
      attachment,
      expectedContentLength,
      isComment,
      parent.contentType,
      text.length
    ]
  );

  const effortProgress = useMemo(
    () => Math.min(100 * (cleansedContentLength / expectedContentLength), 100),
    [cleansedContentLength, expectedContentLength]
  );

  const appliedEffortBarColor = useMemo(
    () =>
      cleansedContentLength > expectedContentLength
        ? Color.green()
        : effortBarColor,
    [cleansedContentLength, effortBarColor, expectedContentLength]
  );

  const openWand = useCommentOpenWand({
    disabled: !enableOpenWand || !!disableReason
  });
  const isMultiRow = (rows || 1) >= 2;
  const isReplyComposer = !!targetCommentId || parent.contentType === 'comment';
  const showOpenWand = openWand.available && !attachment;
  // On 1-row mobile composers: active reply boxes show the compact Wand pill
  // immediately (1 tap away), while collapsed Home feed post cards stay their
  // exact 1-row height when idle and reveal the pill on focus/input.
  const showMobileWandPill =
    showOpenWand &&
    !isMultiRow &&
    (isReplyComposer || wandRevealed || !textIsEmpty);
  const hasSubmitRow = !textIsEmpty || !!attachment;
  const hasSecretAnswerRow =
    !!onViewSecretAnswer && textIsEmpty && !attachment && !submitting;
  const showFooterRow = hasSubmitRow || hasSecretAnswerRow || showMobileWandPill;
  const hasSideActions = !!extraButton || !!userId || showOpenWand;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        ...style
      }}
      className={className}
    >
      <div
        data-input-main-row
        className={css`
          display: flex;
          width: 100%;
          justify-content: space-between;
          align-items: flex-start;
        `}
      >
        <div
          data-input-editor-col
          style={{ flex: 1, minWidth: 0, width: '100%', position: 'relative' }}
        >
          <div
            style={{
              position: 'relative',
              ...formGroupStyle
            }}
          >
            <Textarea
              disabled={!!disableReason}
              draggedFile={draggedFile}
              autoFocus={autoFocus}
              innerRef={innerRef}
              style={{
                marginBottom: '0.5rem',
                fontSize: '1.7rem'
              }}
              hasError={!!commentExceedsCharLimit}
              minRows={rows}
              value={text}
              placeholder={disableReason || placeholder}
              onChange={handleOnChange}
              onFocus={() => setWandRevealed(true)}
              onDrop={handleDrop}
              onKeyUp={handleKeyUp}
            />
            {effortBarShown && (
              <ProgressBar
                text={effortBarDisplayLabel}
                color={appliedEffortBarColor}
                progress={effortProgress}
              />
            )}
            {commentExceedsCharLimit && (
              <small style={{ color: 'red', fontSize: '1.3rem' }}>
                {commentExceedsCharLimit.message}
              </small>
            )}
          </div>
          {showFooterRow && (
            <div
              data-input-footer-row
              className={css`
                display: ${hasSubmitRow || hasSecretAnswerRow ? 'flex' : 'none'};
                flex-wrap: wrap;
                justify-content: flex-end;
                align-items: center;
                margin-top: ${effortBarShown ? '1rem' : '0.5rem'};
                margin-bottom: 0.5rem;
                gap: 0.8rem 1.5rem;
                @media (max-width: ${mobileMaxWidth}) {
                  display: flex;
                }
              `}
            >
              {showMobileWandPill && (
                <div
                  data-input-wand-pill-wrap
                  className={css`
                    display: none;
                    @media (max-width: ${mobileMaxWidth}) {
                      display: inline-flex;
                      margin-right: auto;
                    }
                  `}
                >
                  <CommentWandTrigger
                    variant="pill"
                    theme={theme}
                    disabled={submitting}
                    onClick={openWand.openModal}
                  />
                </div>
              )}
              {hasSubmitRow && (
                <div
                  data-input-submit-group
                  className={css`
                    display: flex;
                    align-items: center;
                    gap: 2rem;
                    margin-left: auto;
                    @media (max-width: ${mobileMaxWidth}) {
                      flex-wrap: wrap;
                      justify-content: flex-end;
                      gap: 0.6rem 1rem;
                      max-width: 100%;
                    }
                  `}
                >
                  {isComment && <DraftSaveIndicator savingState={savingState} />}
                  <Button
                    loading={submitting}
                    variant="soft"
                    tone="raised"
                    color="green"
                    disabled={submitDisabled}
                    onClick={handleSubmit}
                  >
                    {submitButtonLabel || `${tapThisButtonToSubmitLabel}!`}
                  </Button>
                </div>
              )}
              {hasSecretAnswerRow && (
                <div
                  className={css`
                    display: flex;
                    justify-content: flex-end;
                    margin-left: auto;
                  `}
                >
                  <Button
                    color={dangerColor}
                    variant="soft"
                    tone="raised"
                    loading={secretViewMessageSubmitting}
                    onClick={() => {
                      level >= MOD_LEVEL
                        ? handleViewAnswer()
                        : setConfirmModalShown(true);
                    }}
                  >
                    {viewWithoutRespondingLabel}
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
        {attachment ? (
          <div data-input-attachment style={{ flexShrink: 0 }}>
            <Attachment
              style={{ marginLeft: '1rem', fontSize: '1.1rem' }}
              attachment={attachment}
              embedUploading={embedUploading}
              onDragStart={() => {
                const file = attachment?.file;
                if (file) {
                  setDraggedFile(file);
                }
              }}
              onDragEnd={() => setDraggedFile(undefined)}
              onDragEmbed={handleDragEmbed}
              onThumbnailLoad={handleThumbnailLoad}
              onClose={() => {
                onSetCommentAttachment({
                  attachment: null,
                  contentType,
                  contentId
                });
              }}
            />
          </div>
        ) : hasSideActions ? (
          <div
            data-input-side-actions
            data-multi-row={isMultiRow ? 'true' : 'false'}
            className={css`
              display: flex;
              flex-direction: row;
              align-items: flex-start;
              gap: 0.8rem;
              margin-left: 1rem;
              flex-shrink: 0;
              position: relative;
              @media (max-width: ${mobileMaxWidth}) {
                margin-left: 0.8rem;
                flex-direction: ${isMultiRow ? 'column' : 'row'};
                gap: ${isMultiRow ? '0.6rem' : '0.8rem'};
              }
            `}
          >
            {extraButton}
            {userId && (
              <div style={{ position: 'relative' }}>
                <UploadButton
                  onFileSelect={handleUploadButtonFileSelect}
                  onFilesSelect={handleUploadButtonFilesSelect}
                  multiple
                  // Let the generic device picker multi-select too; all-image
                  // selections open the photo modal and mixed selections get the
                  // existing guidance alert in handleUploadButtonFilesSelect.
                  allowMultipleGenericFileSelection
                  disabled={uploadDisabled || submitting}
                  color={buttonColor}
                  hoverColor={buttonHoverColor}
                  onMouseEnter={() => setOnHover(true)}
                  onMouseLeave={() => setOnHover(false)}
                  style={{
                    height: '4rem',
                    width: '4rem',
                    opacity: uploadDisabled ? 0.2 : 1,
                    cursor: uploadDisabled ? 'default' : 'pointer',
                    boxShadow: uploadDisabled ? 'none' : '',
                    borderColor: uploadDisabled ? skeuomorphicDisabledColor : ''
                  }}
                />
                {uploadDisabledForXP && !disableReason && (
                  <FullTextReveal
                    style={{
                      fontSize: '1.3rem',
                      marginTop: '0.5rem'
                    }}
                    text={`Requires ${addCommasToNumber(
                      FILE_UPLOAD_XP_REQUIREMENT
                    )} XP`}
                    show={onHover}
                  />
                )}
              </div>
            )}
            {showOpenWand && (
              <CommentWandTrigger
                variant="icon"
                theme={theme}
                disabled={submitting}
                className={
                  isMultiRow
                    ? undefined
                    : css`
                        @media (max-width: ${mobileMaxWidth}) {
                          display: none !important;
                        }
                      `
                }
                onClick={openWand.openModal}
              />
            )}
          </div>
        ) : null}
      </div>
      {(enableOpenWand || isComment) && (
        <WandDraftPreview text={text} onChange={handleSetText} />
      )}
      <CommentWandModal
        isOpen={openWand.modalOpen && openWand.available}
        config={openWand.config}
        onInserted={(openCardId) =>
          handleSetText(appendOpenWandEmbed(textRef.current || '', openCardId))
        }
        onHide={openWand.closeModal}
      />
      {alertModalShown && (
        <AlertModal
          title="File is too large"
          content={`The file size is larger than your limit of ${
            maxSize / mb
          } MB`}
          onHide={() => setAlertModalShown(false)}
        />
      )}
      {embedUploadErrorType && (
        <AlertModal
          title={embedErrorModalContent.title}
          content={embedErrorModalContent.content}
          onHide={() => setEmbedUploadErrorType('')}
        />
      )}
      {multiSelectAlertShown && (
        <AlertModal
          title="Multi-select is photos only"
          content={multiSelectAlertContent}
          onHide={() => setMultiSelectAlertShown(false)}
        />
      )}
      {photoUploadModalShown && (
        <PhotoUploadModal
          fileObj={photoUploadFileObj}
          initialCaption={textRef.current || ''}
          maxSize={maxSize}
          onHide={handlePhotoUploadModalHide}
          onSubmitSingle={handleSubmitSinglePhoto}
          onSubmitMultiple={handleSubmitMultiplePhotos}
        />
      )}
      {confirmModalShown && (
        <ConfirmModal
          onHide={() => setConfirmModalShown(false)}
          descriptionFontSize="1.7rem"
          title={viewSecretMessageWithoutRespondingLabel}
          description={`${areYouSureLabel} ${commentsMightNotBeRewardedLabel}`}
          disabled={secretViewMessageSubmitting}
          onConfirm={handleViewAnswer}
        />
      )}
    </div>
  );

  function handleThumbnailLoad({
    thumbnails,
    selectedIndex
  }: {
    thumbnails: string[];
    selectedIndex: number;
  }) {
    const thumbnail = thumbnails[selectedIndex];
    onSetCommentAttachment({
      attachment: { thumbnail },
      contentType,
      contentId
    });
  }

  function handleKeyUp(event: any) {
    if (event.key === ' ') {
      const current = textRef.current || '';
      const converted = addEmoji(current);
      if (converted !== current) {
        handleSetText(converted);
      }
    }
  }

  function handleDrop(
    filePath: string,
    options?: { fromAttachment?: boolean }
  ) {
    insertImageEmbed(filePath);
    if (options?.fromAttachment) {
      clearAttachment();
    }
  }

  async function handleDragEmbed() {
    const file = attachment?.file;
    if (!file) return;
    const url = await uploadForEmbed(file);
    if (!url) return;
    insertImageEmbed(url);
    clearAttachment();
  }

  function insertImageEmbed(filePath: string) {
    const currentText = textRef.current || '';
    handleSetText(
      `${stringIsEmpty(currentText) ? '' : `${currentText}\n`}![](${filePath})`
    );
  }

  function clearAttachment() {
    setDraggedFile(undefined);
    onSetCommentAttachment({
      attachment: null,
      contentType,
      contentId
    });
  }

  function handleOnChange(event: React.ChangeEvent<HTMLTextAreaElement>) {
    handleSetText(event.target.value);
  }

  function handleSetText(newText: string) {
    if (newText !== textRef.current || newText === '') {
      setText(newText);
      textRef.current = newText;
      inputStates[`${contentType}${contentId}`] = {
        ...(inputStates[`${contentType}${contentId}`] as any),
        text: newText
      };
      saveDraft({ content: newText });
    }
  }

  async function handleSubmit() {
    await submitText(text);
  }

  async function submitText(
    textToSubmit: string,
    options?: { throwOnError?: boolean }
  ) {
    cancelPendingSave();
    setSubmitting(true);
    const contentKey = `${parent.contentType}${parent.contentId}`;
    recentlySubmittedContent[contentKey] = Date.now();
    try {
      await onSubmit(finalizeEmoji(textToSubmit));
      handleSetText('');
      if (isComment) {
        await deleteDraft();
      }
      delete recentlySubmittedContent[contentKey];
      return true;
    } catch (error: any) {
      console.error('Error submitting form:', error.message);
      delete recentlySubmittedContent[contentKey];
      if (options?.throwOnError) {
        throw error;
      }
      return false;
    } finally {
      setSubmitting(false);
    }
  }

  function isImageCandidate(file: File) {
    if (!file) return false;
    if (file.type?.startsWith('image/')) return true;
    const { fileType } = getFileInfoFromFileName(file.name);
    return fileType === 'image' || needsImageConversion(file.name);
  }

  function handleUploadButtonFileSelect(file: File) {
    if (isImageCandidate(file)) {
      setPhotoUploadFileObj(file);
      setPhotoUploadModalShown(true);
      return;
    }
    handleUpload(file);
  }

  function handleUploadButtonFilesSelect(files: File[]) {
    if (files.length === 0) return;

    const imageFiles = files.filter(isImageCandidate);
    if (imageFiles.length === files.length) {
      setPhotoUploadFileObj(files);
      setPhotoUploadModalShown(true);
      return;
    }

    if (imageFiles.length > 0) {
      setMultiSelectAlertContent(
        'Please select photos by themselves, or select one non-image file at a time.'
      );
      setMultiSelectAlertShown(true);
      return;
    }

    if (files.length > 1) {
      setMultiSelectAlertContent('Please select one non-image file at a time.');
      setMultiSelectAlertShown(true);
      return;
    }

    handleUpload(files[0]);
  }

  function handlePhotoUploadModalHide() {
    setPhotoUploadModalShown(false);
    setPhotoUploadFileObj(null);
  }

  async function handleSubmitSinglePhoto({
    file,
    caption
  }: {
    file: File;
    caption: string;
  }) {
    handleSetText(caption);
    await handleUpload(file);
  }

  async function handleSubmitMultiplePhotos({
    message
  }: {
    caption: string;
    message: string;
    uploadedUrls: string[];
  }) {
    await submitText(message, { throwOnError: true });
  }
}

export default InputForm;
