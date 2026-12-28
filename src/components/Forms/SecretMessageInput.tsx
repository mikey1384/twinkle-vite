import { canHover } from '~/styles/hover';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Color } from '~/constants/css';
import {
  addEmoji,
  exceedsCharLimit,
  addCommasToNumber,
  getFileInfoFromFileName,
  stringIsEmpty
} from '~/helpers/stringHelpers';
import { useKeyContext } from '~/contexts';
import { returnImageFileFromUrl } from '~/helpers';
import {
  needsImageConversion,
  convertToWebFriendlyFormat
} from '~/helpers/imageHelpers';
import {
  convertVideoForUpload,
  needsVideoUploadConversion
} from '~/helpers/videoUploadConversion';
import { confirmUnplayableVideo } from '~/helpers/unplayableVideo';
import {
  FILE_UPLOAD_XP_REQUIREMENT,
  mb,
  returnMaxUploadSize
} from '~/constants/defaultValues';
import Icon from '~/components/Icon';
import Button from '~/components/Button';
import Textarea from '~/components/Texts/Textarea';
import AlertModal from '~/components/Modals/AlertModal';
import Attachment from '~/components/Attachment';
import FullTextReveal from '~/components/Texts/FullTextReveal';
import useEmbedFileUpload from '~/helpers/hooks/useEmbedFileUpload';
import { useRoleColor } from '~/theme/hooks/useRoleColor';

const secretMessageLabel = 'Secret Message';
const enterSecretMessageLabel = 'Enter Secret Message';

export default function SecretMessageInput({
  autoFocus = true,
  onSetSecretAnswer,
  secretAttachment,
  onSetSecretAttachment,
  onThumbnailLoad,
  secretAnswer
}: {
  autoFocus?: boolean;
  secretAnswer: string;
  secretAttachment: any;
  onSetSecretAnswer: (secretAnswer: string) => void;
  onSetSecretAttachment: (secretAttachment: any) => void;
  onThumbnailLoad: (data: {
    thumbnails: string[];
    selectedIndex: number;
  }) => void;
}) {
  const [onHover, setOnHover] = useState(false);
  const [alertModalShown, setAlertModalShown] = useState(false);
  const [videoConversionProgress, setVideoConversionProgress] = useState<
    number | null
  >(null);
  const [draggedFile, setDraggedFile] = useState();
  const FileInputRef: React.RefObject<any> = useRef(null);
  const videoConversionAbortRef = useRef<AbortController | null>(null);
  const attachmentSelectionRef = useRef(0);
  useEffect(() => {
    return () => {
      attachmentSelectionRef.current += 1;
      const controller = videoConversionAbortRef.current;
      videoConversionAbortRef.current = null;
      controller?.abort();
    };
  }, []);
  // Track the latest secret text so an embed that lands after an async upload
  // appends to the current value instead of a stale closure (matches the
  // textRef/descriptionRef pattern in the sibling inputs).
  const secretAnswerRef = useRef(secretAnswer);
  secretAnswerRef.current = secretAnswer;
  const fileUploadLvl = useKeyContext((v) => v.myState.fileUploadLvl);
  const level = useKeyContext((v) => v.myState.level);
  const twinkleXP = useKeyContext((v) => v.myState.twinkleXP);
  const userId = useKeyContext((v) => v.myState.userId);
  const { colorKey: buttonColorKey } = useRoleColor('button', {
    fallback: 'logoBlue'
  });
  const { colorKey: buttonHoverColorKey } = useRoleColor('buttonHovered', {
    fallback: buttonColorKey || 'logoBlue'
  });
  const {
    defaultOpacity: skeuomorphicDisabledOpacity = 0.4,
    getColor: getSkeuomorphicDisabledColor
  } = useRoleColor('skeuomorphicDisabled', {
    fallback: 'darkerGray',
    opacity: 0.4
  });

  const secretAnswerExceedsCharLimit = useMemo(
    () =>
      exceedsCharLimit({
        contentType: 'subject',
        inputType: 'description',
        text: secretAnswer
      }),
    [secretAnswer]
  );
  const maxSize = useMemo(
    () => returnMaxUploadSize(fileUploadLvl),
    [fileUploadLvl]
  );
  const disabled = useMemo(
    () => !userId || (level === 0 && twinkleXP < FILE_UPLOAD_XP_REQUIREMENT),
    [level, twinkleXP, userId]
  );
  const {
    uploadForEmbed,
    uploading: embedUploading,
    uploadErrorType: embedUploadErrorType,
    setUploadErrorType: setEmbedUploadErrorType,
    errorModalContent: embedErrorModalContent
  } = useEmbedFileUpload();

  return (
    <div style={{ marginTop: '0.5rem' }}>
      <span
        style={{
          fontWeight: 'bold',
          fontSize: '2rem',
          color: Color.darkerGray()
        }}
      >
        {secretMessageLabel}
      </span>
      <div style={{ width: '100%', display: 'flex' }}>
        <div style={{ flexGrow: 1 }}>
          <Textarea
            autoFocus={autoFocus}
            draggedFile={draggedFile}
            hasError={!!secretAnswerExceedsCharLimit}
            style={{
              marginTop: '0.5rem'
            }}
            value={secretAnswer}
            minRows={4}
            placeholder={enterSecretMessageLabel}
            onChange={(event: any) =>
              onSetSecretAnswer(addEmoji(event.target.value))
            }
            onDrop={handleDrop}
            onKeyUp={(event: any) => {
              if (event.key === ' ') {
                onSetSecretAnswer(addEmoji(event.target.value));
              }
            }}
          />
          {secretAnswerExceedsCharLimit && (
            <small style={{ color: 'red' }}>
              {secretAnswerExceedsCharLimit.message}
            </small>
          )}
        </div>
        <div style={{ marginLeft: '1rem' }}>
          {secretAttachment ? (
            <Attachment
              style={{ marginLeft: '1rem', fontSize: '1.1rem' }}
              attachment={secretAttachment}
              embedUploading={embedUploading}
              onDragStart={() => {
                const file = secretAttachment?.file;
                if (file) {
                  setDraggedFile(file);
                }
              }}
              onDragEnd={() => setDraggedFile(undefined)}
              onDragEmbed={handleDragEmbed}
              onThumbnailLoad={onThumbnailLoad}
              onClose={clearAttachment}
            />
          ) : (
            <div>
              <Button
                variant="soft"
                tone="raised"
                color={
                  buttonColorKey &&
                  Color[buttonColorKey as keyof typeof Color]
                    ? buttonColorKey
                    : 'logoBlue'
                }
                hoverColor={
                  buttonHoverColorKey &&
                  Color[buttonHoverColorKey as keyof typeof Color]
                    ? buttonHoverColorKey
                    : buttonColorKey || 'logoBlue'
                }
                onClick={() => {
                  if (!disabled) FileInputRef.current.click();
                  else if (!canHover()) setOnHover((shown) => !shown);
                }}
                onMouseEnter={() => setOnHover(true)}
                onMouseLeave={() => setOnHover(false)}
                style={{
                  opacity: disabled ? 0.2 : 1,
                  cursor: disabled ? 'default' : 'pointer',
                  boxShadow: disabled ? 'none' : '',
                  borderColor: disabled
                    ? getSkeuomorphicDisabledColor(skeuomorphicDisabledOpacity)
                    : ''
                }}
              >
                <Icon size="lg" icon="upload" />
              </Button>
              {videoConversionProgress !== null && (
                <div style={{ fontSize: '1.2rem', marginTop: '0.5rem' }}>
                  Getting video ready for phones…{' '}
                  {Math.round(videoConversionProgress * 100)}%
                </div>
              )}
              {userId && disabled && (
                <FullTextReveal
                  style={{
                    fontSize: '1.3rem',
                    marginTop: '0.5rem'
                  }}
                  text={`Requires ${addCommasToNumber(
                    FILE_UPLOAD_XP_REQUIREMENT
                  )} XP`}
                  onDismiss={() => setOnHover(false)}
                  show={onHover}
                />
              )}
            </div>
          )}
        </div>
      </div>
      <input
        ref={FileInputRef}
        style={{ display: 'none' }}
        type="file"
        onChange={handleUpload}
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
    </div>
  );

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
    const file = secretAttachment?.file;
    if (!file) return;
    const url = await uploadForEmbed(file);
    if (!url) return;
    insertImageEmbed(url);
    clearAttachment();
  }

  function insertImageEmbed(filePath: string) {
    const currentText = secretAnswerRef.current || '';
    onSetSecretAnswer(
      `${stringIsEmpty(currentText) ? '' : `${currentText}\n`}![](${filePath})`
    );
  }

  function clearAttachment() {
    cancelVideoConversion();
    setDraggedFile(undefined);
    onSetSecretAttachment(null);
  }

  async function handleUpload(event: any) {
    const fileObj = event.target.files[0];
    if (!fileObj) return;
    if (fileObj.size > maxSize) {
      return setAlertModalShown(true);
    }
    cancelVideoConversion();
    const selection = attachmentSelectionRef.current;
    const isCurrentSelection = () => attachmentSelectionRef.current === selection;
    const input = event.target;
    const asking = new AbortController();
    videoConversionAbortRef.current = asking;
    const answer = confirmUnplayableVideo(fileObj, asking.signal, {
      isAttachment: true
    });
    if (answer !== true && !(await answer)) {
      input.value = null;
      return;
    }
    const { fileType } = getFileInfoFromFileName(fileObj.name);

    // Check if image needs conversion (HEIC, TIFF, AVIF, etc.) BEFORE fileType check
    // These formats may not be classified as 'image' but are images that need conversion
    if (needsImageConversion(fileObj.name)) {
      try {
        const { file: convertedFile, dataUrl, converted } =
          await convertToWebFriendlyFormat(fileObj);
        if (!isCurrentSelection()) return;
        if (converted) {
          // Note: We don't re-check size after conversion. The user selected a file
          // within their limit - they shouldn't be penalized if our conversion inflates it.
          onSetSecretAttachment({
            file: convertedFile,
            fileType: 'image',
            imageUrl: dataUrl
          });
          event.target.value = null;
          return;
        }
      } catch (error) {
        if (!isCurrentSelection()) return;
        console.warn('Image conversion failed:', error);
      }
    }

    if (fileType === 'image') {
      const reader = new FileReader();
      reader.onload = (upload: any) => {
        if (!isCurrentSelection()) return;
        const payload = upload.target.result;
        const extension = fileObj.name.split('.').pop()?.toLowerCase();
        if (extension === 'gif' || extension === 'svg') {
          onSetSecretAttachment({
            file: fileObj,
            fileType,
            imageUrl: payload
          });
        } else {
          window.loadImage(
            payload,
            function (img) {
              if (!isCurrentSelection()) return;
              // loadImage returns a canvas on success, or an error on failure
              if (img && typeof img.toDataURL === 'function') {
                const outputFormat = extension === 'png' ? 'png' : 'jpeg';
                const imageUrl = img.toDataURL(`image/${outputFormat}`);
                const outputFileName =
                  outputFormat === 'png'
                    ? fileObj.name
                    : fileObj.name.replace(/\.[^.]+$/, '.jpg');
                const file = returnImageFileFromUrl({
                  imageUrl,
                  fileName: outputFileName
                });
                onSetSecretAttachment({
                  file,
                  fileType,
                  imageUrl
                });
              } else {
                // loadImage couldn't process - use original file
                onSetSecretAttachment({
                  file: fileObj,
                  fileType,
                  imageUrl: payload
                });
              }
            },
            { orientation: true, canvas: true }
          );
        }
      };
      reader.readAsDataURL(fileObj);
    } else if (needsVideoUploadConversion(fileObj)) {
      // MKV cannot play on iOS; rewrap it as MP4 before it is attached. A
      // failed conversion hands back the original file.
      event.target.value = null;
      const controller = new AbortController();
      videoConversionAbortRef.current = controller;
      setVideoConversionProgress(0);
      try {
        const { file } = await convertVideoForUpload({
          file: fileObj,
          signal: controller.signal,
          onProgress: (progress) => {
            if (videoConversionAbortRef.current === controller) {
              setVideoConversionProgress(progress);
            }
          }
        });
        if (videoConversionAbortRef.current !== controller) return;
        onSetSecretAttachment({
          file,
          fileType: getFileInfoFromFileName(file.name).fileType
        });
      } finally {
        if (videoConversionAbortRef.current === controller) {
          videoConversionAbortRef.current = null;
          setVideoConversionProgress(null);
        }
      }
      return;
    } else {
      onSetSecretAttachment({
        file: fileObj,
        fileType
      });
    }
    event.target.value = null;
  }

  function cancelVideoConversion() {
    attachmentSelectionRef.current += 1;
    const controller = videoConversionAbortRef.current;
    videoConversionAbortRef.current = null;
    controller?.abort();
    setVideoConversionProgress(null);
  }
}
