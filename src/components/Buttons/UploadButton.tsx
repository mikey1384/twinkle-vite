import React, { useRef, useState } from 'react';
import Button, { type ButtonColor, type ButtonProps } from '~/components/Button';
import Icon from '~/components/Icon';
import { IconName } from '@fortawesome/fontawesome-svg-core';
import UploadModal from '../Modals/UploadModal';

export default function UploadButton({
  onFileSelect,
  onFilesSelect,
  filesToShare,
  accept,
  multiple = false,
  allowMultipleGenericFileSelection = false,
  disabled = false,
  icon = 'upload',
  iconSize = 'lg',
  text,
  color,
  style,
  className,
  transparent = false,
  filled = false,
  mobilePadding,
  title,
  'aria-label': ariaLabel,
  buttonProps = {},
  onMouseEnter = () => {},
  onMouseLeave = () => {},
  onPointerDown,
  onClick,
  renderModal = true,
  variant = 'default',
  enableAIGeneration = true
}: {
  onFileSelect?: (file: File) => void;
  onFilesSelect?: (files: File[]) => void;
  filesToShare?: (files: File[]) => File[];
  accept?: string;
  multiple?: boolean;
  allowMultipleGenericFileSelection?: boolean;
  disabled?: boolean;

  icon?: IconName;
  iconSize?: string;
  text?: string;

  color?: ButtonColor;
  style?: React.CSSProperties;
  className?: string;

  transparent?: boolean;
  filled?: boolean;

  mobilePadding?: string;

  title?: string;
  'aria-label'?: string;

  buttonProps?: Partial<ButtonProps>;

  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  onPointerDown?: React.PointerEventHandler<HTMLButtonElement>;
  onClick?: () => void;
  renderModal?: boolean;
  variant?: 'default' | 'composer';

  enableAIGeneration?: boolean;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [modalShown, setModalShown] = useState(false);

  const {
    variant: overrideVariant,
    tone: overrideTone,
    ...restButtonProps
  } = buttonProps;
  const resolvedVariant =
    overrideVariant ?? (filled ? 'solid' : transparent ? 'ghost' : 'soft');
  const resolvedTone = overrideTone ?? 'flat';

  return (
    <>
      {variant === 'composer' ? (
        <button
          type="button"
          disabled={disabled}
          onClick={handleButtonClick}
          onPointerDown={onPointerDown}
          onMouseEnter={onMouseEnter}
          onMouseLeave={onMouseLeave}
          style={style}
          className={className}
          title={title}
          aria-label={ariaLabel || title || 'Upload file'}
          {...restButtonProps}
        >
          <Icon size={iconSize} icon={icon} />
          {text && <span>{text}</span>}
        </button>
      ) : (
        <Button
          variant={resolvedVariant}
          tone={resolvedTone}
          disabled={disabled}
          onClick={handleButtonClick}
          onPointerDown={onPointerDown}
          color={color || 'theme'}
          mobilePadding={mobilePadding}
          style={style}
          className={className}
          title={title}
          aria-label={ariaLabel || title || 'Upload file'}
          onMouseEnter={onMouseEnter}
          onMouseLeave={onMouseLeave}
          {...restButtonProps}
        >
          <Icon size={iconSize} icon={icon} />
          {text && <span>{text}</span>}
        </Button>
      )}

      {renderModal && onFileSelect && (
        <UploadModal
          isOpen={modalShown}
          onHide={() => setModalShown(false)}
          onFileSelect={onFileSelect}
          onFilesSelect={onFilesSelect}
          filesToShare={filesToShare}
          accept={accept}
          multiple={multiple}
          allowMultipleGenericFileSelection={allowMultipleGenericFileSelection}
        />
      )}
    </>
  );

  function handleButtonClick() {
    if (disabled) return;
    if (onClick) {
      onClick();
      return;
    }

    if (enableAIGeneration) {
      setModalShown(true);
    } else {
      handleDirectFileUpload();
    }
  }

  function handleDirectFileUpload() {
    if (!disabled && fileInputRef.current) {
      fileInputRef.current.click();
    }
  }
}
