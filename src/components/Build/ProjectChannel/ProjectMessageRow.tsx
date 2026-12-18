import React from 'react';
import Icon from '~/components/Icon';
import ProfilePic from '~/components/ProfilePic';
import RichText from '~/components/Texts/RichText';
import luminePortrait from '~/components/ZeroPic/lumine-full.png';
import AskLumineSplitButton from './AskLumineSplitButton';
import LumineLiveActivityCard from './LumineLiveActivityCard';
import { formatCompactReplyPreviewText } from './lumineReplyHelpers';
import type {
  AskLumineTargetOptions,
  ProjectChannelCliDutySummary,
  ProjectChannelLiveRunState,
  ProjectChannelMessage,
  ProjectChannelVoteKind
} from './types';
import {
  approvePrimaryBtnClass,
  authorNameClass,
  builderAiTagClass,
  chatBodyTextOverrideClass,
  diffChipBtnClass,
  lumineActionRowClass,
  lumineAvatarClass,
  lumineAvatarImgClass,
  lumineCardClass,
  lumineChatAlignedRowClass,
  lumineChatAvatarClass,
  lumineIndentedRowClass,
  memberBubbleClass,
  messageContentColClass,
  messageHeaderClass,
  messageRowClass,
  previewActionBtnClass,
  quotedReplyAvatarClass,
  quotedReplyBodyClass,
  quotedReplyBoxClass,
  quotedReplyHeaderClass,
  replyActionBtnClass,
  secondaryActionBtnClass,
  statusChipClass,
  timestampClass,
  viaCliBadgeClass,
  votePillClass,
  voteRowClass
} from './styles';

function formatShortTime(ts: number): string {
  if (!ts) return '';
  try {
    return new Date(ts * 1000).toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit'
    });
  } catch {
    return '';
  }
}

export default function ProjectMessageRow({
  surface = 'studio',
  message,
  liveRun,
  cliDuty,
  ownerUsername,
  isFounder,
  activeRunState = 'idle',
  actionBusyId,
  onAskLumine,
  onApproveProposal,
  onDismissProposal,
  onFallbackCliTask,
  onCancelCliTask,
  onTryOptionB,
  onHandToCli,
  onOpenCliGuide,
  onInspectPreview,
  onInspectDiff,
  onToggleVote,
  onReply
}: {
  surface?: 'chat' | 'studio';
  message: ProjectChannelMessage;
  liveRun?: ProjectChannelLiveRunState | null;
  cliDuty?: ProjectChannelCliDutySummary | null;
  ownerUsername: string;
  isFounder: boolean;
  activeRunState?: 'idle' | 'running' | 'paused';
  actionBusyId: string;
  onAskLumine?: (messageId: number, target?: AskLumineTargetOptions) => void;
  onApproveProposal: (messageId: number) => void;
  onDismissProposal?: (messageId: number) => void;
  onFallbackCliTask?: (taskId: number) => void;
  onCancelCliTask?: (taskId: number) => void;
  onTryOptionB: (sourceMessageId: number) => void;
  onHandToCli: (message: ProjectChannelMessage) => void;
  onOpenCliGuide: (agentLabel?: string | null) => void;
  onInspectPreview: (artifactVersionId: number) => void;
  onInspectDiff: (messageId: number, paths: string[]) => void;
  onToggleVote: (messageId: number, voteKind: ProjectChannelVoteKind) => void;
  onReply?: (message: ProjectChannelMessage) => void;
}) {
  const meta = message.meta;
  const isLumineCard =
    meta?.kind === 'lumine_proposal' ||
    meta?.kind === 'lumine_reply' ||
    meta?.kind === 'cli_reply';
  // Server-verified provenance ONLY (never spoofable via message text)
  const isViaLumineCli = meta?.origin === 'lumine_cli';
  const agentLabel = meta?.cliMeta?.agentLabel || null;
  const isPendingProposal =
    meta?.kind === 'lumine_proposal' &&
    (meta.proposalStatus === 'proposed' || meta.proposalStatus === 'failed');
  const isBuilding = meta?.proposalStatus === 'building';
  const hasPreview = Boolean(meta?.artifactVersionId);
  const diff = meta?.diffSummary;
  const upvoteActive = message.votes.viewerVotes.includes('upvote_idea');
  const fixedActive = message.votes.viewerVotes.includes('playtest_fixed');
  const bugActive = message.votes.viewerVotes.includes('playtest_bug');

  const isChatSurface = surface === 'chat';

  if (isLumineCard) {
    return (
      <div
        className={
          isChatSurface ? lumineChatAlignedRowClass : lumineIndentedRowClass
        }
        data-testid={`pc-lumine-msg-${message.id}`}
      >
        <div
          className={isChatSurface ? lumineChatAvatarClass : lumineAvatarClass}
        >
          <img
            src={luminePortrait}
            alt="Lumine"
            className={lumineAvatarImgClass}
          />
        </div>
        <div className={messageContentColClass}>
          <div className={messageHeaderClass}>
            <span className={authorNameClass}>Lumine</span>
            <span className={builderAiTagClass}>Builder AI</span>
            {isViaLumineCli ? (
              <button
                type="button"
                className={viaCliBadgeClass}
                onClick={() => onOpenCliGuide(agentLabel)}
                title={
                  agentLabel
                    ? `Built with ${agentLabel} via Lumine CLI — click to learn how to use your own AI subscription`
                    : 'Built via Lumine CLI — click to learn how to use your own AI subscription'
                }
                data-testid={`via-lumine-cli-badge-${message.id}`}
              >
                <Icon icon="code" />
                via Lumine CLI{agentLabel ? ` · ${agentLabel}` : ''}
              </button>
            ) : null}
            <span className={timestampClass}>
              {formatShortTime(message.timeStamp)}
            </span>
          </div>

          {isBuilding ? (
            <>
              <LumineLiveActivityCard
                liveRun={liveRun || message.liveRun}
                surface={surface}
                messageId={message.id}
              />
              {isFounder &&
              (onDismissProposal ||
                (isViaLumineCli && Number(meta?.cliMeta?.taskId || 0) > 0)) ? (
                <div className={voteRowClass}>
                  {isViaLumineCli &&
                  Number(meta?.cliMeta?.taskId || 0) > 0 &&
                  onFallbackCliTask ? (
                    <button
                      type="button"
                      className={approvePrimaryBtnClass}
                      disabled={
                        actionBusyId === `fallback-${meta!.cliMeta!.taskId}`
                      }
                      onClick={() =>
                        onFallbackCliTask(Number(meta!.cliMeta!.taskId))
                      }
                      data-testid={`fallback-builtin-lumine-btn-${message.id}`}
                    >
                      <Icon icon="sparkles" />
                      {actionBusyId === `fallback-${meta!.cliMeta!.taskId}`
                        ? 'Switching...'
                        : 'Run with Built-In Lumine instead'}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className={secondaryActionBtnClass}
                    disabled={
                      actionBusyId === `dismiss-${message.id}` ||
                      (Number(meta?.cliMeta?.taskId || 0) > 0 &&
                        actionBusyId === `cancel-cli-${meta!.cliMeta!.taskId}`)
                    }
                    onClick={() => {
                      const cliTaskId = Number(meta?.cliMeta?.taskId || 0);
                      if (isViaLumineCli && cliTaskId > 0 && onCancelCliTask) {
                        onCancelCliTask(cliTaskId);
                      } else {
                        onDismissProposal?.(message.id);
                      }
                    }}
                    data-testid={`cancel-lumine-btn-${message.id}`}
                  >
                    Cancel
                  </button>
                </div>
              ) : null}
            </>
          ) : (
            <div
              className={`${lumineCardClass}${isChatSurface ? ` ${chatBodyTextOverrideClass}` : ''}`}
              data-testid={`pc-lumine-markdown-${message.id}`}
            >
              <RichText
                isAIMessage
                hideDictation
                contentType="chat"
                contentId={message.id}
                section="main"
                readMoreHeightFixed
                maxLines={5000}
              >
                {(message.content || '').trimEnd()}
              </RichText>
            </div>
          )}

          {isPendingProposal ? (
            isFounder ? (
              <div className={lumineActionRowClass}>
                <button
                  type="button"
                  className={approvePrimaryBtnClass}
                  disabled={actionBusyId === `approve-${message.id}`}
                  onClick={() => onApproveProposal(message.id)}
                  data-testid={`approve-build-btn-${message.id}`}
                >
                  <Icon icon="sparkles" />
                  {actionBusyId === `approve-${message.id}`
                    ? 'Starting Preview...'
                    : meta?.proposalStatus === 'failed'
                      ? 'Retry Preview Build'
                      : 'Approve & Build Preview'}
                </button>
                <button
                  type="button"
                  className={secondaryActionBtnClass}
                  disabled={actionBusyId === `optb-${message.id}`}
                  onClick={() =>
                    onTryOptionB(meta?.sourceMessageId || message.id)
                  }
                >
                  Try Option B
                </button>
                <button
                  type="button"
                  className={secondaryActionBtnClass}
                  onClick={() => onHandToCli(message)}
                >
                  <Icon icon="code" />
                  Run in CLI
                </button>
              </div>
            ) : (
              <div>
                <span className={statusChipClass}>
                  Waiting for {ownerUsername} to approve
                </span>
              </div>
            )
          ) : null}

          {/* Opus P1-5: Unified 10px button/diff geometry; drop redundant "Preview ready" chip */}
          {hasPreview || (diff && diff.filesChanged > 0) ? (
            <div className={voteRowClass}>
              {hasPreview && meta?.artifactVersionId ? (
                <button
                  type="button"
                  className={previewActionBtnClass}
                  onClick={() => onInspectPreview(meta.artifactVersionId!)}
                  data-testid={`try-preview-btn-${message.id}`}
                >
                  <Icon icon="play" />
                  Try Preview &middot; v{meta.artifactVersionId}
                </button>
              ) : null}
              {diff && diff.filesChanged > 0 ? (
                <button
                  type="button"
                  className={diffChipBtnClass}
                  onClick={() => onInspectDiff(message.id, diff.paths)}
                  data-testid={`files-changed-btn-${message.id}`}
                  title={
                    diff.paths?.length
                      ? `Inspect code changes: ${diff.paths.join(', ')} (+${diff.addedLines} -${diff.removedLines})`
                      : `Inspect code changes (+${diff.addedLines} -${diff.removedLines})`
                  }
                >
                  <Icon icon="code" />
                  {diff.filesChanged}{' '}
                  {diff.filesChanged === 1 ? 'file' : 'files'} changed
                </button>
              ) : null}
            </div>
          ) : null}

          {hasPreview || (!isBuilding && Boolean(onReply)) ? (
            <div className={voteRowClass}>
              {!isBuilding && onReply ? (
                <button
                  type="button"
                  className={replyActionBtnClass}
                  onClick={() => onReply(message)}
                  data-testid={`reply-lumine-btn-${message.id}`}
                >
                  <Icon icon="reply" />
                  Reply
                </button>
              ) : null}
              {hasPreview ? (
                <>
                  <button
                    type="button"
                    className={votePillClass}
                    data-active={fixedActive ? 'true' : 'false'}
                    disabled={
                      actionBusyId === `vote-${message.id}-playtest_fixed`
                    }
                    onClick={() => onToggleVote(message.id, 'playtest_fixed')}
                  >
                    <span aria-hidden="true">👍</span>
                    Works great
                    {message.votes.playtest_fixed > 0
                      ? ` · ${message.votes.playtest_fixed}`
                      : ''}
                  </button>
                  <button
                    type="button"
                    className={votePillClass}
                    data-active={bugActive ? 'true' : 'false'}
                    disabled={
                      actionBusyId === `vote-${message.id}-playtest_bug`
                    }
                    onClick={() => onToggleVote(message.id, 'playtest_bug')}
                  >
                    <span aria-hidden="true">🐛</span>
                    Spot a bug
                    {message.votes.playtest_bug > 0
                      ? ` · ${message.votes.playtest_bug}`
                      : ''}
                  </button>
                </>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div
      className={messageRowClass}
      data-testid={`pc-member-msg-${message.id}`}
    >
      <ProfilePic
        style={{
          width: isChatSurface ? '3.6rem' : '3.2rem',
          height: isChatSurface ? '3.6rem' : '3.2rem',
          flexShrink: 0
        }}
        userId={message.userId}
        profilePicUrl={message.profilePicUrl || ''}
      />
      <div className={messageContentColClass}>
        <div className={messageHeaderClass}>
          <span className={authorNameClass}>{message.username}</span>
          {meta?.kind === 'cli_prompt' && isViaLumineCli ? (
            <button
              type="button"
              className={viaCliBadgeClass}
              onClick={() => onOpenCliGuide(agentLabel)}
            >
              <Icon icon="code" />
              via Lumine CLI
            </button>
          ) : null}
          <span className={timestampClass}>
            {formatShortTime(message.timeStamp)}
          </span>
        </div>
        {message.targetMessage ? (
          <div
            className={quotedReplyBoxClass}
            data-testid={`pc-quoted-reply-${message.id}`}
          >
            <div className={quotedReplyHeaderClass}>
              {message.targetMessage.isLumineSender ? (
                <span className={quotedReplyAvatarClass}>
                  <img
                    src={luminePortrait}
                    alt="Lumine"
                    className={lumineAvatarImgClass}
                  />
                </span>
              ) : (
                <Icon icon="reply" style={{ fontSize: '1.05rem', opacity: 0.7 }} />
              )}
              <span>
                {message.targetMessage.isLumineSender
                  ? 'Lumine'
                  : message.targetMessage.username}
              </span>
            </div>
            <div className={quotedReplyBodyClass}>
              {formatCompactReplyPreviewText(message.targetMessage.content, 120)}
            </div>
          </div>
        ) : null}
        <div
          className={`${memberBubbleClass}${isChatSurface ? ` ${chatBodyTextOverrideClass}` : ''}`}
        >
          {message.content}
        </div>
        {(isFounder &&
          onAskLumine &&
          !message.isNotification &&
          Boolean(message.content?.trim())) ||
        Boolean(onReply && !message.isNotification) ||
        meta?.kind === 'member_idea' ||
        message.votes.upvote_idea > 0 ? (
          <div className={voteRowClass}>
            {isFounder &&
            onAskLumine &&
            !message.isNotification &&
            Boolean(message.content?.trim()) ? (
              <AskLumineSplitButton
                messageId={message.id}
                cliDuty={cliDuty}
                busy={actionBusyId === `ask-${message.id}`}
                disabled={activeRunState === 'running'}
                testIdPrefix="ask-lumine-btn"
                onAskLumine={onAskLumine}
              />
            ) : null}
            {onReply && !message.isNotification ? (
              <button
                type="button"
                className={replyActionBtnClass}
                onClick={() => onReply(message)}
                data-testid={`reply-member-btn-${message.id}`}
              >
                <Icon icon="reply" />
                Reply
              </button>
            ) : null}
            {meta?.kind === 'member_idea' || message.votes.upvote_idea > 0 ? (
              <button
                type="button"
                className={votePillClass}
                data-active={upvoteActive ? 'true' : 'false'}
                disabled={actionBusyId === `vote-${message.id}-upvote_idea`}
                onClick={() => onToggleVote(message.id, 'upvote_idea')}
              >
                <span aria-hidden="true">✨</span>
                Upvote idea
                {message.votes.upvote_idea > 0
                  ? ` · ${message.votes.upvote_idea}`
                  : ''}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
