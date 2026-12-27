import { supportsTwinkleEmoji } from '~/helpers/twinkleEmoji';
import type useEditPolish from '~/helpers/hooks/useEditPolish';
import { WritingPolishButton, WritingPolishPreview } from '~/components/WritingPolish';
import React, { useEffect, useRef, useState } from 'react';
import Textarea from '~/components/Texts/Textarea';
import Input from '~/components/Texts/Input';
import { edit } from '~/constants/placeholders';
import {
  stringIsEmpty,
  isValidUrl,
  isValidYoutubeUrl
} from '~/helpers/stringHelpers';
import { css } from '@emotion/css';
import ErrorBoundary from '~/components/ErrorBoundary';

export default function TextEditSection({
  disabled, autoFocusTitle, bodyWriting, titleWriting, secretWriting,
  editedComment,
  editedDescription,
  editedSecretAnswer,
  editedUrl,
  editedTitle,
  editedTopic,
  contentType,
  onSecretAnswerChange,
  onTextAreaChange,
  onTextAreaKeyUp,
  onTitleChange,
  onTitleKeyUp,
  onTopicChange,
  onUrlChange,
  urlExceedsCharLimit,
  descriptionExceedsCharLimit,
  secretAnswerExceedsCharLimit,
  titleExceedsCharLimit
}: {
  disabled?: boolean;
  autoFocusTitle?: boolean;
  bodyWriting: ReturnType<typeof useEditPolish>;
  titleWriting: ReturnType<typeof useEditPolish>;
  secretWriting: ReturnType<typeof useEditPolish>;
  editedComment?: string;
  editedDescription?: string;
  editedSecretAnswer?: string;
  editedUrl?: string;
  editedTitle?: string;
  editedTopic?: string;
  contentType: string;
  onSecretAnswerChange: (event: any) => void;
  onTextAreaChange: (event: any) => void;
  onTextAreaKeyUp: (event: any) => void;
  onTitleChange: (text: string) => void;
  onTitleKeyUp: (event: any) => void;
  onTopicChange?: (text: string) => void;
  onUrlChange: (url: string) => void;
  urlExceedsCharLimit?: any;
  descriptionExceedsCharLimit?: any;
  secretAnswerExceedsCharLimit?: any;
  titleExceedsCharLimit?: any;
}) {
  const timerRef: React.RefObject<any> = useRef(null);
  const [urlError, setUrlError] = useState(false);
  useEffect(() => {
    clearTimeout(timerRef.current);
    setUrlError(false);
    const urlHasError =
      !stringIsEmpty(editedUrl) &&
      !(contentType === 'video'
        ? isValidYoutubeUrl(editedUrl)
        : isValidUrl(editedUrl));
    if (urlHasError) {
      timerRef.current = setTimeout(() => setUrlError(true), 500);
    }
  }, [contentType, editedUrl]);

  return (
    <ErrorBoundary componentPath="ContentPanel/Body/ContentEditor/TextEditSection">
      {(contentType === 'video' || contentType === 'url') && (
        <div
          className={css`
            margin-bottom: 1rem;
          `}
        >
          <Input
            readOnly={disabled}
            hasError={urlError}
            onChange={onUrlChange}
            placeholder={edit[contentType]}
            value={editedUrl}
            style={urlExceedsCharLimit?.style}
          />
          {(urlExceedsCharLimit || urlError) && (
            <small style={{ color: 'red', lineHeight: 0.5 }}>
              {(urlExceedsCharLimit?.message as React.ReactNode) ||
                'Please check the url'}
            </small>
          )}
        </div>
      )}
      {contentType !== 'comment' && contentType !== 'dailyReflection' && (
        <>
          <Input
            readOnly={disabled}
            emojiPicker
            autoFocus={autoFocusTitle}
            onChange={onTitleChange}
            onKeyUp={onTitleKeyUp}
            placeholder={edit.title}
            value={editedTitle}
            style={titleExceedsCharLimit?.style}
          />
          <small style={titleExceedsCharLimit?.style}>
            {titleExceedsCharLimit?.message as React.ReactNode}
          </small>
          <FieldPolish writing={titleWriting} disabled={disabled} />
        </>
      )}
      {contentType === 'dailyReflection' && editedTopic !== undefined && (
        <Input
          aria-label="Topic (optional)"
          readOnly={disabled}
          maxLength={200}
          onChange={(text) => onTopicChange?.(text)}
          placeholder="Topic (optional)"
          value={editedTopic}
          style={{ marginBottom: '1rem' }}
        />
      )}
      <div
        style={{
          position: 'relative',
          marginTop: contentType === 'dailyReflection' ? 0 : '1rem'
        }}
      >
        <Textarea
          emojiPicker={supportsTwinkleEmoji(contentType)}
          readOnly={disabled}
          minRows={4}
          onChange={onTextAreaChange}
          onKeyUp={onTextAreaKeyUp}
          placeholder={
            edit[
              contentType === 'comment' || contentType === 'dailyReflection'
                ? contentType
                : 'description'
            ]
          }
          value={contentType === 'comment' ? editedComment : editedDescription}
          style={descriptionExceedsCharLimit?.style}
        />
        {descriptionExceedsCharLimit && (
          <small style={{ color: 'red' }}>
            {descriptionExceedsCharLimit?.message}
          </small>
        )}
      </div>
      {contentType === 'subject' && (
        <div>
          <FieldPolish writing={bodyWriting} disabled={disabled} />
          <div style={{ marginTop: '1rem', fontWeight: 'bold' }}>Secret Message</div>
          <Textarea
            emojiPicker
            readOnly={disabled}
            minRows={4}
            onChange={onSecretAnswerChange}
            placeholder="Enter Secret Message... (Optional)"
            value={editedSecretAnswer}
            hasError={!!secretAnswerExceedsCharLimit}
            style={{
              marginTop: '0.7rem'
            }}
          />
          {secretAnswerExceedsCharLimit && (
            <small style={{ color: 'red' }}>
              {secretAnswerExceedsCharLimit.message}
            </small>
          )}
          <FieldPolish writing={secretWriting} disabled={disabled} />
        </div>
      )}
    </ErrorBoundary>
  );
}

function FieldPolish({ writing, disabled }: {
  writing: ReturnType<typeof useEditPolish>;
  disabled?: boolean;
}) {
  return (
    <div style={{ marginTop: '0.65rem' }}>
      <WritingPolishPreview writing={writing} disabled={disabled} />
      <WritingPolishButton edit writing={writing} disabled={disabled || !!writing.preview} />
    </div>
  );
}
