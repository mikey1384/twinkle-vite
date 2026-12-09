import React, { useEffect, useMemo, useRef, useState } from 'react';
import { assistantVoiceForUserId } from '~/helpers/assistantVoice';
import UsernameText from '~/components/Texts/UsernameText';
import DropdownButton from '~/components/Buttons/DropdownButton';
import RichText from '~/components/Texts/RichText';
import ReadAloudButton from '~/components/Texts/RichText/ReadAloudButton';
import Button from '~/components/Button';
import Textarea from '~/components/Texts/Textarea';
import Input from '~/components/Texts/Input';
import Icon from '~/components/Icon';
import { timeSince } from '~/helpers/timeStampHelpers';
import {
  exceedsCharLimit,
  isValidUrl,
  stringIsEmpty,
  addEmoji,
  finalizeEmoji,
  replaceFakeAtSymbol
} from '~/helpers/stringHelpers';
import { css } from '@emotion/css';
import { useContentState } from '~/helpers/hooks';
import useRecommenderProtection from '~/helpers/hooks/useRecommenderProtection';
import { useContentContext, useInputContext, useKeyContext } from '~/contexts';import { useRoleColor } from '~/theme/hooks/useRoleColor';

const addedByLabel = 'Added by';
const editLabel = 'Edit';
const deleteLabel = 'Delete';
const enterDescriptionLabel = 'Enter Description';
const enterTitleLabel = 'Enter Title';
const enterUrlLabel = 'Enter URL';

export default function Description({
  description,
  onDelete,
  onEditDone,
  linkId,
  timeStamp,
  title,
  uploader,
  url,
  userCanEditThis,
  userIsUploader
}: {
  description?: string;
  onDelete: () => void;
  onEditDone: (v: any) => void;
  linkId: number;
  timeStamp: number;
  title: string;
  uploader: { id: number; username: string };
  url: string;
  userCanEditThis: boolean;
  userIsUploader: boolean;
}) {
  const timerRef: React.RefObject<any> = useRef(null);
  const [urlHasError, setUrlHasError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const canDelete = useKeyContext((v) => v.myState.canDelete);
  const canEdit = useKeyContext((v) => v.myState.canEdit);
  const { colorKey: doneColor } = useRoleColor('done', {
    fallback: 'blue'
  });
  const onSetIsEditing = useContentContext((v) => v.actions.onSetIsEditing);
  const editState = useInputContext((v) => v.state['edit' + 'url' + linkId]);
  const onSetEditForm = useInputContext((v) => v.actions.onSetEditForm);
  const { isEditing, maxRecommenderLevel, recommendations } = useContentState({
    contentType: 'url',
    contentId: linkId
  });

  useEffect(() => {
    if (!editState) {
      onSetEditForm({
        contentId: linkId,
        contentType: 'url',
        form: {
          editedDescription: replaceFakeAtSymbol(description || ''),
          editedTitle: title || '',
          editedUrl: url
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditing, title, description, url, linkId, !!editState]);

  const editForm = useMemo(() => editState || {}, [editState]);
  const {
    editedTitle: prevEditedTitle = '',
    editedDescription: prevEditedDescription = '',
    editedUrl: prevEditedUrl = ''
  } = editForm;

  const [editedTitle, setEditedTitle] = useState(prevEditedTitle || title);
  const editedTitleRef = useRef(prevEditedTitle || title);
  useEffect(() => {
    handleTitleChange(prevEditedTitle || title);
  }, [prevEditedTitle, title]);

  const [editedDescription, setEditedDescription] = useState(
    prevEditedDescription || description
  );
  const editedDescriptionRef = useRef(prevEditedDescription || description);

  useEffect(() => {
    handleDescriptionChange(prevEditedDescription || description);
  }, [description, prevEditedDescription]);

  const [editedUrl, setEditedUrl] = useState(prevEditedUrl || url);
  const editedUrlRef = useRef(prevEditedUrl || url);

  useEffect(() => {
    handleUrlChange(prevEditedUrl || url);
  }, [url, prevEditedUrl]);

  const descriptionExceedsCharLimit = useMemo(
    () =>
      exceedsCharLimit({
        contentType: 'url',
        inputType: 'description',
        text: editedDescription
      }),
    [editedDescription]
  );

  const titleExceedsCharLimit = useMemo(
    () =>
      exceedsCharLimit({
        contentType: 'url',
        inputType: 'title',
        text: editedTitle
      }),
    [editedTitle]
  );

  const urlExceedsCharLimit = useMemo(
    () =>
      exceedsCharLimit({
        contentType: 'url',
        inputType: 'url',
        text: editedUrl
      }),
    [editedUrl]
  );

  // a higher-level recommender locks Edit and Delete for lower moderators;
  // the uploader always keeps them
  const protectedByRecommender = useRecommenderProtection({
    contentType: 'url',
    maxRecommenderLevel,
    recommendations,
    viewerIsOwner: userIsUploader
  });
  const editButtonShown =
    !protectedByRecommender && (userIsUploader || userCanEditThis);

  const editMenuItems = useMemo(() => {
    if (protectedByRecommender) return [];
    const items = [];
    if (userIsUploader || canEdit) {
      items.push({
        label: (
          <>
            <Icon icon="pencil-alt" />
            <span style={{ marginLeft: '1rem' }}>{editLabel}</span>
          </>
        ),
        onClick: () =>
          onSetIsEditing({
            contentId: linkId,
            contentType: 'url',
            isEditing: true
          })
      });
    }
    if (userIsUploader || canDelete) {
      items.push({
        label: (
          <>
            <Icon icon="trash-alt" />
            <span style={{ marginLeft: '1rem' }}>{deleteLabel}</span>
          </>
        ),
        onClick: onDelete
      });
    }
    return items;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canDelete, canEdit, linkId, protectedByRecommender, userIsUploader]);

  const urlIsEmpty = useMemo(() => stringIsEmpty(editedUrl), [editedUrl]);
  const urlIsValid = useMemo(() => isValidUrl(editedUrl), [editedUrl]);

  const doneButtonDisabled = useMemo(() => {
    const titleIsEmpty = stringIsEmpty(editedTitle);
    const titleChanged = editedTitle !== title;
    const urlChanged = editedUrl !== url;
    const descriptionChanged = editedDescription !== description;
    if (!urlIsValid) return true;
    if (urlIsEmpty) return true;
    if (titleIsEmpty) return true;
    if (!titleChanged && !descriptionChanged && !urlChanged) return true;
    if (titleExceedsCharLimit) return true;
    if (descriptionExceedsCharLimit) return true;
    if (urlExceedsCharLimit) return true;
    return false;
  }, [
    description,
    descriptionExceedsCharLimit,
    editedDescription,
    editedTitle,
    editedUrl,
    title,
    titleExceedsCharLimit,
    url,
    urlExceedsCharLimit,
    urlIsEmpty,
    urlIsValid
  ]);

  useEffect(() => {
    clearTimeout(timerRef.current);
    setUrlHasError(false);
    const urlHasError = !stringIsEmpty(editedUrl) && !isValidUrl(editedUrl);
    if (urlHasError) {
      timerRef.current = setTimeout(() => setUrlHasError(true), 500);
    }
  }, [editedUrl]);

  useEffect(() => {
    return function onUnmount() {
      onSetEditForm({
        contentId: linkId,
        contentType: 'url',
        form: {
          editedDescription: editedDescriptionRef.current,
          editedTitle: editedTitleRef.current,
          editedUrl: editedUrlRef.current
        }
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div style={{ position: 'relative', padding: '1.6rem 1.4rem 0 1.4rem' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: '1rem',
          width: '100%'
        }}
      >
        <div
          style={{
            flex: '1 1 auto',
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: '0.45rem'
          }}
        >
          {isEditing ? (
            <>
              <Input
                className={css`
                  width: 100%;
                `}
                style={titleExceedsCharLimit?.style}
                placeholder={`${enterTitleLabel}...`}
                value={editedTitle}
                onChange={handleTitleChange}
                onKeyUp={(event: any) => {
                  if (event.key === ' ') {
                    handleTitleChange(addEmoji(event.target.value));
                  }
                }}
              />
              {titleExceedsCharLimit && (
                <small style={{ color: 'red' }}>
                  {titleExceedsCharLimit.message}
                </small>
              )}
            </>
          ) : (
            <h2
              className={css`
                margin: 0;
                font-size: 2.1rem;
                font-weight: 800;
                line-height: 1.25;
                letter-spacing: -0.015em;
                color: #0f172a;
                word-break: break-word;
              `}
            >
              {title}
            </h2>
          )}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.85rem',
              flexWrap: 'wrap',
              color: '#64748b'
            }}
          >
            <small style={{ fontSize: '1.3rem' }}>
              {addedByLabel} <UsernameText user={uploader} /> (
              {timeSince(timeStamp)})
            </small>
            {!isEditing && (
              <ReadAloudButton
                text={description || ''}
                contentKey={`url-${linkId}-description`}
                voice={assistantVoiceForUserId(uploader?.id)}
              />
            )}
          </div>
        </div>
        {editButtonShown && !isEditing && (
          <DropdownButton
            icon="ellipsis-h"
            style={{ display: 'inline-flex', flexShrink: 0 }}
            menuProps={editMenuItems}
          />
        )}
      </div>
      <div
        style={{
          marginTop: '2rem',
          whiteSpace: 'pre-wrap',
          overflowWrap: 'break-word',
          wordBreak: 'break-word'
        }}
      >
        {isEditing ? (
          <div>
            <div style={{ marginBottom: '1rem' }}>
              <Input
                placeholder={`${enterUrlLabel}...`}
                style={urlExceedsCharLimit?.style}
                value={editedUrl}
                hasError={urlHasError}
                onChange={handleUrlChange}
              />
              {urlHasError && (
                <small style={{ color: 'red' }}>Please check the url</small>
              )}
            </div>
            <Textarea
              minRows={4}
              placeholder={`${enterDescriptionLabel}...`}
              value={editedDescription}
              onChange={(event: any) =>
                handleDescriptionChange(event.target.value)
              }
              onKeyUp={(event: any) => {
                if (event.key === ' ') {
                  handleDescriptionChange(addEmoji(event.target.value));
                }
              }}
              hasError={!!descriptionExceedsCharLimit}
              style={{
                marginTop: '1rem'
              }}
            />
            {descriptionExceedsCharLimit && (
              <small style={{ color: 'red' }}>
                {descriptionExceedsCharLimit?.message}
              </small>
            )}
            <div
              style={{
                justifyContent: 'center',
                display: 'flex',
                marginTop: '1rem'
              }}
            >
              <Button
                variant="ghost"
                style={{ marginRight: '1rem' }}
                onClick={onEditCancel}
              >
                Cancel
              </Button>
              <Button
                color={doneColor}
                disabled={doneButtonDisabled}
                loading={submitting}
                onClick={onEditFinish}
              >
                Done
              </Button>
            </div>
          </div>
        ) : (
          <RichText contentType="url" contentId={linkId} maxLines={20}>
            {description || ''}
          </RichText>
        )}
      </div>
    </div>
  );

  function handleTitleChange(text: string) {
    setEditedTitle(text);
    editedTitleRef.current = text;
  }

  function handleDescriptionChange(text: string) {
    setEditedDescription(text);
    editedDescriptionRef.current = text;
  }

  function handleUrlChange(text: string) {
    setEditedUrl(text.trim());
    editedUrlRef.current = text;
  }

  function onEditCancel() {
    onSetEditForm({
      contentId: linkId,
      contentType: 'url',
      form: undefined
    });
    onSetIsEditing({
      contentId: linkId,
      contentType: 'url',
      isEditing: false
    });
  }

  async function onEditFinish() {
    try {
      setSubmitting(true);
      await onEditDone({
        editedUrl,
        editedTitle: finalizeEmoji(editedTitle),
        editedDescription: finalizeEmoji(editedDescription),
        contentId: linkId,
        contentType: 'url'
      });
      onSetEditForm({
        contentId: linkId,
        contentType: 'url',
        form: undefined
      });
      onSetIsEditing({
        contentId: linkId,
        contentType: 'url',
        isEditing: false
      });
    } catch (error) {
      console.error(error);
    } finally {
      setSubmitting(false);
    }
  }
}
