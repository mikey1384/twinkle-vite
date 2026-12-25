import React, { useEffect, useMemo, useRef, useState } from 'react';
import DropdownButton from '~/components/Buttons/DropdownButton';
import ShareButton from '~/components/Buttons/ShareButton';
import AskAgentButton from '~/components/Buttons/AskAgentButton';
import Icon from '~/components/Icon';
import AlreadyPosted from '~/components/AlreadyPosted';
import BasicInfos from './BasicInfos';
import LikeButton from '~/components/Buttons/LikeButton';
import Likers from '~/components/Likers';
import UserListModal from '~/components/Modals/UserListModal';
import StarButton from '~/components/Buttons/StarButton';
import Description from './Description';
import RecommendationStatus from '~/components/RecommendationStatus';
import {
  ContentActionBar,
  ContentActionGroup,
  ContentActionSpacer,
  RecommendActionButton,
  RecommendNotice,
  useRecommendAction,
  ViewCountWell
} from '~/components/ContentActions';
import TagStatus from '~/components/TagStatus';
import ErrorBoundary from '~/components/ErrorBoundary';
import {
  isMobile,
  determineUserCanRewardThis,
  determineXpButtonDisabled,
  textIsOverflown
} from '~/helpers';
import { tabletMaxWidth } from '~/constants/css';
import ContentEditor from '~/components/ContentPanel/Body/ContentEditor';
import WritingProvenanceBadge from '~/components/WritingProvenanceBadge';
import RecommenderProtectionNotice from '~/components/RecommenderProtectionNotice';
import { useContentState, useMyLevel } from '~/helpers/hooks';
import useRecommenderProtection from '~/helpers/hooks/useRecommenderProtection';
import {
  useContentContext,
  useExploreContext,
  useKeyContext
} from '~/contexts';
import { css } from '@emotion/css';
import {
  centerHomeFeedActionIntentTarget,
  type HomeFeedActionIntent
} from '~/helpers/homeFeedActionIntent';

const deleteLabel = 'Delete';
const editLabel = 'Edit';
const peopleWhoLikeThisVideoLabel = 'People who like this video';
const deviceIsMobile = isMobile(navigator);

export default function Details({
  addTags,
  byUser,
  changeByUserStatus,
  changingPage,
  content,
  rewardLevel,
  userId,
  uploader,
  title,
  description,
  likes,
  homeFeedActionIntent,
  recommendations,
  onDelete,
  onEditFinish,
  onConsumeHomeFeedActionIntent,
  tags = [],
  onSetRewardLevel,
  rewards,
  timeStamp,
  videoId,
  viewCount,
  videoViews
}: {
  addTags: (tags: string[]) => void;
  byUser: boolean;
  changeByUserStatus: (v: any) => void;
  changingPage: boolean;
  content: string;
  description: string;
  rewardLevel: number;
  likes: any[];
  homeFeedActionIntent?: HomeFeedActionIntent | null;
  onDelete: () => void;
  onEditFinish: (v: any) => void;
  onConsumeHomeFeedActionIntent?: () => void;
  onSetRewardLevel: (v: any) => void;
  recommendations: any[];
  tags: string[];
  rewards: any[];
  timeStamp: number;
  title: string;
  uploader: { id: number; username: string; level: number };
  userId: number;
  videoId: number;
  viewCount?: number;
  videoViews: number;
}) {
  const level = useKeyContext((v) => v.myState.level);
  const keyCanEditRewardLevel = useKeyContext(
    (v) => v.myState.canEditRewardLevel
  );
  const keyCanReward = useKeyContext((v) => v.myState.canReward);
  const myUserId = useKeyContext((v) => v.myState.userId);

  const { canDelete, canEdit, canReward } = useMyLevel();

  const onSetIsEditing = useContentContext((v) => v.actions.onSetIsEditing);
  const onSetXpRewardInterfaceShown = useContentContext(
    (v) => v.actions.onSetXpRewardInterfaceShown
  );
  const onLikeVideo = useExploreContext((v) => v.actions.onLikeVideo);

  const { isEditing, maxRecommenderLevel, xpRewardInterfaceShown, editedAt, isAiPolished } =
    useContentState({
      contentType: 'video',
      contentId: videoId
    });
  // a higher-level recommender locks Edit and Delete for lower moderators;
  // the uploader always keeps them
  const protectedByRecommender = useRecommenderProtection({
    contentType: 'video',
    maxRecommenderLevel,
    recommendations,
    ownerId: uploader?.id
  });

  const recommendAction = useRecommendAction({
    contentId: Number(videoId),
    contentType: 'video',
    uploaderId: uploader?.id,
    recommendations,
    rewards
  });
  const [likesModalShown, setLikesModalShown] = useState(false);

  const [titleHovered, setTitleHovered] = useState(false);
  const starButtonShown = useMemo(() => {
    const hasUploader = !!uploader;
    return (
      !!keyCanEditRewardLevel ||
      (hasUploader && (uploader?.id === myUserId || !!keyCanReward))
    );
  }, [keyCanEditRewardLevel, keyCanReward, myUserId, uploader]);

  const TitleRef: React.RefObject<any> = useRef(null);
  const RewardInterfaceRef = useRef(null);
  const consumedHomeFeedActionIntentRef = useRef<string | null>(null);

  const userIsUploader = useMemo(
    () => uploader?.id === userId,
    [uploader?.id, userId]
  );

  const isRewardedByUser = useMemo(() => {
    return rewards.some((reward) => reward.rewarderId === userId);
  }, [rewards, userId]);

  const editButtonShown = useMemo(() => {
    if (protectedByRecommender) return false;
    const userCanEditThis = (canEdit || canDelete) && level > uploader?.level;
    return userIsUploader || userCanEditThis;
  }, [
    uploader?.level,
    canEdit,
    canDelete,
    level,
    protectedByRecommender,
    userIsUploader
  ]);

  const userCanRewardThis = useMemo(
    () =>
      determineUserCanRewardThis({
        userLevel: level,
        canReward,
        recommendations,
        uploader,
        userId
      }),
    [level, canReward, recommendations, uploader, userId]
  );

  const xpButtonDisabled = useMemo(
    () =>
      determineXpButtonDisabled({
        rewardLevel: byUser ? 5 : 0,
        myId: userId,
        xpRewardInterfaceShown,
        rewards
      }),
    [byUser, rewards, userId, xpRewardInterfaceShown]
  );

  useEffect(() => {
    const intent = homeFeedActionIntent;
    if (!intent || intent.action === 'comment') return;
    if (consumedHomeFeedActionIntentRef.current === intent.nonce) return;
    if (changingPage) return;

    consumedHomeFeedActionIntentRef.current = intent.nonce;

    if (intent.action === 'reward') {
      if (userCanRewardThis && !xpButtonDisabled) {
        onSetXpRewardInterfaceShown({
          contentId: videoId,
          contentType: 'video',
          shown: true
        });
        centerHomeFeedActionIntentTarget(RewardInterfaceRef);
      }
    }

    if (intent.action === 'recommend') {
      void recommendAction.toggleRecommend();
    }

    onConsumeHomeFeedActionIntent?.();
    // onSetXpRewardInterfaceShown/onConsumeHomeFeedActionIntent are stable helpers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    changingPage,
    homeFeedActionIntent?.action,
    homeFeedActionIntent?.nonce,
    userCanRewardThis,
    videoId,
    xpButtonDisabled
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
        onClick: handleEditStart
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

    function handleEditStart() {
      onSetIsEditing({
        contentId: videoId,
        contentType: 'video',
        isEditing: true
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canDelete, canEdit, protectedByRecommender, userIsUploader, videoId]);

  return (
    <ErrorBoundary componentPath="VideoPage/Details">
      <div
        className={css`
          width: 100%;
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 14px;
          box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
          @media (max-width: ${tabletMaxWidth}) {
            border-left: 0;
            border-right: 0;
            border-radius: 0;
            box-shadow: none;
          }
        `}
      >
        <div style={{ width: '100%', padding: '1.25rem 1.4rem 0' }}>
          <AlreadyPosted
            changingPage={changingPage}
            style={{ marginBottom: '1rem' }}
            contentId={Number(videoId)}
            contentType="video"
            url={content}
            uploaderId={uploader?.id}
            videoCode={content}
          />
          <TagStatus
            style={{ fontSize: '1.5rem' }}
            onAddTags={addTags}
            tags={tags}
            contentId={Number(videoId)}
          />
        </div>
        <div
          className={css`
            display: flex;
            flex-direction: column;
            gap: 1.15rem;
            width: 100%;
            padding: 1.25rem 1.4rem 1.4rem;
            @media (max-width: ${tabletMaxWidth}) {
              padding: 1rem 1.1rem 1.2rem;
            }
          `}
        >
          {isEditing ? (
            <div style={{ minWidth: 0 }}>
              <ContentEditor
                key={videoId}
                contentType="video"
                contentId={videoId}
                title={title}
                description={description || ''}
                content={content}
                disabled={protectedByRecommender}
                onDismiss={() =>
                  onSetIsEditing({ contentId: videoId, contentType: 'video', isEditing: false })
                }
                onEditContent={onEditFinish}
              />
              {protectedByRecommender && <RecommenderProtectionNotice />}
            </div>
          ) : (
            <>
              <div style={{ minWidth: 0, overflow: 'hidden' }}>
                <BasicInfos
                  innerRef={TitleRef}
                  onMouseLeave={() => setTitleHovered(false)}
                  onMouseOver={onMouseOver}
                  onTitleClick={() => {
                    if (textIsOverflown(TitleRef.current)) {
                      setTitleHovered((titleHovered) => !titleHovered);
                    }
                  }}
                  title={title}
                  titleHovered={titleHovered}
                  timeStamp={timeStamp}
                  uploader={uploader}
                />
              </div>
              <div style={{ minWidth: 0 }}>
                <Description videoId={Number(videoId)} description={description} />
                <WritingProvenanceBadge
                  contentType="video"
                  contentId={videoId}
                  editedAt={editedAt}
                  isAiPolished={isAiPolished}
                />
              </div>
            </>
          )}

          <div
            className={css`
              border-top: 1px solid #f1f5f9;
              padding-top: 1.05rem;
              display: flex;
              flex-direction: column;
              gap: 0.75rem;
            `}
          >
            <ContentActionBar scrollable>
              <ContentActionGroup>
                <LikeButton
                  contentType="video"
                  contentId={Number(videoId)}
                  likes={likes}
                  filled
                  onClick={handleLikeVideo}
                />
                <RecommendActionButton
                  isRecommendedByUser={recommendAction.isRecommendedByUser}
                  count={recommendAction.recommendationsCount}
                  showLabel
                  showCount
                  loading={recommendAction.loading}
                  burstNonce={recommendAction.burstNonce}
                  onClick={recommendAction.toggleRecommend}
                />
                <AskAgentButton
                  context={{
                    kind: 'video',
                    id: Number(videoId),
                    label: 'this video'
                  }}
                />
              </ContentActionGroup>
              <ContentActionSpacer />
              <ContentActionGroup>
                <ViewCountWell
                  count={Math.max(Number(viewCount || 0), Number(videoViews || 0))}
                  minimumCount={10}
                />
                <ShareButton
                  variant="compact"
                  linkPath={`/videos/${videoId}`}
                />
                {starButtonShown && (
                  <StarButton
                    byUser={!!byUser}
                    contentId={Number(videoId)}
                    contentType="video"
                    rewardLevel={rewardLevel}
                    onSetRewardLevel={onSetRewardLevel}
                    onToggleByUser={handleToggleByUser}
                    uploader={uploader}
                    locked={protectedByRecommender}
                  />
                )}
                {editButtonShown && !isEditing && (
                  <DropdownButton
                    icon="ellipsis-h"
                    style={{ display: 'inline-flex' }}
                    menuProps={editMenuItems}
                  />
                )}
              </ContentActionGroup>
            </ContentActionBar>

            {likes?.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <Likers
                  userId={userId}
                  likes={likes}
                  onLinkClick={() => setLikesModalShown(true)}
                  target="video"
                  wordBreakEnabled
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
                marginTop: 0,
                marginBottom: 0
              }}
              contentId={Number(videoId)}
              contentType="video"
              uploaderId={uploader?.id}
              uploaderName={uploader?.username}
              recommendations={recommendAction.recommendations}
              rewards={rewards}
              {...recommendAction.noteEligibility}
              allowNoteEdit
              justRecommended={recommendAction.justRecommended}
              welcomeKarma={recommendAction.welcomeKarma}
              waitForRecommendation={recommendAction.waitForRecommendation}
              onNoteSaved={recommendAction.handleNoteSaved}
              onDismissNote={recommendAction.dismissNote}
            />
          </div>

          {likesModalShown && (
            <UserListModal
              onHide={() => setLikesModalShown(false)}
              title={peopleWhoLikeThisVideoLabel}
              users={likes}
            />
          )}
        </div>
      </div>
    </ErrorBoundary>
  );

  function handleToggleByUser(byUser: boolean) {
    changeByUserStatus({ byUser, contentId: videoId, contentType: 'video' });
  }

  function handleLikeVideo({
    likes,
    isUnlike
  }: {
    likes: number;
    isUnlike: boolean;
  }) {
    onLikeVideo({ likes });
    if (!xpButtonDisabled && userCanRewardThis && !isRewardedByUser) {
      onSetXpRewardInterfaceShown({
        contentId: videoId,
        contentType: 'video',
        shown: !isUnlike
      });
    }
  }

  function onMouseOver() {
    if (!deviceIsMobile && textIsOverflown(TitleRef.current)) {
      setTitleHovered(true);
    }
  }
}
