import React, { useRef, useState } from 'react';
import useEditPolish from '~/helpers/hooks/useEditPolish';
import usePendingAction from '~/helpers/hooks/usePendingAction';
import { describeContentMutationError } from '~/helpers/contentPermissions';
import { WritingPolishButton, WritingPolishPreview } from '~/components/WritingPolish';
import Input from '~/components/Texts/Input';
import Icon from '~/components/Icon';
import Button from '~/components/Button';
import { useOutsideClick } from '~/helpers/hooks';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import {
  addEmoji,
  finalizeEmoji,
  stringIsEmpty
} from '~/helpers/stringHelpers';
import { edit } from '~/constants/placeholders';

export default function EditTitleForm({
  autoFocus,
  maxLength = 100,
  placeholder = edit.title,
  onClickOutSide,
  style,
  inputStyle,
  onEditSubmit,
  disabled,
  ...props
}: {
  autoFocus?: boolean;
  inputStyle?: any;
  maxLength?: number;
  placeholder?: string;
  onClickOutSide: () => void;
  onEditSubmit: (title: string, polishTitleOriginal?: string) => Promise<void>;
  disabled?: boolean;
  style?: React.CSSProperties;
  title: string;
}) {
  const { colorKey: successColorKey } = useRoleColor('success', {
    fallback: 'green'
  });
  const [title, setTitle] = useState(props.title);
  const [error, setError] = useState('');
  const { pendingAction, runAction } = usePendingAction();
  const writing = useEditPolish(title, setTitle);
  const savingEdit = !!pendingAction;
  const saveDisabled =
    disabled || savingEdit || writing.pending || !!writing.preview || title.length > maxLength;
  const FormRef = useRef(null);

  useOutsideClick(FormRef, onClickOutSide, { enabled: !savingEdit });

  return (
    <div style={style} ref={FormRef}>
      <div style={{ width: '100%', display: 'flex', alignItems: 'center' }}>
        <Input
          emojiPicker
          style={{
            width: '100%',
            minWidth: 0,
            color: title?.length > maxLength && 'red',
            ...inputStyle
          }}
          disabled={savingEdit}
          autoFocus={autoFocus}
          placeholder={placeholder}
          value={title}
          onChange={(text) => setTitle(text)}
          onKeyUp={handleKeyUp}
        />
        {!stringIsEmpty(title) && (
          <Button
            loading={savingEdit}
            style={{ marginLeft: '1rem', zIndex: 1000 }}
            disabled={saveDisabled}
            aria-label="Save title"
            color={successColorKey || 'green'}
            onClick={handleEditSubmit}
          >
            <Icon icon="check" size="lg" />
          </Button>
        )}
      </div>
      <WritingPolishPreview writing={writing} disabled={disabled || savingEdit} />
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          marginTop: '0.6rem',
          gap: '0.6rem'
        }}
      >
        <WritingPolishButton
          writing={writing}
          edit
          disabled={disabled || savingEdit || !!writing.preview}
        />
        <small
          style={{
            color: title?.length > maxLength ? 'red' : '',
            fontSize: '1.3rem',
            lineHeight: '2rem'
          }}
        >
          {title?.length}/{maxLength} Characters
        </small>
      </div>
      {error && <small role="alert">{error}</small>}
    </div>
  );

  function handleKeyUp(event: any) {
    setTitle(addEmoji(event.target.value));
    if (event.keyCode === 13) {
      handleEditSubmit();
    }
  }

  function handleEditSubmit() {
    if (saveDisabled) return;
    if (!stringIsEmpty(title) && title !== props.title) {
      void runAction('save', async () => {
        setError('');
        try {
          await onEditSubmit(finalizeEmoji(title), writing.original);
        } catch (error) {
          setError(describeContentMutationError(error, 'Could not save the title. Please try again.'));
        }
      });
    } else {
      onClickOutSide();
    }
  }
}
