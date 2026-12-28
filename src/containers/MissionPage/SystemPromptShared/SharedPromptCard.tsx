import useWritingProvenance, { type WritingProvenance } from '~/helpers/hooks/useWritingProvenance';
import { WritingPolishButton, WritingPolishPreview } from '~/components/WritingPolish';
import React, { memo, useEffect, useRef, useState } from 'react';
import Button from '~/components/Button';
import CloneButtons from '~/components/Buttons/CloneButtons';
import Icon from '~/components/Icon';
import ShareButton from '~/components/Buttons/ShareButton';
import Input from '~/components/Texts/Input';
import SharedPromptBlock from '~/components/SharedPromptBlock';
import RichText from '~/components/Texts/RichText';
import RankBadge from '~/components/RankBadge';
import UsernameText from '~/components/Texts/UsernameText';
import { useNavigate } from 'react-router-dom';
import { Color, mobileMaxWidth } from '~/constants/css';
import { css } from '@emotion/css';
import { addEmoji, stringIsEmpty } from '~/helpers/stringHelpers';
import { useLazyLoad } from '~/helpers/hooks';
import {
  isMeasuredHeight,
  lazyContentShown,
  useLazyStandInReady
} from '~/helpers/lazyPlaceholder';
import { useInView } from 'react-intersection-observer';
import moment from 'moment';

const cardHeights: Record<number, number> = {};

export interface CloneEntry {
  target: 'zero' | 'ciel';
  channelId: number;
  topicId: number;
}

export interface SharedTopic {
  id: number;
  subjectId?: number;
  content: string;
  userId: number;
  username: string;
  timeStamp?: number;
  sharedAt?: number;
  profileTheme?: string;
  customInstructions?: string;
  settings?: any;
  cloneCount?: number;
  messageCount?: number;
  numComments?: number;
  myClones?: CloneEntry[];
}

function SharedPromptCard({
  topic,
  isOwnTopic,
  userId,
  rank,
  showCommentComposer = true,
  commentText,
  commentSubmitting,
  onCommentTextChange,
  onCommentSubmit,
  onCloneSuccess
}: {
  topic: SharedTopic;
  isOwnTopic: boolean;
  userId: number;
  rank?: number;
  showCommentComposer?: boolean;
  commentText?: string;
  commentSubmitting?: boolean;
  onCommentTextChange?: (text: string) => void;
  onCommentSubmit?: (provenance: WritingProvenance) => void;
  onCloneSuccess: (data: {
    sharedTopicId: number;
    target: 'zero' | 'ciel';
    topicId: number;
    channelId: number;
    title: string;
  }) => void;
}) {
  const writing = useWritingProvenance({
    text: commentText || '', replaceText: (value) => onCommentTextChange?.(value)
  });
  const navigate = useNavigate();
  const PanelRef = useRef<HTMLDivElement>(null);
  const [heightCachedAtMount] = useState(() => cardHeights[topic.id]);
  const placeholderHeightRef = useRef(heightCachedAtMount);
  const [placeholderHeight, setPlaceholderHeight] = useState(
    heightCachedAtMount
  );

  const [inViewRef, inView, inViewEntry] = useInView({
    rootMargin: '200px 0px'
  });
  const standInReady = useLazyStandInReady(inViewEntry);

  const isVisible = useLazyLoad({
    id: `shared-prompt-${topic.id}`,
    inView,
    PanelRef,
    onSetPlaceholderHeight: (height: number) => {
      if (!isMeasuredHeight(height)) return;
      setPlaceholderHeight(height);
      placeholderHeightRef.current = height;
    },
    delay: 1000
  });

  useEffect(() => {
    return function cleanUp() {
      cardHeights[topic.id] = placeholderHeightRef.current;
    };
  }, [topic.id]);

  // The empty stand-in is only ever the card's measured height.
  const contentShown = lazyContentShown({
    inView,
    isVisible,
    measuredHeight: placeholderHeight,
    standInReady,
    heightCachedAtMount
  });

  const instructions =
    topic.customInstructions || topic.settings?.customInstructions || '';

  return (
    <article ref={inViewRef} className={cardClass}>
      {!contentShown ? (
        <div style={{ width: '100%', height: placeholderHeight }} />
      ) : (
        <div ref={PanelRef}>
          <SharedPromptBlock
            footer={
              showCommentComposer || !isOwnTopic
                ? renderActions()
                : undefined
            }
            headerRight={
              <div className={headerActionsClass}>
                {rank ? (
                  <span className={rankBadgeWrapClass}>
                    <RankBadge rank={rank} />
                  </span>
                ) : null}
                <ShareButton
                  variant="compact"
                  linkPath={`/shared-prompts/${topic.id}`}
                />
              </div>
            }
            meta={
              <>
                <UsernameText
                  user={{ id: topic.userId, username: topic.username }}
                />
                {topic.timeStamp ? (
                  <small>{moment.unix(topic.timeStamp).fromNow()}</small>
                ) : null}
                {isOwnTopic ? (
                  <span className={ownBadgeClass}>Your prompt</span>
                ) : null}
              </>
            }
            stats={[
              {
                label: Number(topic.cloneCount) === 1 ? 'clone' : 'clones',
                value: topic.cloneCount || 0
              },
              {
                label: Number(topic.messageCount) === 1 ? 'message' : 'messages',
                value: topic.messageCount || 0
              },
              {
                icon: 'comment',
                label: Number(topic.numComments) === 1 ? 'comment' : 'comments',
                onClick: () => navigate(`/shared-prompts/${topic.id}`),
                value: topic.numComments || 0
              }
            ]}
            themeName={topic.profileTheme}
            title={topic.content}
            onTitleClick={() => navigate(`/shared-prompts/${topic.id}`)}
          >
            {instructions ? (
              <RichText
                contentType="sharedTopic"
                contentId={topic.id}
                maxLines={8}
                isShowMoreButtonCentered
                theme={topic.profileTheme}
              >
                {instructions}
              </RichText>
            ) : null}
          </SharedPromptBlock>
        </div>
      )}
    </article>
  );

  function renderActions() {
    return (
      <>
        <CloneButtons
          sharedTopicId={topic.subjectId || topic.id}
          sharedTopicTitle={topic.content}
          uploaderId={topic.userId}
          myClones={topic.myClones}
          onCloneSuccess={onCloneSuccess}
        />
        {showCommentComposer && userId ? (
          <div style={{ width: '100%' }}><div className={commentRowClass}>
            <div
              className={commentFieldClass}
              data-polish-room={
                writing.polished
                  ? 'polished'
                  : writing.canPolish || writing.pending
                    ? 'ready'
                    : undefined
              }
            >
              <Input
                placeholder="Write a comment..."
                value={commentText || ''}
                onPaste={writing.recordPaste}
                onChange={(value) => {
                  writing.recordEdit(value);
                  onCommentTextChange?.(value);
                }}
                onKeyUp={(event: React.KeyboardEvent) => {
                  if (event.key === ' ') {
                    const converted = addEmoji(commentText || '');
                    if (converted !== commentText) {
                      onCommentTextChange?.(converted);
                    }
                  }
                }}
                onKeyDown={(event: React.KeyboardEvent) => {
                  if (event.key === 'Enter') {
                    onCommentSubmit?.(writing.getProvenance());
                  }
                }}
                style={{ paddingRight: 'var(--polish-room)' }}
              />
              <WritingPolishButton writing={writing} disabled={commentSubmitting} />
            </div>
            <Button
              loading={commentSubmitting}
              color="logoBlue"
              variant="soft"
              tone="raised"
              disabled={stringIsEmpty(commentText || '') || commentSubmitting}
              onClick={() => onCommentSubmit?.(writing.getProvenance())}
            >
              {!commentSubmitting && <Icon icon="paper-plane" />}
            </Button>
          </div><WritingPolishPreview writing={writing} disabled={commentSubmitting} /></div>
        ) : null}
      </>
    );
  }
}

export default memo(SharedPromptCard);

// Placement only — the frame and typography belong to SharedPromptBlock.
const cardClass = css`
  width: 100%;
  display: flex;
  flex-direction: column;

  @media (max-width: ${mobileMaxWidth}) {
    .shared-prompt-block {
      border-radius: 0;
      border-left: 0;
      border-right: 0;
    }
  }
`;

const commentRowClass = css`
  display: flex;
  width: 100%;
  gap: 0.5rem;
  margin-top: 0.5rem;
  > button {
    flex-shrink: 0;
  }
`;

// Polish sits inside the end of the field, so before there is enough text the
// row is simply a field and Send. Cards can be narrow on any screen, so the
// field's own width decides when the polished state reads just "✨ Revert".
const commentFieldClass = css`
  container-type: inline-size;
  position: relative;
  flex: 1;
  min-width: 0;
  > input {
    --polish-room: 1rem;
    height: 100%;
  }
  &[data-polish-room] > input {
    --polish-room: calc(100 * var(--px));
  }
  &[data-polish-room='polished'] > input {
    --polish-room: calc(200 * var(--px));
  }
  && > button {
    position: absolute;
    top: 0;
    bottom: 0;
    right: 0.4rem;
    margin-block: auto;
  }
  @container (max-width: 44rem) {
    &[data-polish-room='polished'] > input {
      --polish-room: calc(100 * var(--px));
    }
    [data-polish-status] {
      display: none;
    }
  }
`;

const headerActionsClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
`;



const rankBadgeWrapClass = css`
  display: inline-flex;
  font-size: 1.1rem;
`;

const ownBadgeClass = css`
  padding: 0.2rem 0.5rem;
  background: ${Color.logoBlue(0.1)};
  border: 1px solid ${Color.logoBlue(0.3)};
  border-radius: 4px;
  color: ${Color.logoBlue()};
  font-size: 1.1rem;
  font-weight: 700;
`;
