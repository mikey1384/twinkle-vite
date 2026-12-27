import React, { useMemo, useState } from 'react';
import Icon from '~/components/Icon';
import UploadModal from '~/components/Modals/UploadModal';
import { css } from '@emotion/css';
import AlertModal from '~/components/Modals/AlertModal';
import ErrorBoundary from '~/components/ErrorBoundary';
import { isMobile, returnImageFileFromUrl } from '~/helpers';
import {
  needsImageConversion,
  convertToWebFriendlyFormat
} from '~/helpers/imageHelpers';
import {
  addCommasToNumber,
  getFileInfoFromFileName
} from '~/helpers/stringHelpers';
import { useInputContext, useKeyContext } from '~/contexts';
import {
  FILE_UPLOAD_XP_REQUIREMENT,
  mb,
  returnMaxUploadSize,
  MOD_LEVEL
} from '~/constants/defaultValues';
import { SITE_NAME } from '~/constants/siteBrand';
const videoLabel = 'Video';
const linkLabel = 'Link';
const wandCardLabel = 'Wand card';

// Balanced tactile option cards (Mikey 12-09): one grid, every option the
// same size and weight, clean full-perimeter surfaces.
const optionGridCls = css`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
  width: 100%;
  @media (max-width: 520px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const TONES = {
  blue: { bg: '#eff6ff', ink: '#2563eb' },
  red: { bg: '#fef2f2', ink: '#dc2626' },
  pink: { bg: '#fdf2f8', ink: '#db2777' },
  gold: { bg: '#fffbeb', ink: '#d97706' }
} as const;

const optionCardCls = css`
  appearance: none;
  display: flex;
  align-items: center;
  gap: 1.2rem;
  width: 100%;
  min-height: 7.6rem;
  padding: 1.3rem 1.4rem;
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: 12px;
  background: var(--tw-surface, #ffffff);
  box-shadow: 0 2px 0 var(--tw-line, #e2e8f0);
  color: var(--tw-ink-2, #1e293b);
  font-family: var(--tw-font-ui);
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    transform 0.08s ease,
    box-shadow 0.08s ease;
  .option-icon {
    flex: 0 0 auto;
    width: 4.4rem;
    height: 4.4rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 10px;
    font-size: 1.9rem;
  }
  .option-text {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    min-width: 0;
  }
  .option-text b {
    font-size: 1.55rem;
    font-weight: 700;
    line-height: 1.3;
  }
  .option-text span {
    font-size: 1.25rem;
    color: var(--tw-muted, #64748b);
    line-height: 1.35;
  }
  &:hover:not(:disabled) {
    background: var(--tw-well, #f8fafc);
    border-color: #cbd5e1;
  }
  &:active:not(:disabled) {
    transform: translateY(2px);
    box-shadow: none;
  }
  &:focus-visible {
    outline: none;
    box-shadow:
      0 2px 0 var(--tw-line, #e2e8f0),
      0 0 0 3px var(--tw-accent-ring, rgba(37, 99, 235, 0.25));
  }
  &:disabled {
    cursor: not-allowed;
    opacity: 0.6;
  }
`;

function OptionCard({
  icon,
  tone,
  title,
  description,
  disabled = false,
  onClick
}: {
  icon: string;
  tone: keyof typeof TONES;
  title: string;
  description: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  const colors = TONES[tone];
  return (
    <button
      type="button"
      className={optionCardCls}
      disabled={disabled}
      onClick={onClick}
    >
      <span
        className="option-icon"
        style={{ background: colors.bg, color: colors.ink }}
        aria-hidden="true"
      >
        <Icon icon={icon} />
      </span>
      <span className="option-text">
        <b>{title}</b>
        <span>{description}</span>
      </span>
    </button>
  );
}
const deviceIsMobile = isMobile(navigator);

export default function StartScreen({
  navigateTo,
  onHide,
  onAddWandCard
}: {
  navigateTo: (arg0: string) => void;
  onHide: () => void;
  // an open wand card for the description (only when the member can make one)
  onAddWandCard?: () => void;
}) {
  const onSetSubjectAttachment = useInputContext(
    (v) => v.actions.onSetSubjectAttachment
  );
  const level = useKeyContext((v) => v.myState.level);
  const fileUploadLvl = useKeyContext((v) => v.myState.fileUploadLvl);
  const twinkleXP = useKeyContext((v) => v.myState.twinkleXP);
  const [alertModalShown, setAlertModalShown] = useState(false);
  const maxSize = useMemo(
    () => returnMaxUploadSize(fileUploadLvl),
    [fileUploadLvl]
  );
  const disabled = useMemo(() => {
    if (level >= MOD_LEVEL) return false;
    if (twinkleXP >= FILE_UPLOAD_XP_REQUIREMENT) return false;
    return true;
  }, [level, twinkleXP]);
  const [uploadModalShown, setUploadModalShown] = useState(false);
  const deviceLabel = deviceIsMobile ? 'device' : 'computer';

  return (
    <ErrorBoundary
      componentPath="Home/Stories/InputPanel/SubjectInput/AttachContentModal/StartScreen"
      style={{ width: '100%' }}
    >
      <div className={optionGridCls} data-testid="attach-content-options">
        <OptionCard
          icon="upload"
          tone="blue"
          title={`Upload from ${deviceLabel}`}
          description={
            disabled
              ? `Requires ${addCommasToNumber(FILE_UPLOAD_XP_REQUIREMENT)} XP`
              : 'Photos, videos and files'
          }
          disabled={disabled}
          onClick={() => setUploadModalShown(true)}
        />
        <OptionCard
          icon="film"
          tone="red"
          title={`${SITE_NAME} ${videoLabel}`}
          description={`A video already on ${SITE_NAME}`}
          onClick={() => navigateTo('selectVideo')}
        />
        <OptionCard
          icon="link"
          tone="pink"
          title={`${SITE_NAME} ${linkLabel}`}
          description={`A webpage already on ${SITE_NAME}`}
          onClick={() => navigateTo('selectLink')}
        />
        {onAddWandCard ? (
          <OptionCard
            icon="wand-magic-sparkles"
            tone="gold"
            title={wandCardLabel}
            description="Sponsor help for anyone who reads it"
            onClick={onAddWandCard}
          />
        ) : null}
      </div>
      <UploadModal
        isOpen={uploadModalShown}
        onHide={() => setUploadModalShown(false)}
        filesToShare={(files) => files.filter((file) => file.size <= maxSize)}
        onFileSelect={(file: File) => {
          setUploadModalShown(false);
          void handleUpload(file);
        }}
      />
      <AlertModal
        isOpen={alertModalShown}
        title="File is too large"
        content={`The file size is larger than your limit of ${
          maxSize / mb
        } MB`}
        modalLevel={2}
        onHide={() => setAlertModalShown(false)}
      />
    </ErrorBoundary>
  );

  async function handleUpload(fileObj: File) {
    if (fileObj.size > maxSize) {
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
          onSetSubjectAttachment({
            file: convertedFile,
            contentType: 'file',
            fileType: 'image',
            imageUrl: dataUrl
          });
          onHide();
          return;
        }
      } catch (error) {
        console.warn('Image conversion failed:', error);
      }
    }

    if (fileType === 'image') {
      const reader = new FileReader();
      const extension = fileObj.name.split('.').pop()?.toLowerCase();
      reader.onload = (upload: any) => {
        const payload = upload.target.result;
        if (extension === 'gif' || extension === 'svg') {
          onSetSubjectAttachment({
            file: fileObj,
            contentType: 'file',
            fileType,
            imageUrl: payload
          });
          onHide();
        } else {
          window.loadImage(
            payload,
            function (img) {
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
                onSetSubjectAttachment({
                  file,
                  contentType: 'file',
                  fileType,
                  imageUrl
                });
              } else {
                onSetSubjectAttachment({
                  file: fileObj,
                  contentType: 'file',
                  fileType,
                  imageUrl: payload
                });
              }
              onHide();
            },
            { orientation: true, canvas: true }
          );
        }
      };
      reader.readAsDataURL(fileObj);
    } else {
      onSetSubjectAttachment({
        file: fileObj,
        contentType: 'file',
        fileType
      });
      onHide();
    }
  }
}
