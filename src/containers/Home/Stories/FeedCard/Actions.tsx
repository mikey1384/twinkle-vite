import React from 'react';
import Icon from '~/components/Icon';
import LikeButton from '~/components/Buttons/LikeButton';
import {
  ContentActionBar,
  ContentActionGroup,
  ContentActionSpacer,
  RecommendActionButton,
  TactileActionButton,
  ViewCountWell
} from '~/components/ContentActions';
import { mobileMaxWidth } from '~/constants/css';
import { css } from '@emotion/css';

const actionsBarClass = css`
  padding-top: calc(10 * var(--px));
  margin-top: calc(6 * var(--px));
  border-top: 1px solid var(--tw-line, #e2e8f0);
  @media (max-width: ${mobileMaxWidth}) {
    flex-wrap: wrap;
    row-gap: calc(6 * var(--px));
  }
`;

export default function Actions({
  commentsCount,
  commentDisabled,
  commentLabel = 'Comment',
  contentId,
  contentType,
  likeDisabled,
  likes = [],
  likesCount,
  onComment,
  onOpen,
  onRequireSignIn,
  openProminent,
  onRecommend,
  recommendBurstNonce = 0,
  recommendedByUser,
  recommendDisabled,
  recommendLoading,
  recommendShown = true,
  recommendationsCount,
  rootType,
  signInRequired,
  theme,
  viewCount
}: {
  commentsCount: number;
  commentDisabled?: boolean;
  commentLabel?: string;
  contentId: number;
  contentType: string;
  likeDisabled?: boolean;
  likes: Array<{ id: number }>;
  likesCount: number;
  onComment: (event: React.MouseEvent<HTMLButtonElement>) => void;
  onOpen: (event: React.MouseEvent<HTMLButtonElement>) => void;
  onRequireSignIn?: () => void;
  openProminent?: boolean;
  onRecommend: (event: React.MouseEvent<HTMLButtonElement>) => void;
  recommendBurstNonce?: number;
  recommendedByUser: boolean;
  recommendDisabled?: boolean;
  recommendLoading?: boolean;
  recommendShown?: boolean;
  recommendationsCount: number;
  rootType?: string;
  signInRequired?: boolean;
  theme?: string;
  viewCount?: number;
}) {
  return (
    <ContentActionBar className={`${actionsBarClass} home-feed-card__actions`}>
      <ContentActionGroup wrap className="home-feed-card__counts">
        <LikeButton
          contentId={contentId}
          contentType={contentType}
          rootType={rootType}
          likes={likes}
          count={likesCount}
          showCount
          showZeroCount={false}
          responsiveLabel
          stopPropagation
          dataFeedCardInteractive
          disabled={likeDisabled}
          signInRequired={signInRequired}
          onRequireSignIn={onRequireSignIn}
          theme={theme}
        />
        <TactileActionButton
          variant="neutral"
          iconOnlyOnMobile={!commentsCount}
          data-feed-card-interactive="true"
          disabled={!signInRequired && commentDisabled}
          aria-label={
            commentsCount > 0
              ? `${commentLabel}, ${commentsCount}`
              : commentLabel
          }
          title={commentLabel}
          onClick={onComment}
        >
          <Icon icon="comment-alt" />
          <span className="tw-action-label--responsive">{commentLabel}</span>
          {commentsCount > 0 ? (
            <span className="tw-action-count">{commentsCount}</span>
          ) : null}
        </TactileActionButton>
        {recommendShown && (
          <RecommendActionButton
            isRecommendedByUser={recommendedByUser}
            count={recommendationsCount}
            showLabel
            showCount
            loading={recommendLoading}
            disabled={!signInRequired && recommendDisabled}
            burstNonce={recommendBurstNonce}
            dataFeedCardInteractive
            onClick={onRecommend}
          />
        )}
        <ViewCountWell count={viewCount} minimumCount={10} />
      </ContentActionGroup>
      <ContentActionSpacer />
      <TactileActionButton
        variant={openProminent ? 'accent' : 'neutral'}
        data-feed-card-interactive="true"
        onClick={onOpen}
      >
        <span>{openProminent ? 'Show More' : 'Open'}</span>
        <Icon icon="arrow-right" />
      </TactileActionButton>
    </ContentActionBar>
  );
}
