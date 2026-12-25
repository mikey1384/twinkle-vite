import { supportsTwinkleEmoji } from '~/helpers/twinkleEmoji';
import React, { useEffect, useMemo, useState, useRef } from 'react';
import EditActions from './EditActions';
import useEditPolish from '~/helpers/hooks/useEditPolish';
import { describeContentMutationError } from '~/helpers/contentPermissions';
import Textarea from '~/components/Texts/Textarea';
import { useKeyContext } from '~/contexts';
import { editFormTextStates } from '~/constants/state';
import { css } from '@emotion/css';
import {
  exceedsCharLimit,
  stringIsEmpty,
  addEmoji,
  finalizeEmoji,
  replaceFakeAtSymbol
} from '~/helpers/stringHelpers';

export default function EditTextArea({
  allowEmptyText,
  autoFocus = false,
  compactMode = false,
  contentId,
  contentType,
  disabled,
  inputType = 'message',
  marginTop = '1rem',
  maxRows,
  onCancel,
  onEditDone,
  placeholder = 'Enter text',
  rows = 4,
  style,
  isPinned,
  text
}: {
  allowEmptyText?: boolean;
  autoFocus?: boolean;
  compactMode?: boolean;
  contentId: number;
  contentType: string;
  disabled?: boolean;
  inputType?: string;
  marginTop?: string;
  maxRows?: number;
  onCancel: () => any;
  onEditDone: (text: string, polishOriginal?: string) => any;
  placeholder?: string;
  rows?: number;
  style?: React.CSSProperties;
  isPinned?: boolean;
  text: string;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const banned = useKeyContext((v) => v.myState.banned);
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const key = contentId + contentType + (isPinned ? 'pinned' : '');
  const saved = editFormTextStates[key];
  const original = replaceFakeAtSymbol(text);
  const [editText, setEditText] = useState<string>(saved?.text ?? original);
  const writing = useEditPolish(editText, handleSetEditText, saved?.original);
  const draft = useRef({ text: editText, original: writing.original });
  draft.current = { text: editText, original: writing.original };
  const resolvedRows = compactMode && rows === 4 ? 2 : rows;
  const textAreaClassName = compactMode
    ? css`
        font-size: 1.1rem !important;
        line-height: 1.35 !important;
        padding: 0.58rem ${supportsTwinkleEmoji(contentType) ? '44px' : '0.7rem'} 0.58rem 0.7rem !important;
      `
    : '';

  const commentExceedsCharLimit = useMemo(
    () =>
      exceedsCharLimit({
        contentType,
        text: editText,
        inputType
      }),
    [editText, contentType, inputType]
  );

  useEffect(() => {
    return function saveTextBeforeUnmount() {
      if (draft.current.text !== original && !submitting.current) {
        editFormTextStates[key] = draft.current;
      } else {
        delete editFormTextStates[key];
      }
    };
  }, [key, original]);

  return (
    <div style={{ lineHeight: 1, ...style }}>
      <Textarea
        emojiPicker={supportsTwinkleEmoji(contentType)}
        className={textAreaClassName}
        placeholder={placeholder}
        autoFocus={autoFocus}
        style={{
          marginTop: compactMode ? '0.35rem' : marginTop,
          minHeight: compactMode ? '3.1rem' : undefined,
          position: 'relative'
        }}
        hasError={!!commentExceedsCharLimit}
        maxRows={maxRows}
        minRows={resolvedRows}
        readOnly={isEditing}
        value={editText}
        onChange={handleChange}
        onKeyUp={handleKeyUp}
      />
      {commentExceedsCharLimit && (
        <small style={{ color: 'red', fontSize: '1.3rem', lineHeight: 1 }}>
          {commentExceedsCharLimit?.message}
        </small>
      )}
      {error && <small role="alert">{error}</small>}
      <EditActions
        writing={writing}
        blocked={disabled || !!banned?.posting}
        saving={isEditing}
        disabled={(!allowEmptyText && stringIsEmpty(editText)) ||
          !!commentExceedsCharLimit || original === editText}
        onSave={onSubmit}
        onCancel={handleCancel}
      />
    </div>
  );

  function handleChange(event: any) {
    handleSetEditText(event.target.value);
  }

  function handleCancel() {
    submitting.current = true;
    delete editFormTextStates[key];
    onCancel();
  }

  function handleKeyUp(event: any) {
    if (event.key === ' ') {
      handleSetEditText(addEmoji(event.target.value));
    }
  }

  function handleSetEditText(text: string) {
    setEditText(text);
    setError('');
  }

  async function onSubmit() {
    if (disabled || banned?.posting || submitting.current) return;
    submitting.current = true;
    setIsEditing(true);
    try {
      await onEditDone(finalizeEmoji(editText), writing.original);
      delete editFormTextStates[contentId + contentType + 'pinned'];
      delete editFormTextStates[contentId + contentType];
    } catch (error) {
      submitting.current = false;
      setError(describeContentMutationError(error, 'Could not save your edit. Please try again.'));
    } finally {
      setIsEditing(false);
    }
  }
}
