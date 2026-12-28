import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useRef
} from 'react';
import EditActions from '~/components/Texts/EditActions';
import useEditPolish from '~/helpers/hooks/useEditPolish';
import { describeContentMutationError } from '~/helpers/contentPermissions';
import TextEditSection from './TextEditSection';
import { useInputContext, useKeyContext } from '~/contexts';
import { css } from '@emotion/css';
import {
  addEmoji,
  exceedsCharLimit,
  finalizeEmoji,
  stringIsEmpty,
  isValidUrl,
  isValidYoutubeUrl,
  replaceFakeAtSymbol
} from '~/helpers/stringHelpers';
import { Color } from '~/constants/css';

function ContentEditor({
  disabled,
  autoFocusTitle,
  comment = '',
  content = '',
  contentId,
  contentType,
  description = '',
  filePath,
  onDismiss,
  onEditContent,
  secretAnswer = '',
  style,
  title = '',
  topic
}: {
  disabled?: boolean;
  autoFocusTitle?: boolean;
  comment?: string;
  content?: string;
  contentId: number;
  contentType: string;
  description?: string;
  filePath?: string;
  onDismiss: () => void;
  onEditContent: (args: any) => void;
  secretAnswer?: string;
  style?: React.CSSProperties;
  title?: string;
  // a reflection's topic; left out when it isn't the author's to change
  topic?: string;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const banned = useKeyContext((v) => v.myState.banned);
  const defaultInputState = useMemo(
    () => ({
      editedContent: replaceFakeAtSymbol(content || ''),
      editedComment: replaceFakeAtSymbol(comment || ''),
      editedDescription: replaceFakeAtSymbol(description || ''),
      editedSecretAnswer: replaceFakeAtSymbol(secretAnswer || ''),
      editedTitle: title || '',
      editedTopic: topic || '',
      editedUrl:
        contentType === 'video'
          ? `https://www.youtube.com/watch?v=${content}`
          : contentType === 'url'
          ? content
          : ''
    }),
    [comment, content, contentType, description, secretAnswer, title, topic]
  );
  const prevInputState = useInputContext(
    (v) => v.state['edit' + contentType + contentId]
  );
  const onSetEditForm = useInputContext((v) => v.actions.onSetEditForm);
  const inputStateRef = useRef(prevInputState || defaultInputState);
  const [inputState, setInputState] = useState(
    prevInputState || defaultInputState
  );

  const editForm = useMemo(() => inputState || {}, [inputState]);
  const {
    editedContent = '',
    editedComment = '',
    editedDescription = '',
    editedSecretAnswer = '',
    editedTitle = '',
    editedTopic = topic || '',
    editedUrl = ''
  } = editForm;
  const topicChanged =
    topic !== undefined && editedTopic.trim() !== topic.trim();
  const editedUrlIsEmpty = useMemo(() => stringIsEmpty(editedUrl), [editedUrl]);
  const editedTitleIsEmpty = useMemo(
    () => stringIsEmpty(editedTitle),
    [editedTitle]
  );
  const editedCommentIsEmpty = useMemo(
    () => stringIsEmpty(editedComment),
    [editedComment]
  );
  const descriptionExceedsCharLimit = useMemo(
    () =>
      exceedsCharLimit({
        contentType,
        inputType: 'description',
        text: contentType === 'comment' ? editedComment : editedDescription
      }),
    [contentType, editedComment, editedDescription]
  );
  const secretAnswerExceedsCharLimit = useMemo(
    () =>
      exceedsCharLimit({
        inputType: 'description',
        contentType,
        text: editedSecretAnswer
      }),
    [contentType, editedSecretAnswer]
  );
  const titleExceedsCharLimit = useMemo(
    () =>
      exceedsCharLimit({
        contentType,
        inputType: 'title',
        text: editedTitle
      }),
    [contentType, editedTitle]
  );
  const urlExceedsCharLimit = useMemo(
    () =>
      exceedsCharLimit({
        contentType,
        inputType: 'url',
        text: editedUrl
      }),
    [contentType, editedUrl]
  );
  const editButtonDisabled = useMemo(() => {
    const contentUrl =
      contentType === 'video'
        ? `https://www.youtube.com/watch?v=${content}`
        : content;
    const isValid =
      contentType === 'video'
        ? isValidYoutubeUrl(editedUrl)
        : isValidUrl(editedUrl);
    if (titleExceedsCharLimit) {
      return true;
    }
    if (descriptionExceedsCharLimit) {
      return true;
    }
    if (secretAnswerExceedsCharLimit) {
      return true;
    }
    if (
      (contentType === 'video' || contentType === 'url') &&
      urlExceedsCharLimit
    ) {
      return true;
    }

    switch (contentType) {
      case 'video':
      case 'url':
        if (editedUrlIsEmpty || editedTitleIsEmpty || !isValid) {
          return true;
        }
        if (
          editedUrl === contentUrl &&
          editedTitle === title &&
          editedDescription === description
        ) {
          return true;
        }
        return false;
      case 'comment':
        if ((editedCommentIsEmpty && !filePath) || editedComment === comment) {
          return true;
        }
        return false;
      case 'dailyReflection':
        return (
          stringIsEmpty(editedDescription) ||
          (editedDescription === description && !topicChanged)
        );
      case 'subject':
        if (
          editedTitleIsEmpty ||
          (editedTitle === title &&
            editedDescription === description &&
            editedSecretAnswer === secretAnswer)
        ) {
          return true;
        }
        return false;
      default:
        return true;
    }
  }, [
    comment,
    content,
    contentType,
    description,
    descriptionExceedsCharLimit,
    editedComment,
    editedCommentIsEmpty,
    editedDescription,
    editedSecretAnswer,
    editedTitle,
    editedTitleIsEmpty,
    editedUrl,
    editedUrlIsEmpty,
    filePath,
    secretAnswer,
    secretAnswerExceedsCharLimit,
    title,
    titleExceedsCharLimit,
    topicChanged,
    urlExceedsCharLimit
  ]);

  const handleSetInputState = useCallback((newState: object | null) => {
    setSubmitError('');
    setInputState(newState);
    inputStateRef.current = newState;
  }, []);

  const handleDismiss = useCallback(() => {
    handleSetInputState(null);
    onDismiss();
  }, [handleSetInputState, onDismiss]);

  const bodyKey = contentType === 'comment' ? 'editedComment' : 'editedDescription';
  const writing = useEditPolish(editForm[bodyKey] || '', (value) =>
    handleSetInputState({ ...editForm, [bodyKey]: value }), prevInputState?.polishOriginal);
  const titleWriting = useEditPolish(editedTitle, (value) =>
    handleSetInputState({ ...editForm, editedTitle: value }), prevInputState?.polishTitleOriginal);
  const secretWriting = useEditPolish(editedSecretAnswer, (value) =>
    handleSetInputState({ ...editForm, editedSecretAnswer: value }), prevInputState?.polishSecretOriginal);
  const blocked = disabled || !!banned?.posting;
  const reviewing = [writing, titleWriting, secretWriting].some(
    field => field.pending || !!field.preview
  );
  const polish = {
    polishOriginal: writing.original,
    polishTitleOriginal: titleWriting.original,
    polishSecretOriginal: secretWriting.original
  };
  const polishRef = useRef(polish);
  polishRef.current = polish;

  async function handleSubmit() {
    if (blocked || reviewing || isEditing || editButtonDisabled) return;
    setIsEditing(true);
    setSubmitError('');
    try {
      await onEditContent({
        ...editForm,
        ...polish,
        contentId,
        contentType,
        editedComment: finalizeEmoji(editedComment),
        editedContent: finalizeEmoji(editedContent),
        // words nobody touched go back exactly as they were, so changing only
        // the topic doesn't count as rewriting them
        editedDescription:
          editedDescription === defaultInputState.editedDescription
            ? description
            : finalizeEmoji(editedDescription),
        editedSecretAnswer: finalizeEmoji(editedSecretAnswer),
        editedTitle: finalizeEmoji(editedTitle),
        editedTopic: topicChanged ? editedTopic : undefined
      });
      handleDismiss();
    } catch (error: any) {
      setSubmitError(describeContentMutationError(error,
        (contentType === 'dailyReflection' && error?.message) ||
          'Could not save your edit. Please try again.'
      ));
    } finally {
      setIsEditing(false);
    }
  }

  useEffect(() => {
    return function saveInputStateBeforeUnmount() {
      onSetEditForm({
        contentId,
        contentType,
        form: inputStateRef.current && { ...inputStateRef.current, ...polishRef.current }
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentId, contentType]);

  return (
    <div
      style={style}
      className={css`
        small {
          font-size: 1.3rem;
          line-height: 2.5rem;
        }
      `}
    >
      <TextEditSection
        autoFocusTitle={autoFocusTitle}
        bodyWriting={writing}
        titleWriting={titleWriting}
        secretWriting={secretWriting}
        disabled={isEditing || blocked}
        editedComment={editedComment}
        editedDescription={editedDescription}
        editedSecretAnswer={editedSecretAnswer}
        editedUrl={editedUrl}
        editedTitle={editedTitle}
        editedTopic={topic === undefined ? undefined : editedTopic}
        onTopicChange={(text) =>
          handleSetInputState({ ...editForm, editedTopic: text })
        }
        contentType={contentType}
        descriptionExceedsCharLimit={descriptionExceedsCharLimit}
        urlExceedsCharLimit={urlExceedsCharLimit}
        secretAnswerExceedsCharLimit={secretAnswerExceedsCharLimit}
        titleExceedsCharLimit={titleExceedsCharLimit}
        onSecretAnswerChange={(event) => {
          const { value } = event.target;
          handleSetInputState({
            ...editForm,
            editedSecretAnswer: value
          });
        }}
        onTextAreaChange={(event) => {
          const { value } = event.target;
          if (submitError) setSubmitError('');
          handleSetInputState({
            ...editForm,
            [contentType === 'comment' ? 'editedComment' : 'editedDescription']:
              value
          });
        }}
        onTextAreaKeyUp={(event) => {
          const { value } = event.target;
          handleSetInputState({
            ...editForm,
            [contentType === 'comment' ? 'editedComment' : 'editedDescription']:
              addEmoji(value)
          });
        }}
        onTitleChange={(text) =>
          handleSetInputState({
            ...editForm,
            editedTitle: text
          })
        }
        onTitleKeyUp={(event) =>
          handleSetInputState({
            ...editForm,
            editedTitle: addEmoji(event.target.value)
          })
        }
        onUrlChange={(url) =>
          handleSetInputState({
            ...editForm,
            editedUrl: url.trim()
          })
        }
      />
      {submitError ? (
        <p
          role="alert"
          className={css`
            margin-top: 1rem;
            color: ${Color.rose()};
            font-size: 1.3rem;
            line-height: 1.5;
          `}
        >
          {submitError}
        </p>
      ) : null}
      <EditActions
        writing={contentType === 'subject' ? undefined : writing}
        disabled={editButtonDisabled || reviewing}
        blocked={blocked}
        saving={isEditing}
        onSave={handleSubmit}
        onCancel={handleDismiss}
        saveLabel={contentType === 'dailyReflection' ? 'Save' : 'Done'}
      />
    </div>
  );
}

export default memo(ContentEditor);
