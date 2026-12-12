import React, { useEffect, useMemo, useState } from 'react';
import UsernameText from '~/components/Texts/UsernameText';
import UserListModal from '~/components/Modals/UserListModal';
import DropdownButton from '~/components/Buttons/DropdownButton';
import WritingProvenanceBadge from '~/components/WritingProvenanceBadge';
import type { WritingProvenanceFields } from '~/types';
import EditTitleForm from '~/components/Forms/EditTitleForm';
import ConfirmModal from '~/components/Modals/ConfirmModal';
import Embedly from '~/components/Embedly';
import Icon from '~/components/Icon';
import { useNavigate } from 'react-router-dom';
import { Color, mobileMaxWidth } from '~/constants/css';
import { css } from '@emotion/css';
import { timeSince } from '~/helpers/timeStampHelpers';
import { useContentState, useMyLevel } from '~/helpers/hooks';
import useRecommenderProtection from '~/helpers/hooks/useRecommenderProtection';
import {
  useAppContext,
  useContentContext,
  useExploreContext,
  useKeyContext
} from '~/contexts';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
const editLabel = 'Edit';
const removeLabel = 'Remove';

export default function LinkItem({
  link: { id, numComments, likes, timeStamp, title, uploader, ...embedProps }
}: {
  link: WritingProvenanceFields & {
    content: string;
    id: number;
    numComments: number;
    siteUrl: string;
    thumbUrl: string;
    title: string;
    timeStamp: number;
    uploader: {
      level: number;
      id: number;
      username: string;
    };
    likes: { id: number; username: string; profilePicUrl: string }[];
    maxRecommenderLevel?: number;
  };
}) {
  const navigate = useNavigate();
  const deleteContent = useAppContext((v) => v.requestHelpers.deleteContent);
  const editContent = useAppContext((v) => v.requestHelpers.editContent);
  const level = useKeyContext((v) => v.myState.level);
  const userId = useKeyContext((v) => v.myState.userId);
  const { canDelete, canEdit } = useMyLevel();
  const { color: linkColor } = useRoleColor('link', {
    fallback: 'logoBlue'
  });
  const onEditLinkPage = useExploreContext((v) => v.actions.onEditLinkPage);
  const onDeleteContent = useContentContext((v) => v.actions.onDeleteContent);
  const onEditContent = useContentContext((v) => v.actions.onEditContent);
  const onInitContent = useContentContext((v) => v.actions.onInitContent);
  const {
    loaded,
    isDeleted,
    maxRecommenderLevel: liveMaxRecommenderLevel,
    recommendations
  } = useContentState({
    contentType: 'url',
    contentId: id
  });
  // the row's level on first paint, then the live recommendation state
  const protectedByRecommender = useRecommenderProtection({
    contentType: 'url',
    maxRecommenderLevel:
      liveMaxRecommenderLevel ?? embedProps.maxRecommenderLevel,
    recommendations,
    ownerId: uploader?.id
  });
  const [confirmModalShown, setConfirmModalShown] = useState(false);
  const [userListModalShown, setUserListModalShown] = useState(false);
  const [onEdit, setOnEdit] = useState(false);
  useEffect(() => {
    if (!loaded) {
      onInitContent({
        contentId: id,
        contentType: 'url',
        id,
        likes,
        timeStamp,
        title,
        uploader,
        ...embedProps
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const userIsUploader = userId === uploader.id;

  const editButtonShown = useMemo(() => {
    if (protectedByRecommender) return false;
    const userCanEditThis = (canEdit || canDelete) && level > uploader.level;
    return userIsUploader || userCanEditThis;
  }, [
    level,
    canDelete,
    canEdit,
    protectedByRecommender,
    uploader.level,
    userIsUploader
  ]);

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
        onClick: () => setOnEdit(true)
      });
    }
    if (userIsUploader || canDelete) {
      items.push({
        label: (
          <>
            <Icon icon="trash-alt" />
            <span style={{ marginLeft: '1rem' }}>{removeLabel}</span>
          </>
        ),
        onClick: () => setConfirmModalShown(true)
      });
    }
    return items;
  }, [canDelete, canEdit, protectedByRecommender, userIsUploader]);

  const uploadedLabel = useMemo(() => {
    return (
      <>
        Uploaded {`${timeSince(timeStamp)} `}
        by <UsernameText user={uploader} />
      </>
    );
  }, [timeStamp, uploader]);

  const likesLabel = useMemo(() => {
    return (
      <>
        <span
          style={{ cursor: 'pointer' }}
          onClick={() => setUserListModalShown(true)}
        >
          {`${likes.length}`} like
          {likes.length > 1 ? 's' : ''}
        </span>
        &nbsp;&nbsp;
      </>
    );
  }, [likes.length]);

  const commentsLabel = useMemo(() => {
    return (
      <span>
        {numComments} comment
        {numComments > 1 ? 's' : ''}
      </span>
    );
  }, [numComments]);

  return !isDeleted ? (
    <nav
      className={css`
        display: flex;
        width: 100%;
        section {
          display: flex;
          justify-content: space-between;
        }
      `}
    >
      <div
        onMouseUp={() => {
          if (!onEdit) navigate(`/links/${id}`);
        }}
        style={{ cursor: !onEdit ? 'pointer' : '' }}
        className={css`
          position: relative;
          width: 15%;
          &:after {
            content: '';
            display: block;
            padding-bottom: 35%;
          }
          @media (max-width: ${mobileMaxWidth}) {
            width: 20%;
          }
        `}
      >
        <Embedly
          imageOnly
          noLink
          style={{ width: '100%', height: '100%' }}
          loadingHeight="6rem"
          contentId={id}
        />
      </div>
      <section
        style={{
          marginLeft: '2rem',
          display: 'flex'
        }}
        className={css`
          width: ${editButtonShown ? 'CALC(85% - 6rem)' : '85%'};
          @media (max-width: ${mobileMaxWidth}) {
            width: ${editButtonShown ? 'CALC(80% - 6rem)' : '80%'};
          }
        `}
      >
        <div
          className={css`
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            width: 100%;
          `}
        >
          <div style={{ width: '100%' }}>
            <div
              className={css`
                width: 100%;
                a {
                  font-size: 2rem;
                  line-height: 1.2;
                  font-weight: bold;
                }
              `}
            >
              {!onEdit && (
                <p
                  onMouseUp={() => {
                    if (!onEdit) navigate(`/links/${id}`);
                  }}
                  style={{
                    width: '100%',
                    whiteSpace: 'nowrap',
                    textOverflow: 'ellipsis',
                    overflow: 'hidden',
                    cursor: 'pointer',
                    color: linkColor,
                    fontWeight: 'bold'
                  }}
                  className={css`
                    font-size: 2rem;
                    @media (max-width: ${mobileMaxWidth}) {
                      font-size: 1.5rem;
                    }
                  `}
                >
                  {title}
                </p>
              )}
              {onEdit && (
                <EditTitleForm
                  autoFocus
                  disabled={protectedByRecommender}
                  style={{ width: '100%' }}
                  maxLength={200}
                  title={title}
                  onEditSubmit={handleEditedTitleSubmit}
                  onClickOutSide={() => setOnEdit(false)}
                />
              )}
            </div>
            <div
              style={{
                fontSize: '1.2rem',
                lineHeight: '2rem'
              }}
            >
              {uploadedLabel}
              {!onEdit && (
                <WritingProvenanceBadge {...embedProps} contentType="url" contentId={id} />
              )}
            </div>
          </div>
          <div
            className={css`
              font-size: 1.3rem;
              font-weight: bold;
              color: ${Color.darkerGray()};
              margin-bottom: 0.5rem;
            `}
          >
            {likes.length > 0 ? likesLabel : null}
            {numComments > 0 ? commentsLabel : null}
          </div>
        </div>
      </section>
      {!onEdit && editButtonShown && (
        <div>
          <DropdownButton
            variant="ghost"
            size="sm"
            icon="ellipsis-h"
            color="neutral"
            menuProps={editMenuItems}
          />
        </div>
      )}
      {confirmModalShown && (
        <ConfirmModal
          title="Remove Link"
          onConfirm={handleDelete}
          onHide={() => setConfirmModalShown(false)}
        />
      )}
      {userListModalShown && (
        <UserListModal
          users={likes}
          onHide={() => setUserListModalShown(false)}
          title="People who liked this link"
        />
      )}
    </nav>
  ) : null;

  async function handleDelete() {
    await deleteContent({ id, contentType: 'url' });
    onDeleteContent({ contentType: 'url', contentId: id });
  }

  async function handleEditedTitleSubmit(text: string, polishTitleOriginal?: string) {
    const data = await editContent({
      editedTitle: text,
      polishTitleOriginal,
      contentId: id,
      contentType: 'url'
    });
    onEditContent({ data, contentType: 'url', contentId: id });
    onEditLinkPage({ id, data });
    setOnEdit(false);
  }
}
