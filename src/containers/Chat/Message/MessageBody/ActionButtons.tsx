import React, { useCallback, useMemo } from 'react';
import { css } from '@emotion/css';
import ActionMenu, { type ChatActionItem } from './ActionMenu';
import Icon from '~/components/Icon';
import { Color } from '~/constants/css';
import { BOOKMARK_VIEWS, BookmarkView } from '~/constants/defaultValues';
import ReactionButton from './ReactionButton';
import { useChatPins } from '../../Pins/context';
import { canUseGenericChatMessageActions } from '~/helpers/chatMessageCapabilities';

const replyLabel = 'Reply';
const rewardLabel = 'Reward';
const removeLabel = 'Remove';
const deleteLabel = 'Delete';
const editLabel = 'Edit';

interface Props {
  currentChannelId: number;
  dropdownShown: boolean;
  fileName: string;
  filePath: string;
  isAIChat: boolean;
  isAIMessage: boolean;
  isProjectChannelLumine?: boolean;
  replyTargetOverride?: any;
  isBanned: boolean;
  isCielMessage?: boolean;
  isCurrentlyStreaming: boolean;
  isDeleteOnlyBuildSuggestion: boolean;
  isInteractiveCard: boolean;
  canReply: boolean;
  canReact: boolean;
  canReport: boolean;
  isMenuButtonsAllowed: boolean;
  isRestricted: boolean;
  message: any;
  messageId: number;
  myId: number;
  onAddReaction: (reaction: any) => void;
  onBookmark: (messageId: number, view: BookmarkView) => void;
  onDelete: (v: any) => void;
  onDropdownShown: (shown: boolean) => void;
  onOpenRewardModal: () => void;
  onOpenReportModal: () => void;
  onReplyClick: (target: any) => void;
  onSetIsEditing: (v: any) => void;
  onSetReactionsMenuShown: (shown: boolean) => void;
  onSetReplyTarget: (v: any) => void;
  reactionsMenuShown: boolean;
  directChatBlocked?: boolean;
  recentThumbUrl: string;
  rewardAmount: number;
  rewardColor: string;
  subchannelId?: number;
  targetMessage: any;
  thumbUrl: string;
  timeStamp: number;
  userCanDeleteThis: boolean;
  userCanEditThis: boolean;
  userCanRewardThis: boolean;
  userId: number;
}

export default function ActionButtons({
  currentChannelId,
  dropdownShown,
  fileName,
  filePath,
  isAIChat,
  isAIMessage,
  isProjectChannelLumine = false,
  replyTargetOverride,
  isBanned,
  isCielMessage,
  isCurrentlyStreaming,
  isDeleteOnlyBuildSuggestion,
  isInteractiveCard,
  canReply,
  canReact,
  canReport,
  isMenuButtonsAllowed,
  isRestricted,
  message,
  messageId,
  myId,
  onAddReaction,
  onBookmark,
  onDelete,
  onDropdownShown,
  onOpenRewardModal,
  onOpenReportModal,
  onReplyClick,
  onSetIsEditing,
  onSetReactionsMenuShown,
  onSetReplyTarget,
  reactionsMenuShown,
  directChatBlocked = false,
  recentThumbUrl,
  rewardAmount,
  rewardColor,
  subchannelId,
  targetMessage,
  thumbUrl,
  timeStamp,
  userCanDeleteThis,
  userCanEditThis,
  userCanRewardThis,
  userId
}: Props) {
  const pins = useChatPins();
  const dropdownMenuItems = useMemo(() => {
    const result: ChatActionItem[] = [];
    // A member banned from chat can still report what they were sent.
    if (isBanned) return withReport(result);

    // Reply (with reactions) is what a card keeps: quoting a Build card bumps
    // it with its live buttons. Everything else stays gated below.
    if (canReply && !isRestricted) {
      result.push({
        id: 'reply',
        label: (
          <>
            <Icon icon="reply" />
            <span>{replyLabel}</span>
          </>
        ),
        onClick: () => {
          const target = replyTargetOverride
            ? replyTargetOverride
            : rewardAmount
              ? targetMessage
              : {
                  ...message,
                  thumbUrl: thumbUrl || recentThumbUrl,
                  timeStamp
                };
          onSetReplyTarget({
            channelId: currentChannelId,
            subchannelId,
            target
          });
          onReplyClick(target);
        }
      });
    }

    // Positive actions first (Reward right after Reply), then the red group
    // (Remove, Report) at the bottom behind a separator, so Reward never
    // sits next to Report (Mikey, 2026-09-28).
    if (
      !isDeleteOnlyBuildSuggestion &&
      !isInteractiveCard &&
      userCanRewardThis &&
      !rewardAmount &&
      !isAIMessage &&
      !isProjectChannelLumine
    ) {
      result.push({
        id: 'reward',
        label: (
          <>
            <Icon icon="star" />
            <span>{rewardLabel}</span>
          </>
        ),
        accent: Color[rewardColor](),
        onClick: onOpenRewardModal
      });
    }

    const canBookmark =
      isAIChat && (isAIMessage || (!!myId && userId === myId && !!messageId));
    if (!isDeleteOnlyBuildSuggestion && !isInteractiveCard && canBookmark) {
      const bookmarkView = isAIMessage ? BOOKMARK_VIEWS.AI : BOOKMARK_VIEWS.ME;
      result.push({
        id: 'bookmark',
        label: (
          <>
            <Icon icon="bookmark" />
            <span>Bookmark</span>
          </>
        ),
        accent: Color[isCielMessage ? 'magenta' : 'logoBlue'](),
        onClick: () => onBookmark(messageId, bookmarkView)
      });
    }

    if (
      !directChatBlocked &&
      pins?.snapshot?.canManage &&
      Number.isSafeInteger(messageId) &&
      messageId > 0 &&
      !isInteractiveCard &&
      canUseGenericChatMessageActions(message)
    ) {
      const pinned = pins.snapshot.pinnedMessageIds.includes(messageId);
      result.push({
        id: 'pin',
        label: (
          <>
            <Icon icon="thumbtack" />
            <span>
              {pins.savingId === messageId
                ? pinned
                  ? 'Unpinning…'
                  : 'Pinning…'
                : pinned
                  ? 'Unpin message'
                  : 'Pin message'}
            </span>
          </>
        ),
        disabled: pins.savingId !== null,
        onClick: () => {
          void pins.setPin(messageId, !pinned);
        }
      });
    }

    if (!isDeleteOnlyBuildSuggestion && !isInteractiveCard && userCanEditThis) {
      result.push({
        id: 'edit',
        label: (
          <>
            <Icon icon="pencil-alt" />
            <span>{editLabel}</span>
          </>
        ),
        onClick: () => {
          onSetIsEditing({
            contentId: messageId,
            contentType: 'chat',
            isEditing: true
          });
        }
      });
    }

    if (userCanDeleteThis) {
      result.push({
        id: 'remove',
        tone: 'danger',
        separated: result.length > 0,
        label: (
          <>
            <Icon icon="trash-alt" />
            <span>
              {isDeleteOnlyBuildSuggestion ? deleteLabel : removeLabel}
            </span>
          </>
        ),
        onClick: () => {
          onDelete({ messageId, filePath, fileName });
        }
      });
    }

    return withReport(result);

    // Report sits last, in its own group, and only opens a dialog: nothing is
    // sent until a reason is chosen and "Send report" is pressed.
    function withReport(items: ChatActionItem[]) {
      if (!canReport) return items;
      return [
        ...items,
        {
          id: 'report',
          tone: 'danger' as const,
          // Joins Remove's red group when it is there; otherwise starts it.
          separated:
            items.length > 0 && items[items.length - 1]?.id !== 'remove',
          label: (
            <>
              <Icon icon="flag" />
              <span>Report</span>
            </>
          ),
          onClick: onOpenReportModal
        }
      ];
    }
  }, [
    pins,
    directChatBlocked,
    canReply,
    canReport,
    currentChannelId,
    fileName,
    filePath,
    isAIChat,
    isAIMessage,
    isProjectChannelLumine,
    replyTargetOverride,
    isBanned,
    isCielMessage,
    isDeleteOnlyBuildSuggestion,
    isInteractiveCard,
    isRestricted,
    message,
    messageId,
    myId,
    onBookmark,
    onDelete,
    onOpenRewardModal,
    onOpenReportModal,
    onReplyClick,
    onSetIsEditing,
    onSetReplyTarget,
    recentThumbUrl,
    rewardAmount,
    rewardColor,
    subchannelId,
    targetMessage,
    thumbUrl,
    timeStamp,
    userCanDeleteThis,
    userCanEditThis,
    userCanRewardThis,
    userId
  ]);

  const dropdownButtonShown = useMemo(
    () => dropdownMenuItems.length > 0 && !isCurrentlyStreaming,
    [dropdownMenuItems.length, isCurrentlyStreaming]
  );

  const handleActionMenuShown = useCallback(
    (shown: boolean) => {
      onDropdownShown(shown);
      if (shown) onSetReactionsMenuShown(false);
    },
    [onDropdownShown, onSetReactionsMenuShown]
  );

  if (!isMenuButtonsAllowed) {
    return null;
  }

  return (
    <div
      className={css`
        position: absolute;
        top: 0;
        right: 0;
        display: flex;
      `}
    >
      {canReact && !isBanned && !directChatBlocked && (
        <ReactionButton
          openOnHover={!dropdownShown}
          onReactionClick={onAddReaction}
          reactionsMenuShown={reactionsMenuShown}
          onSetReactionsMenuShown={onSetReactionsMenuShown}
          style={{
            marginRight: dropdownButtonShown ? 4 : 0
          }}
        />
      )}
      {dropdownButtonShown && (
        <ActionMenu
          items={dropdownMenuItems}
          dismissWhen={reactionsMenuShown}
          onShownChange={handleActionMenuShown}
        />
      )}
    </div>
  );
}
