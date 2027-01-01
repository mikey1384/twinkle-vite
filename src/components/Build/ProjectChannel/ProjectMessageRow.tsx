import AiFrame from '~/components/Avatar/AiFrame';
import UsernameText from '~/components/Texts/UsernameText';
import { isAddedReply, type AskQueue } from './askQueue';
import type { SuggestionProject } from './SuggestionDecisionView';
import TeamBranchSuggestion from './TeamBranchSuggestion';
import React from 'react';
import Icon from '~/components/Icon';
import ProfilePic from '~/components/ProfilePic';
import {
  handleLumineAvatarError,
  LUMINE_AVATAR_URL
} from '~/components/ZeroPic/lumineAvatar';
import LumineLink from '~/components/ZeroPic/LumineLink';
import AskLumineSplitButton from './AskLumineSplitButton';
import ProjectChannelLumineBody from './ProjectChannelLumineBody';
import ShareholderAskCard from './ShareholderAskCard';
import { formatCompactReplyPreviewText } from './lumineReplyHelpers';
import { findShareholderRequestForMessage } from './shareholderAskHelpers';
import type {
  AskLumineTargetOptions,
  ProjectChannelCliDutySummary,
  ProjectChannelLiveRunState,
  ProjectChannelMessage,
  ProjectChannelVoteKind,
  ShareholderAskChannelState,
  ShareholderAskVoteChoice,
  TeamBatteryOffersViewerPayload
} from './types';
import {
  authorNameClass,
  builderAiTagClass,
  chatBodyTextOverrideClass,
  lumineAvatarClass,
  lumineAvatarImgClass,
  lumineChatAlignedRowClass,
  lumineChatAvatarClass,
  lumineIndentedRowClass,
  memberBubbleClass,
  messageContentColClass,
  messageHeaderClass,
  messageHeaderWithReplyClass,
  messageRowClass,
  quotedReplyAvatarClass,
  quotedReplyFrameClass,
  quotedReplyBodyClass,
  quotedReplyBoxClass,
  quotedReplyHeaderClass,
  studioTopRightReplyBtnClass,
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
  batteryOffers,
  buildId,
  project,
  buildIsPublic,
  publishedArtifactVersionId,
  ownerUserId = 0,
  ownerUsername,
  isFounder,
  isCeo = false,
  canAskLumine = isFounder || isCeo,
  askQueue,
  activeRunState = 'idle',
  actionBusyId,
  onAskLumine,
  onApproveProposal,
  onDismissProposal,
  onFallbackCliTask,
  onCancelCliTask,
  onWatchLumineCode,
  onTryOptionB,
  onHandToCli,
  onOpenCliGuide,
  onInspectPreview,
  onInspectDiff,
  onToggleVote,
  onReply,
  viewerUserId = 0,
  shareholderAsk,
  onCreateShareholderAsk,
  onVoteShareholderAsk,
  onDecideShareholderAsk
}: {
  surface?: 'chat' | 'studio';
  message: ProjectChannelMessage;
  liveRun?: ProjectChannelLiveRunState | null;
  cliDuty?: ProjectChannelCliDutySummary | null;
  batteryOffers?: TeamBatteryOffersViewerPayload | null;
  buildId?: number;
  project?: SuggestionProject;
  buildIsPublic?: boolean;
  publishedArtifactVersionId?: number;
  ownerUserId?: number;
  ownerUsername: string;
  isFounder: boolean;
  isCeo?: boolean;
  // Who may ask, when that isn't the founder and CEO (a movie's Director).
  canAskLumine?: boolean;
  viewerUserId?: number;
  shareholderAsk?: ShareholderAskChannelState | null;
  askQueue?: AskQueue;
  activeRunState?: 'idle' | 'running' | 'paused';
  actionBusyId: string;
  onAskLumine?: (messageId: number, target?: AskLumineTargetOptions) => void;
  onApproveProposal: (messageId: number) => void;
  onDismissProposal?: (messageId: number) => void;
  onFallbackCliTask?: (taskId: number) => void;
  onCancelCliTask?: (taskId: number) => void;
  onWatchLumineCode?: () => void;
  onTryOptionB: (sourceMessageId: number) => void;
  onHandToCli: (message: ProjectChannelMessage) => void;
  onOpenCliGuide: (agentLabel?: string | null) => void;
  onInspectPreview: (artifactVersionId: number) => void;
  onInspectDiff: (messageId: number, paths: string[]) => void;
  onToggleVote: (messageId: number, voteKind: ProjectChannelVoteKind) => void;
  onReply?: (message: ProjectChannelMessage) => void;
  onCreateShareholderAsk?: (messageId: number) => Promise<void> | void;
  onVoteShareholderAsk?: (
    requestId: number,
    vote: ShareholderAskVoteChoice
  ) => Promise<void> | void;
  onDecideShareholderAsk?: (
    requestId: number,
    decision: 'approve' | 'dismiss'
  ) => Promise<void> | void;
}) {
  const meta = message.meta;
  const isLumineCard =
    meta?.kind === 'lumine_proposal' ||
    meta?.kind === 'lumine_reply' ||
    meta?.kind === 'cli_reply';
  // Server-verified provenance ONLY (never spoofable via message text)
  const isViaLumineCli = meta?.origin === 'lumine_cli';
  const agentLabel = meta?.cliMeta?.agentLabel || null;
  const isBuilding = meta?.proposalStatus === 'building';
  const upvoteActive = message.votes.viewerVotes.includes('upvote_idea');
  const isChatSurface = surface === 'chat';

  // The sender's own message carries the "Added" mark instead.
  if (isAddedReply(meta)) return null;

  if (isLumineCard) {
    const canShowStudioReply = Boolean(!isBuilding && onReply);
    return (
      <div
        className={
          isChatSurface ? lumineChatAlignedRowClass : lumineIndentedRowClass
        }
        data-testid={`pc-lumine-msg-${message.id}`}
      >
        <LumineLink picture><AiFrame ai="Lumine">
          <div
            className={isChatSurface ? lumineChatAvatarClass : lumineAvatarClass}
          >
            <img
              src={LUMINE_AVATAR_URL}
              alt="Lumine"
              loading="eager"
              decoding="async"
              onError={handleLumineAvatarError}
              className={lumineAvatarImgClass}
            />
          </div>
        </AiFrame></LumineLink>
        <div className={messageContentColClass}>
          <div
            className={`${messageHeaderClass}${canShowStudioReply ? ` ${messageHeaderWithReplyClass}` : ''}`}
          >
            <LumineLink className={authorNameClass}>Lumine</LumineLink>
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

          {canShowStudioReply && onReply ? (
            <button
              type="button"
              className={`pc-studio-reply-btn ${studioTopRightReplyBtnClass}`}
              onClick={() => onReply(message)}
              aria-label="Reply to Lumine"
              title="Reply to Lumine"
              data-testid={`reply-lumine-btn-${message.id}`}
            >
              <Icon icon="reply" />
            </button>
          ) : null}

          <ProjectChannelLumineBody
            surface={surface}
            messageId={message.id}
            content={message.content}
            projectMessage={message}
            liveRun={liveRun}
            buildId={buildId}
            buildIsPublic={buildIsPublic}
            publishedArtifactVersionId={publishedArtifactVersionId}
            ownerUsername={ownerUsername}
            isFounder={isFounder || isCeo}
            actionBusyId={actionBusyId}
            onApproveProposal={onApproveProposal}
            onDismissProposal={onDismissProposal}
            onFallbackCliTask={
              !isFounder || (askQueue && askQueue.count !== 1)
                ? undefined
                : onFallbackCliTask
            }
            onCancelCliTask={isFounder ? onCancelCliTask : undefined}
            onWatchLumineCode={onWatchLumineCode}
            onTryOptionB={onTryOptionB}
            onHandToCli={onHandToCli}
            onInspectPreview={onInspectPreview}
            onInspectDiff={onInspectDiff}
            onToggleVote={onToggleVote}
          />
        </div>
      </div>
    );
  }

  const canShowMemberReply = Boolean(onReply && !message.isNotification);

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
        <div
          className={`${messageHeaderClass}${canShowMemberReply ? ` ${messageHeaderWithReplyClass}` : ''}`}
        >
          <span className={authorNameClass}>
            <UsernameText
              plain
              user={{ id: message.userId, username: message.username }}
            />
          </span>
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

        {canShowMemberReply && onReply ? (
          <button
            type="button"
            className={`pc-studio-reply-btn ${studioTopRightReplyBtnClass}`}
            onClick={() => onReply(message)}
            aria-label={`Reply to ${message.username}`}
            title={`Reply to ${message.username}`}
            data-testid={`reply-member-btn-${message.id}`}
          >
            <Icon icon="reply" />
          </button>
        ) : null}

        {message.targetMessage ? (
          <div
            className={quotedReplyBoxClass}
            data-testid={`pc-quoted-reply-${message.id}`}
          >
            <div className={quotedReplyHeaderClass}>
              {message.targetMessage.isLumineSender ? (
                <AiFrame ai="Lumine" className={quotedReplyFrameClass}>
                  <span className={quotedReplyAvatarClass}>
                    <img
                      src={LUMINE_AVATAR_URL}
                      alt="Lumine"
                      loading="eager"
                      decoding="async"
                      onError={handleLumineAvatarError}
                      className={lumineAvatarImgClass}
                    />
                  </span>
                </AiFrame>
              ) : (
                <Icon
                  icon="reply"
                  style={{ fontSize: '1.05rem', opacity: 0.7 }}
                />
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
        {message.branchSuggestion ? (
          <TeamBranchSuggestion
            key={message.id}
            suggestion={message.branchSuggestion}
            project={project}
            messageId={message.id}
            isFounder={isFounder}
            viewerUserId={viewerUserId}
            batteryOffers={batteryOffers}
            asking={actionBusyId === `ask-${message.id}`}
            running={activeRunState === 'running'}
            testIdPrefix="ask-lumine-btn"
            onAskLumine={onAskLumine}
          />
        ) : (
          <>
            {(canAskLumine &&
              onAskLumine &&
              !message.isNotification &&
              Boolean(message.content?.trim())) ||
            meta?.kind === 'member_idea' ||
            message.votes.upvote_idea > 0 ? (
              <div className={voteRowClass}>
                {canAskLumine &&
                onAskLumine &&
                !message.isNotification &&
                Boolean(message.content?.trim()) ? (
                  <AskLumineSplitButton
                    messageId={message.id}
                    cliDuty={cliDuty}
                    batteryOffers={batteryOffers}
                    isFounder={isFounder}
                    activeSubchannelId={Number(message.subchannelId || 0)}
                    viewerUserId={viewerUserId}
                    ownerUserId={ownerUserId}
                    busy={actionBusyId === `ask-${message.id}`}
                    askQueue={askQueue}
                    disabled={activeRunState === 'running'}
                    testIdPrefix="ask-lumine-btn"
                    onAskLumine={onAskLumine}
                  />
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
            {!message.isNotification && shareholderAsk ? (
              <ShareholderAskCard
                messageId={message.id}
                hasMessageContent={Boolean(message.content?.trim())}
                activeSubchannelId={Number(message.subchannelId || 0)}
                shareholderAsk={shareholderAsk}
                request={findShareholderRequestForMessage(
                  shareholderAsk,
                  message.id
                )}
                viewerUserId={viewerUserId}
                isFounder={isFounder}
                ownerUsername={ownerUsername}
                busyId={actionBusyId}
                onCreateRequest={onCreateShareholderAsk}
                onVote={onVoteShareholderAsk}
                onDecide={onDecideShareholderAsk}
              />
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
