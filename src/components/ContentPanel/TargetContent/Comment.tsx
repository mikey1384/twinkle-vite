import WritingProvenanceBadge from '~/components/WritingProvenanceBadge';
import React, { memo, useEffect, useMemo, useState } from 'react';
import DropdownButton from '~/components/Buttons/DropdownButton';
import ProfilePic from '~/components/ProfilePic';
import UsernameText from '~/components/Texts/UsernameText';
import EditTextArea from '~/components/Texts/EditTextArea';
import ConfirmModal from '~/components/Modals/ConfirmModal';
import RichText from '~/components/Texts/RichText';
import ErrorBoundary from '~/components/ErrorBoundary';
import ContentFileViewer from '~/components/ContentFileViewer';
import LoginToViewContent from '~/components/LoginToViewContent';
import AiEnergySponsorButton, {
  shouldRenderAiEnergySponsorNotice
} from '~/components/Comments/AiEnergySponsorButton';
import { css } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import { timeSince } from '~/helpers/timeStampHelpers';
import { Color } from '~/constants/css';
import { useContentState, useMyLevel } from '~/helpers/hooks';
import { getFileInfoFromFileName } from '~/helpers/stringHelpers';
import {
  useAppContext,
  useContentContext,
  useHomeContext,
  useKeyContext
} from '~/contexts';
import { Comment as CommentType } from '~/types';
import { getCommentActionPermissions } from '~/components/Comments/permissions';
import {
  describeContentMutationError,
  isViewerContentOwner,
  RECOMMENDER_PROTECTION_NOTICE,
  resolveMaxRecommenderLevel
} from '~/helpers/contentPermissions';
import RecommenderProtectionNotice from '~/components/RecommenderProtectionNotice';
import useRecommenderProtection, {
  useViewerHierarchyLevel
} from '~/helpers/hooks/useRecommenderProtection';

function Comment({
  comment,
  comment: { id, content, fileName, filePath, fileSize, timeStamp, thumbUrl },
  onDelete,
  onEditDone,
  theme
}: {
  comment: CommentType;
  onDelete: (v: any) => void;
  onEditDone: (v: any) => void;
  theme: string;
}) {
  const navigate = useNavigate();
  const level = useKeyContext((v) => v.myState.level);
  const userId = useKeyContext((v) => v.myState.userId);
  const { canDelete, canEdit } = useMyLevel();
  const deleteContent = useAppContext((v) => v.requestHelpers.deleteContent);
  const editContent = useAppContext((v) => v.requestHelpers.editContent);
  const onDeleteHomeFeedComment = useHomeContext(
    (v) => v.actions.onDeleteComment
  );
  const onSetIsEditing = useContentContext((v) => v.actions.onSetIsEditing);
  const { isEditing } = useContentState({
    contentType: 'comment',
    contentId: id
  });
  const { fileType } = getFileInfoFromFileName(fileName);
  const [confirmModalShown, setConfirmModalShown] = useState(false);
  // why the last edit or delete failed (the API's protection 403 included)
  const [mutationError, setMutationError] = useState('');
  const uploader = comment.uploader || {};
  const viewerHierarchyLevel = useViewerHierarchyLevel();
  // a pick that arrives while the editor or confirmation is open locks it
  const isProtectedByRecommender = useRecommenderProtection({
    contentType: 'comment',
    maxRecommenderLevel: comment.maxRecommenderLevel,
    recommendations: comment.recommendations,
    ownerId: uploader.id
  });
  const { userCanDeleteThis, userCanEditThis } = useMemo(
    () =>
      getCommentActionPermissions({
        canDelete,
        canEdit,
        maxRecommenderLevel: resolveMaxRecommenderLevel({
          maxRecommenderLevel: comment.maxRecommenderLevel,
          recommendations: comment.recommendations
        }),
        uploaderId: uploader.id,
        uploaderLevel: uploader.level,
        userId,
        userLevel: level,
        viewerHierarchyLevel
      }),
    [
      canDelete,
      canEdit,
      level,
      comment.maxRecommenderLevel,
      comment.recommendations,
      uploader.id,
      uploader.level,
      userId,
      viewerHierarchyLevel
    ]
  );
  // A pick from a higher-level member can arrive while the editor or the
  // delete confirmation is open: the confirmation closes, the editor keeps
  // the draft but can no longer save.
  useEffect(() => {
    if (isProtectedByRecommender) setConfirmModalShown(false);
  }, [isProtectedByRecommender]);
  const dropdownMenuItems = useMemo(() => {
    const items = [];
    if (userCanEditThis) {
      items.push({
        label: 'Edit',
        onClick: () => {
          setMutationError('');
          onSetIsEditing({
            contentId: id,
            contentType: 'comment',
            isEditing: true
          });
        }
      });
    }
    if (userCanDeleteThis) {
      items.push({
        label: 'Remove',
        onClick: () => setConfirmModalShown(true)
      });
    }
    return items;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, userCanDeleteThis, userCanEditThis]);

  return (
    <ErrorBoundary
      componentPath="ContentPanel/TargetContent/Comment"
      className={css`
        display: flex;
        width: 100%;
        flex-direction: column;
        padding: 1rem;
      `}
    >
      {!isEditing && dropdownMenuItems.length > 0 && (
        <div
          className={css`
            width: 100%;
            position: relative;
            display: flex;
            flex-direction: row-reverse;
          `}
        >
          <DropdownButton
            variant="solid"
            tone="raised"
            color="darkerGray"
            style={{ position: 'absolute' }}
            menuProps={dropdownMenuItems}
          />
        </div>
      )}
      <div
        className={css`
          display: flex;
          width: 100%;
        `}
      >
        <div>
          <ProfilePic
            style={{ width: '5rem' }}
            userId={uploader.id}
            profilePicUrl={uploader.profilePicUrl}
          />
        </div>
        <div
          className={css`
            width: 90%;
            margin-left: 2%;
          `}
        >
          <div>
            <UsernameText
              style={{ fontSize: '1.7rem' }}
              user={{
                username: uploader.username,
                id: uploader.id
              }}
            />{' '}
            <small
              className={css`
                cursor: pointer;
                &:hover {
                  text-decoration: underline;
                }
              `}
              onClick={() => navigate(`/comments/${comment.id}`)}
              style={{ color: Color.gray() }}
            >
              &nbsp;
              {timeSince(timeStamp)}
            </small>
          </div>
          {isEditing ? (
            <>
              <EditTextArea
                contentType="comment"
                contentId={id}
                text={content}
                disabled={isProtectedByRecommender}
                onCancel={() => {
                  setMutationError('');
                  onSetIsEditing({
                    contentId: id,
                    contentType: 'comment',
                    isEditing: false
                  });
                }}
                onEditDone={handleEditComment}
                rows={2}
              />
              {isProtectedByRecommender ? (
                <RecommenderProtectionNotice />
              ) : mutationError ? (
                <RecommenderProtectionNotice message={mutationError} />
              ) : null}
            </>
          ) : (
            <div
              className={css`
                padding-left: 0px;
              `}
            >
              {shouldRenderAiEnergySponsorNotice(comment) ? (
                <AiEnergySponsorButton comment={comment} theme={theme} />
              ) : (
                <RichText
                  theme={theme}
                  style={{
                    margin: '0.5rem 0 1rem 0'
                  }}
                >
                  {content}
                </RichText>
              )}
              {!comment.secretHidden && <WritingProvenanceBadge {...comment} />}
              {filePath &&
                (userId ? (
                  <div
                    className={css`
                      width: 100%;
                    `}
                  >
                    <ContentFileViewer
                      theme={theme}
                      contentId={comment.id}
                      contentType="comment"
                      fileName={fileName}
                      filePath={filePath}
                      fileSize={Number(fileSize)}
                      thumbUrl={thumbUrl}
                      userIsUploader={isViewerContentOwner({
                        viewerId: userId,
                        ownerId: uploader.id
                      })}
                      attachmentLocked={isProtectedByRecommender}
                      videoHeight="100%"
                      style={{
                        display: 'flex',
                        justifyContent: 'center',
                        ...(fileType === 'audio'
                          ? {
                              padding: '1rem'
                            }
                          : {})
                      }}
                    />
                  </div>
                ) : (
                  <LoginToViewContent />
                ))}
            </div>
          )}
        </div>
      </div>
      {!isEditing && mutationError && (
        <RecommenderProtectionNotice message={mutationError} />
      )}
      {confirmModalShown && !isProtectedByRecommender && (
        <ConfirmModal
          onHide={() => setConfirmModalShown(false)}
          title="Remove Comment"
          onConfirm={deleteComment}
        />
      )}
    </ErrorBoundary>
  );

  async function deleteComment() {
    if (isProtectedByRecommender) {
      setConfirmModalShown(false);
      return;
    }
    setMutationError('');
    try {
      await deleteContent({ id: comment.id, contentType: 'comment' });
    } catch (error) {
      console.error(error);
      setConfirmModalShown(false);
      setMutationError(
        describeContentMutationError(
          error,
          'Could not remove this comment. Please try again.'
        )
      );
      return;
    }
    setConfirmModalShown(false);
    onDelete(comment.id);
    onDeleteHomeFeedComment(comment.id);
  }

  async function handleEditComment(editedComment: string, polishOriginal?: string) {
    // recheck at submit: protection may have arrived after the form opened
    if (isProtectedByRecommender) {
      setMutationError(RECOMMENDER_PROTECTION_NOTICE);
      return Promise.reject(new Error(RECOMMENDER_PROTECTION_NOTICE));
    }
    setMutationError('');
    try {
      const data = await editContent({
        polishOriginal,
        editedComment,
        contentId: comment.id,
        contentType: 'comment'
      });
      onEditDone({ data, commentId: comment.id });
      onSetIsEditing({
        contentId: id,
        contentType: 'comment',
        isEditing: false
      });
      return Promise.resolve();
    } catch (err) {
      setMutationError(
        describeContentMutationError(
          err,
          'Could not save your changes. Please try again.'
        )
      );
      return Promise.reject(err);
    }
  }
}

export default memo(Comment);
