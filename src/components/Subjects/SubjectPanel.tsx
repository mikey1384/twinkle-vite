import SubjectPrestigeBadge from '~/components/SubjectPrestigeBadge';
import useRecommenderProtection from '~/helpers/hooks/useRecommenderProtection';
import RecommenderProtectionNotice from '~/components/RecommenderProtectionNotice';
import { describeContentMutationError } from '~/helpers/contentPermissions';
import type { RecommendationNoteEligibility } from '~/helpers/recommendationNotes';
import useSubjectAttributionMenuItem from './useSubjectAttributionMenuItem';
import { getSubjectDisplayDescription } from '~/helpers/bookEmbedHelpers';
import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import usePendingAction from '~/helpers/hooks/usePendingAction';
import Button from '~/components/Button';
import UsernameText from '~/components/Texts/UsernameText';
import Comments from '~/components/Comments';
import DropdownButton from '~/components/Buttons/DropdownButton';
import Textarea from '~/components/Texts/Textarea';
import RichText from '~/components/Texts/RichText';
import ConfirmModal from '~/components/Modals/ConfirmModal';
import Icon from '~/components/Icon';
import Input from '~/components/Texts/Input';
import WritingProvenanceBadge from '~/components/WritingProvenanceBadge';
import type { WritingProvenanceFields } from '~/types';
import Link from '~/components/Link';
import SecretAnswer from '~/components/SecretAnswer';
import LocalContext from './Context';
import RewardStatus from '~/components/RewardStatus';
import RecommendationStatus from '~/components/RecommendationStatus';
import {
  RecommendActionButton,
  RecommendNotice,
  TactileActionButton,
  useRecommendAction
} from '~/components/ContentActions';
import { css } from '@emotion/css';
import { Color, mobileMaxWidth, borderRadius } from '~/constants/css';
import {
  stringIsEmpty,
  addEmoji,
  finalizeEmoji
} from '~/helpers/stringHelpers';
import { timeSince } from '~/helpers/timeStampHelpers';
import { useContentState, useMyLevel } from '~/helpers/hooks';
import { useAppContext, useContentContext, useKeyContext } from '~/contexts';
import { charLimit } from '~/constants/defaultValues';
import { resolveDirectSubjectRewardLevel } from '~/helpers/rewardLevel';
import { hasSubjectSecretSignal } from '~/helpers/subjectSecretHelpers';
import { invalidateSecretVisibilityRequest } from '~/contexts/Content/secretVisibilityRequests';
const commentLabel = 'Comment';
const editLabel = 'Edit';
const byLabel = 'By';
const removeLabel = 'Remove';
const secretMessageLabel = 'Secret Message';
const postedLabel = 'Posted';

export default function SubjectPanel({
  rootId,
  rootType,
  description,
  bookAvailable,
  filePath,
  title,
  rewardLevel,
  uploaderLevel,
  username,
  userId,
  timeStamp,
  numComments,
  loadMoreCommentsButton,
  rootRewardLevel,
  hasSecretAnswer,
  hasSecretAttachment,
  secretAnswer,
  secretAttachment,
  subjectId,
  maxRecommenderLevel: initialMaxRecommenderLevel,
  prestigeLevel,
  prestigeQualifiedCommenters,
  isBotAuthor,
  noteRewardEligible,
  noteRewardSkipReason,
  ...provenance
}: WritingProvenanceFields & RecommendationNoteEligibility & {
  rootId: number;
  rootType: string;
  description: string;
  bookAvailable?: boolean | number;
  filePath?: string;
  title: string;
  rewardLevel: number;
  uploaderLevel: number;
  username: string;
  userId: number;
  timeStamp: number;
  numComments: number;
  loadMoreCommentsButton: boolean;
  rootRewardLevel?: number;
  hasSecretAnswer?: boolean;
  hasSecretAttachment?: boolean;
  secretAnswer: string;
  secretAttachment: any;
  subjectId: number;
  maxRecommenderLevel?: number;
  prestigeLevel?: number;
  prestigeQualifiedCommenters?: number;
}) {
  const { pendingAction, runAction } = usePendingAction();
  const titleMaxChar = charLimit.subject.title;
  const descriptionMaxChar = charLimit.subject.description;
  const deleteContent = useAppContext((v) => v.requestHelpers.deleteContent);
  const editContent = useAppContext((v) => v.requestHelpers.editContent);
  const loadContent = useAppContext((v) => v.requestHelpers.loadContent);
  const loadComments = useAppContext((v) => v.requestHelpers.loadComments);
  const onChangeSpoilerStatus = useContentContext(
    (v) => v.actions.onChangeSpoilerStatus
  );
  const onInitContent = useContentContext((v) => v.actions.onInitContent);
  const onEditRewardComment = useContentContext(
    (v) => v.actions.onEditRewardComment
  );
  const level = useKeyContext((v) => v.myState.level);
  const myId = useKeyContext((v) => v.myState.userId);
  const checkUserChange = useKeyContext((v) => v.helpers.checkUserChange);
  const { canDelete, canEdit } = useMyLevel();
  const doneColor = useKeyContext((v) => v.theme.done.color);
  const contentColor = useKeyContext((v) => v.theme.content.color);

  const {
    editRewardComment,
    onDelete,
    onEditDone,
    onLikeClick,
    onLoadMoreComments,
    onLoadMoreReplies,
    onLoadRepliesOfReply,
    onSubjectEditDone,
    onSubjectDelete,
    onLoadSubjectComments,
    onUploadComment,
    onUploadReply
  } = useContext(LocalContext);

  const {
    byUser,
    comments,
    isDeleted,
    loaded: subjectStateLoaded,
    secretShown,
    hasSecretAnswer: stateHasSecretAnswer,
    hasSecretAttachment: stateHasSecretAttachment,
    secretAnswer: stateSecretAnswer,
    secretAttachment: stateSecretAttachment,
    pinnedCommentId,
    maxRecommenderLevel = initialMaxRecommenderLevel,
    recommendations,
    rewards
  } = useContentState({
    contentType: 'subject',
    contentId: subjectId
  });
  const protectedByRecommender = useRecommenderProtection({
    contentType: 'subject',
    maxRecommenderLevel,
    recommendations,
    // userId is the subject's uploader here
    ownerId: userId
  });

  const { isClosedBy: subjectClosedBy } = useContentState({
    contentType: 'subject',
    contentId: subjectId
  });
  const { isClosedBy: rootClosedBy } = useContentState({
    contentType: rootType,
    contentId: rootId
  });

  const disableReason = useMemo(() => {
    const closedBy: any = subjectClosedBy || rootClosedBy;
    if (closedBy) {
      const closer = closedBy?.id === myId ? 'You' : closedBy?.username;
      const scope = subjectClosedBy ? 'subject' : rootType;
      return `${closer} disabled comments for this ${scope}`;
    }
    return undefined;
  }, [myId, rootClosedBy, rootType, subjectClosedBy]);

  const [expanded, setExpanded] = useState(false);
  const [onEdit, setOnEdit] = useState(false);
  const [loadingComments, setLoadingComments] = useState(false);
  const [confirmModalShown, setConfirmModalShown] = useState(false);
  const [editedTitle, setEditedTitle] = useState(title);
  const [editedDescription, setEditedDescription] = useState(description || '');
  const [editedSecretAnswer, setEditedSecretAnswer] = useState(
    secretAnswer || ''
  );
  const [editDoneButtonDisabled, setEditDoneButtonDisabled] = useState(true);
  // why the last edit or delete failed (the API's protection 403 included)
  const [mutationError, setMutationError] = useState('');
  // A pick from a higher-level member can arrive while the editor or the
  // delete confirmation is open: the confirmation closes, the editor keeps
  // the draft but can no longer save.
  useEffect(() => {
    if (protectedByRecommender) setConfirmModalShown(false);
  }, [protectedByRecommender]);
  const recommendAction = useRecommendAction({
    contentId: subjectId,
    contentType: 'subject',
    uploaderId: userId,
    recommendations,
    noteEligibility: { isBotAuthor, noteRewardEligible, noteRewardSkipReason }
  });
  const attributionItem = useSubjectAttributionMenuItem({
    subjectId,
    byUser,
    description,
    filePath,
    uploaderId: userId,
    username,
    locked: protectedByRecommender
  });
  const userIsUploader = useMemo(() => myId === userId, [myId, userId]);
  const editButtonShown = useMemo(() => {
    if (protectedByRecommender) return false;
    const userHasHigherLevel = level > uploaderLevel;
    const userCanEditThis = (canEdit || canDelete) && userHasHigherLevel;
    return userIsUploader || userCanEditThis;
  }, [
    level,
    canDelete,
    canEdit,
    protectedByRecommender,
    uploaderLevel,
    userIsUploader
  ]);
  const displayedSecretAnswer = subjectStateLoaded
    ? stateSecretAnswer
    : secretAnswer;
  const displayedSecretAnswerForEdit = displayedSecretAnswer || '';
  const displayedSecretAttachment = subjectStateLoaded
    ? stateSecretAttachment
    : secretAttachment;
  const displayedHasSecretAnswer = subjectStateLoaded
    ? stateHasSecretAnswer
    : hasSecretAnswer;
  const displayedHasSecretAttachment = subjectStateLoaded
    ? stateHasSecretAttachment
    : hasSecretAttachment;
  const subjectHasSecretMessage = useMemo(
    () =>
      hasSubjectSecretSignal({
        hasSecretAnswer: displayedHasSecretAnswer,
        hasSecretAttachment: displayedHasSecretAttachment,
        secretAnswer: displayedSecretAnswer,
        secretAttachment: displayedSecretAttachment
      }),
    [
      displayedHasSecretAnswer,
      displayedHasSecretAttachment,
      displayedSecretAnswer,
      displayedSecretAttachment
    ]
  );
  const secretHidden = useMemo(
    () => subjectHasSecretMessage && !(secretShown || userIsUploader),
    [secretShown, subjectHasSecretMessage, userIsUploader]
  );
  const finalRewardLevel = useMemo(() => {
    return resolveDirectSubjectRewardLevel({
      rootRewardLevel,
      subject: {
        byUser
      }
    });
  }, [byUser, rootRewardLevel]);

  useEffect(() => {
    if (onEdit) return;
    setEditedSecretAnswer(displayedSecretAnswerForEdit);
  }, [displayedSecretAnswerForEdit, onEdit]);

  useEffect(() => {
    const titleIsEmpty = stringIsEmpty(editedTitle);
    const titleChanged = editedTitle !== title;
    const titleExceedsCharLimit = editedTitle.length > titleMaxChar;
    const descriptionExceedsCharLimit =
      editedDescription.length > descriptionMaxChar;
    const secretAnswerExceedsCharLimit =
      editedSecretAnswer.length > descriptionMaxChar;
    const descriptionChanged = editedDescription !== description;
    const secretAnswerChanged =
      editedSecretAnswer !== displayedSecretAnswerForEdit;
    const editDoneButtonDisabled =
      titleExceedsCharLimit ||
      descriptionExceedsCharLimit ||
      secretAnswerExceedsCharLimit ||
      titleIsEmpty ||
      (!titleChanged && !descriptionChanged && !secretAnswerChanged);
    setEditDoneButtonDisabled(editDoneButtonDisabled);
  }, [
    editedTitle,
    editedDescription,
    editedSecretAnswer,
    title,
    description,
    displayedSecretAnswerForEdit,
    titleMaxChar,
    descriptionMaxChar
  ]);
  const CommentsRef: React.RefObject<any> = useRef(null);

  return !isDeleted ? (
    <div
      className={css`
        background: #fff;
        border: none;
        border-radius: ${borderRadius};
        margin-top: 1rem;
        font-size: 1.5rem;
      `}
    >
      <div style={{ padding: '1.25rem' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}
        >
          {!onEdit && (
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: '0.4rem 0.8rem',
                minWidth: 0
              }}
            >
              <Link
                to={`/subjects/${subjectId}`}
                style={{
                  fontSize: '2.2rem',
                  color: Color[contentColor](),
                  fontWeight: 'bold'
                }}
              >
                {title}
              </Link>
              <SubjectPrestigeBadge
                level={prestigeLevel}
                qualifiedCommenters={prestigeQualifiedCommenters}
              />
            </div>
          )}
          <div style={{ display: 'flex', position: 'relative' }}>
            <div>
              {(editButtonShown || attributionItem) && !onEdit && (
                <DropdownButton
                  variant="solid"
                  tone="raised"
                  icon="chevron-down"
                  style={{ marginLeft: '1rem' }}
                  color="darkerGray"
                  menuProps={[
                    ...(attributionItem ? [attributionItem] : []),
                    ...(editButtonShown ? [
                      {
                        label: (
                          <>
                            <Icon icon="pencil-alt" />
                            <span style={{ marginLeft: '1rem' }}>
                              {editLabel}
                            </span>
                          </>
                        ),
                        onClick: () => {
                          setMutationError('');
                          setOnEdit(true);
                        }
                      },
                      {
                        label: (
                          <>
                            <Icon icon="trash-alt" />
                            <span style={{ marginLeft: '1rem' }}>
                              {removeLabel}
                            </span>
                          </>
                        ),
                        onClick: () => setConfirmModalShown(true)
                      }
                    ] : [])
                  ]}
                />
              )}
            </div>
          </div>
        </div>
        {!onEdit && (!!description || !!bookAvailable) && (
          <RichText style={{ padding: '1rem 0' }}>
            {getSubjectDisplayDescription({
              id: subjectId,
              bookAvailable,
              description
            })}
          </RichText>
        )}
        {!onEdit && <WritingProvenanceBadge {...provenance} contentType="subject" contentId={subjectId} />}
        {subjectHasSecretMessage && !onEdit && (
          <SecretAnswer
            style={{ marginTop: '1rem' }}
            answer={displayedSecretAnswer}
            attachment={displayedSecretAttachment}
            subjectId={subjectId}
            onClick={handleExpand}
            uploaderId={userId}
          />
        )}
        {onEdit && (
          <form onSubmit={(event) => event.preventDefault()}>
            <Input
              autoFocus
              placeholder="Enter Title..."
              value={editedTitle}
              onChange={(text) => {
                setEditedTitle(text);
              }}
              onKeyUp={(event: any) =>
                setEditedTitle(addEmoji(event.target.value))
              }
              hasError={editedTitle.length > titleMaxChar}
            />
          </form>
        )}
        {onEdit && (
          <div>
            <Textarea
              placeholder="Enter Description (Optional)"
              style={{ marginTop: '1rem' }}
              minRows={5}
              value={editedDescription}
              onChange={(event: any) => {
                setEditedDescription(event.target.value);
              }}
              hasError={editedDescription.length > descriptionMaxChar}
            />
            <div style={{ marginTop: '1rem' }}>
              <span style={{ fontSize: '1.7rem', fontWeight: 'bold' }}>
                {secretMessageLabel}
              </span>
              <Textarea
                style={{ marginTop: '0.7rem' }}
                placeholder="Enter Secret Message (Optional)"
                minRows={5}
                value={editedSecretAnswer}
                hasError={editedSecretAnswer.length > descriptionMaxChar}
                onChange={(event: any) => {
                  setEditedSecretAnswer(event.target.value);
                }}
              />
            </div>
            <div
              style={{
                marginTop: '1rem',
                display: 'flex',
                justifyContent: 'center'
              }}
            >
              <Button
                variant="ghost"
                style={{
                  fontSize: '1.7rem',
                  marginRight: '1rem'
                }}
                onClick={() => {
                  setOnEdit(false);
                  setMutationError('');
                  setEditedTitle(title);
                  setEditedDescription(description);
                  setEditedSecretAnswer(displayedSecretAnswerForEdit);
                }}
              >
                Cancel
              </Button>
              <Button
                loading={pendingAction === 'handleEditDone'}
                color={doneColor}
                style={{
                  fontSize: '1.8rem'
                }}
                onClick={handleEditDone}
                disabled={editDoneButtonDisabled || protectedByRecommender}
              >
                Done
              </Button>
            </div>
            {protectedByRecommender ? (
              <RecommenderProtectionNotice />
            ) : mutationError ? (
              <RecommenderProtectionNotice message={mutationError} />
            ) : null}
          </div>
        )}
        {!onEdit && mutationError && (
          <RecommenderProtectionNotice message={mutationError} />
        )}
        {!onEdit && (
          <div style={{ marginTop: '1rem' }}>
            {!secretHidden && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  minHeight: '8rem'
                }}
              >
                <TactileActionButton
                  variant="neutral"
                  loading={loadingComments}
                  onClick={() => handleExpand(false)}
                >
                  {!loadingComments && <Icon icon="comment-alt" />}
                  <span>
                    {commentLabel}
                    {!expanded && numComments > 1 ? 's' : ''}
                  </span>
                  {!expanded &&
                  numComments &&
                  numComments > 0 &&
                  comments.length === 0 ? (
                    <span className="tw-action-count">{numComments}</span>
                  ) : null}
                </TactileActionButton>
                <RecommendActionButton
                  style={{ marginLeft: '0.8rem' }}
                  isRecommendedByUser={recommendAction.isRecommendedByUser}
                  count={recommendations.length}
                  showLabel
                  showCount
                  loading={recommendAction.loading}
                  burstNonce={recommendAction.burstNonce}
                  onClick={recommendAction.toggleRecommend}
                />
              </div>
            )}
            <RecommendNotice
              message={recommendAction.notice}
              onConfirm={recommendAction.confirmPaid}
              onDismiss={recommendAction.dismissNotice}
            />
            <RecommendationStatus
              style={{
                marginBottom: '1rem'
              }}
              contentId={subjectId}
              contentType="subject"
              uploaderId={userId}
              uploaderName={username}
              recommendations={recommendations}
              {...recommendAction.noteEligibility}
              allowNoteEdit
              justRecommended={recommendAction.justRecommended}
              welcomeKarma={recommendAction.welcomeKarma}
              onNoteSaved={recommendAction.handleNoteSaved}
              onDismissNote={recommendAction.dismissNote}
            />
            <RewardStatus
              contentType="subject"
              contentId={subjectId}
              rewardLevel={finalRewardLevel}
              onCommentEdit={onEditRewardComment}
              rewards={rewards}
              className={css`
                margin-left: CALC(-1rem - 1px);
                margin-right: CALC(-1rem - 1px);
                @media (max-width: ${mobileMaxWidth}) {
                  margin-left: 0px;
                  margin-right: 0px;
                }
              `}
            />
            <Comments
              isSubjectPannelComments
              inputAreaInnerRef={CommentsRef}
              isLoading={loadingComments}
              numInputRows={3}
              commentsLoadLimit={5}
              commentsHidden={secretHidden}
              commentsShown
              disableReason={disableReason}
              inputTypeLabel="comment"
              comments={comments}
              loadMoreButton={loadMoreCommentsButton}
              userId={myId}
              onCommentSubmit={handleCommentSubmit}
              onDelete={onDelete}
              onEditDone={onEditDone}
              onLikeClick={onLikeClick}
              onLoadMoreComments={handleLoadMoreComments}
              onLoadMoreReplies={(data) =>
                onLoadMoreReplies({ ...data, subjectId })
              }
              onLoadRepliesOfReply={({
                replies,
                commentId,
                replyId,
                loadMoreButton
              }) =>
                onLoadRepliesOfReply({
                  replies,
                  commentId,
                  replyId,
                  subjectId,
                  loadMoreButton
                })
              }
              onReplySubmit={onUploadReply}
              onRewardCommentEdit={editRewardComment}
              parent={{
                contentId: rootId,
                contentType: rootType,
                rewardLevel: rootRewardLevel,
                hasSecretAnswer: displayedHasSecretAnswer,
                hasSecretAttachment: displayedHasSecretAttachment,
                secretAnswer: displayedSecretAnswer,
                secretAttachment: displayedSecretAttachment,
                uploader: {
                  id: userId,
                  username,
                  level: uploaderLevel
                }
              }}
              rootContent={{
                contentId: rootId,
                contentType: rootType
              }}
              subject={{
                id: subjectId,
                comments,
                rewardLevel,
                hasSecretAnswer: displayedHasSecretAnswer,
                hasSecretAttachment: displayedHasSecretAttachment,
                secretAnswer: displayedSecretAnswer,
                secretAttachment: displayedSecretAttachment,
                title,
                pinnedCommentId,
                uploader: {
                  id: userId,
                  username,
                  level: uploaderLevel
                }
              }}
              showSecretButtonAvailable={!!(subjectId && secretHidden)}
            />
          </div>
        )}
        <div style={{ marginTop: '1rem' }}>
          {byLabel}{' '}
          <b>
            <UsernameText
              user={{
                username,
                id: userId
              }}
            />
          </b>{' '}
          &nbsp;|&nbsp; {postedLabel} {timeSince(timeStamp)}
        </div>
      </div>
      {confirmModalShown && !protectedByRecommender && (
        <ConfirmModal
          onHide={() => setConfirmModalShown(false)}
          title="Remove Subject"
          onConfirm={deleteThis}
        />
      )}
    </div>
  ) : null;

  async function deleteThis() {
    if (protectedByRecommender) {
      setConfirmModalShown(false);
      return;
    }
    try {
      setMutationError('');
      await deleteContent({ contentType: 'subject', id: subjectId });
      setConfirmModalShown(false);
      onSubjectDelete(subjectId);
    } catch (error) {
      console.error(error);
      setConfirmModalShown(false);
      setMutationError(
        describeContentMutationError(
          error,
          'Could not remove this subject. Please try again.'
        )
      );
    }
  }

  async function handleCommentSubmit(params: any) {
    try {
      if (secretHidden) {
        const secretIsCanonicallyShown = await refreshSubjectAfterSecretUnlock();
        if (!secretIsCanonicallyShown) return;
        invalidateSecretVisibilityRequest({ subjectId, userId: myId });
        onChangeSpoilerStatus({
          shown: true,
          subjectId,
          prevSecretViewerId: myId
        });
        await handleExpand(true);
      } else {
        onUploadComment({
          ...params,
          subjectId,
          contentId: rootId,
          contentType: rootType
        });
      }
    } catch (error) {
      console.error(error);
    }
  }

  async function refreshSubjectAfterSecretUnlock() {
    const requestUserId = myId;
    const data = await loadContent({
      contentId: subjectId,
      contentType: 'subject'
    });
    if (!data || checkUserChange(requestUserId)) return false;
    onInitContent(data);
    return data.secretShown === true;
  }

  async function handleExpand(revealingSecret: boolean) {
    setExpanded(true);
    try {
      setLoadingComments(true);
      if (!secretHidden || revealingSecret) {
        const data = await loadComments({
          contentType: 'subject',
          contentId: subjectId,
          limit: 10
        });
        onLoadSubjectComments({
          ...data,
          subjectId,
          contentType: rootType,
          contentId: rootId
        });
      }
      if (CommentsRef.current) {
        CommentsRef.current.focus();
      }
    } catch (error: any) {
      console.error(error?.response || error);
    } finally {
      setLoadingComments(false);
    }
  }

  function handleEditDone(...args: Parameters<typeof handleEditDoneRequest>) {
    return runAction('handleEditDone', () => handleEditDoneRequest(...args));
  }

  async function handleEditDoneRequest() {
    // recheck at submit: protection may have arrived after the form opened
    if (protectedByRecommender) return;
    setMutationError('');
    let editedSubject;
    try {
      editedSubject = await editContent({
        contentId: subjectId,
        contentType: 'subject',
        editedTitle: finalizeEmoji(editedTitle),
        editedDescription: finalizeEmoji(editedDescription),
        editedSecretAnswer: finalizeEmoji(editedSecretAnswer)
      });
    } catch (error) {
      // the draft stays open so nothing typed is lost
      console.error(error);
      setMutationError(
        describeContentMutationError(
          error,
          'Could not save your changes. Please try again.'
        )
      );
      return;
    }
    onSubjectEditDone({ editedSubject, subjectId });
    setOnEdit(false);
    setEditDoneButtonDisabled(true);
  }

  function handleLoadMoreComments(data: any) {
    onLoadMoreComments({ ...data, subjectId });
  }
}
