import React from 'react';
import type { ProjectChannelChatContextValue } from './ChatContext';
import { css } from '@emotion/css';
import { getTactileActionClass } from '~/components/ContentActions';
import ReplyShow from '../ReplyShow';
import ProjectChannelScreenshot from './ProjectChannelScreenshot';
import Icon from '~/components/Icon';
import RichText from '~/components/Texts/RichText';
import { Color, mobileMaxWidth } from '~/constants/css';
import MovieTakeCard from './MovieTakeCard';
import LumineLiveActivityCard from './LumineLiveActivityCard';
import { resolvePublishedMessageState } from './publishStateHelpers';
import {
  shouldShowBuildingActionRow,
  shouldShowBuildingCancelButton,
  shouldShowWatchLumineCodeButton,
  WATCH_LUMINE_CODE_LABEL
} from './watchLumineCodeHelpers';
import type {
  ProjectChannelLiveRunState,
  ProjectChannelMessage,
  ProjectChannelVoteKind
} from './types';
import {
  approvePrimaryBtnClass,
  chatBodyTextOverrideClass,
  diffChipBtnClass,
  lumineActionRowClass,
  lumineCardClass,
  openLiveBtnClass,
  previewActionBtnClass,
  publishedBadgeClass,
  secondaryActionBtnClass,
  statusChipClass,
  votePillClass,
  voteRowClass
} from './styles';

const watchLumineCodeBtnClass = getTactileActionClass({
  variant: 'accentTint',
  size: 'compact',
  className: css`
    && {
      --tw-action-h: calc(33 * var(--px));
      padding: 0 calc(12 * var(--px));
      font-size: calc(13 * var(--px));
      font-weight: 700;
      @media (max-width: ${mobileMaxWidth}) {
        --tw-action-h: calc(32 * var(--px));
        padding: 0 calc(10.5 * var(--px));
        font-size: calc(12.5 * var(--px));
      }
    }
  `
});

export default function ProjectChannelLumineBody({
  surface = 'chat',
  messageId,
  content,
  projectMessage,
  branchReview,
  movieTake = projectMessage?.movieTake,
  liveRun,
  buildId,
  buildIsPublic,
  publishedArtifactVersionId,
  ownerUsername = '',
  isFounder = false,
  actionBusyId = '',
  onApproveProposal,
  onDismissProposal,
  onFallbackCliTask,
  onCancelCliTask,
  onWatchLumineCode,
  onTryOptionB,
  onHandToCli,
  onInspectPreview,
  onInspectDiff,
  onToggleVote,
  onReply
}: {
  surface?: 'chat' | 'studio';
  messageId: number;
  content: string;
  projectMessage?: ProjectChannelMessage | null;
  branchReview?: ProjectChannelChatContextValue['branchReview'];
  movieTake?: ProjectChannelMessage['movieTake'];
  liveRun?: ProjectChannelLiveRunState | null;
  buildId?: number;
  buildIsPublic?: boolean;
  publishedArtifactVersionId?: number;
  ownerUsername?: string;
  isFounder?: boolean;
  actionBusyId?: string;
  onApproveProposal?: (messageId: number) => void;
  onDismissProposal?: (messageId: number) => void;
  onFallbackCliTask?: (taskId: number) => void;
  onCancelCliTask?: (taskId: number) => void;
  onWatchLumineCode?: () => void;
  onTryOptionB?: (sourceMessageId: number) => void;
  onHandToCli?: (message: ProjectChannelMessage) => void;
  onInspectPreview?: (artifactVersionId: number) => void;
  onInspectDiff?: (messageId: number, paths: string[]) => void;
  onToggleVote?: (messageId: number, voteKind: ProjectChannelVoteKind) => void;
  onReply?: (text: string, targetMessageId: number) => Promise<void>;
}) {
  const meta = projectMessage?.meta || null;
  const isViaLumineCli = meta?.origin === 'lumine_cli';
  const isPendingProposal =
    meta?.kind === 'lumine_proposal' &&
    (meta.proposalStatus === 'proposed' || meta.proposalStatus === 'failed');
  const isBuilding = meta?.proposalStatus === 'building';
  const cliTaskId = Number(meta?.cliMeta?.taskId || 0);
  const showWatchLumineCode = shouldShowWatchLumineCodeButton({
    isBuilding,
    isFounder,
    isViaLumineCli,
    hasHandler: Boolean(onWatchLumineCode)
  });
  // Only the owner may cancel a helper's task; others get no handler for it.
  const canCancel =
    isViaLumineCli && cliTaskId > 0
      ? Boolean(onCancelCliTask)
      : Boolean(onDismissProposal);
  const showBuildingCancel = shouldShowBuildingCancelButton({
    isBuilding,
    isFounder,
    isViaLumineCli,
    hasDismissHandler: canCancel,
    cliTaskId: canCancel ? cliTaskId : 0
  });
  const showBuildingActions = shouldShowBuildingActionRow({
    isBuilding,
    isFounder,
    isViaLumineCli,
    hasWatchHandler: Boolean(onWatchLumineCode),
    hasDismissHandler: canCancel,
    cliTaskId: canCancel ? cliTaskId : 0
  });
  const hasPreview = Boolean(meta?.artifactVersionId);
  const publishedState = resolvePublishedMessageState({
    meta,
    buildId,
    buildIsPublic,
    publishedArtifactVersionId
  });
  const diff = meta?.diffSummary;
  const votes = projectMessage?.votes || {
    upvote_idea: 0,
    playtest_fixed: 0,
    playtest_bug: 0,
    viewerVotes: [] as ProjectChannelVoteKind[]
  };
  const fixedActive = votes.viewerVotes.includes('playtest_fixed');
  const bugActive = votes.viewerVotes.includes('playtest_bug');
  const isChatSurface = surface === 'chat';
  const displayedContent = (projectMessage?.content || content || '').trimEnd();

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: isBuilding ? '1rem' : '0.55rem',
        minWidth: 0
      }}
      data-testid={`pc-lumine-body-${messageId}`}
    >
      {isBuilding ? (
        <>
          <LumineLiveActivityCard
            liveRun={liveRun || projectMessage?.liveRun}
            surface={surface}
            messageId={messageId}
            note={
              meta?.cliMeta?.draftOnly ? 'Replies and draft changes only' : ''
            }
          />
          {showBuildingActions ? (
            <div className={voteRowClass}>
              {showWatchLumineCode && onWatchLumineCode ? (
                <button
                  type="button"
                  className={watchLumineCodeBtnClass}
                  onClick={onWatchLumineCode}
                  data-testid={`watch-lumine-code-btn-${messageId}`}
                >
                  <Icon icon="code" />
                  {WATCH_LUMINE_CODE_LABEL}
                </button>
              ) : null}
              {isFounder &&
              isViaLumineCli &&
              cliTaskId > 0 &&
              onFallbackCliTask ? (
                <button
                  type="button"
                  className={approvePrimaryBtnClass}
                  disabled={actionBusyId === `fallback-${cliTaskId}`}
                  onClick={() => onFallbackCliTask(cliTaskId)}
                  data-testid={`fallback-builtin-lumine-btn-${messageId}`}
                >
                  <Icon icon="sparkles" />
                  {actionBusyId === `fallback-${cliTaskId}`
                    ? 'Switching...'
                    : 'Run with Built-In Lumine instead'}
                </button>
              ) : null}
              {showBuildingCancel ? (
                <button
                  type="button"
                  className={secondaryActionBtnClass}
                  disabled={
                    actionBusyId === `dismiss-${messageId}` ||
                    (cliTaskId > 0 && actionBusyId === `cancel-cli-${cliTaskId}`)
                  }
                  onClick={() => {
                    if (isViaLumineCli && cliTaskId > 0 && onCancelCliTask) {
                      onCancelCliTask(cliTaskId);
                    } else {
                      onDismissProposal?.(messageId);
                    }
                  }}
                  data-testid={`cancel-lumine-btn-${messageId}`}
                >
                  Cancel
                </button>
              ) : null}
            </div>
          ) : null}
        </>
      ) : (
        <div
          className={`${lumineCardClass}${isChatSurface ? ` ${chatBodyTextOverrideClass}` : ''}`}
          data-testid={`pc-lumine-markdown-${messageId}`}
        >
          <RichText
            isAIMessage
            hideDictation
            contentType="chat"
            contentId={messageId}
            section="main"
            readMoreHeightFixed
            maxLines={5000}
          >
            {displayedContent}
          </RichText>
        </div>
      )}
      {isChatSurface && branchReview && meta?.proposalStatus === 'preview_ready' &&
      meta.kind === 'lumine_reply' && meta.branchBuildId === branchReview.branchBuildId &&
      diff?.branchSuggestion?.branchBuildId === branchReview.branchBuildId &&
      diff.branchSuggestion.revisionHash ? (
        <div className={voteRowClass}>
          <button type="button" className={previewActionBtnClass}
            onClick={() => branchReview.open(diff.branchSuggestion?.revisionHash)}>
            <Icon icon="code-branch" /> Review suggestion
          </button>
        </div>
      ) : null}
      {movieTake ? (
        <MovieTakeCard
          key={movieTake.takeId}
          buildId={movieTake.buildId}
          takeId={movieTake.takeId}
          surface={surface}
        />
      ) : null}

      {!isBuilding &&
      (meta?.cliMeta?.permittedOutput === 'reply_only' ||
        Boolean(meta?.cliMeta?.shareholderAskRequestId)) ? (
        <div
          data-testid={`shareholder-reply-only-note-${messageId}`}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '1.18rem',
            color: Color.darkGray(),
            marginTop: '0.2rem'
          }}
        >
          <Icon icon="lock" style={{ fontSize: '1.05rem' }} />
          <span>
            Only {ownerUsername || 'the founder'} can apply changes to the main
            project or publish.
          </span>
        </div>
      ) : null}

      {isPendingProposal ? (
        isFounder && onApproveProposal ? (
          <div className={lumineActionRowClass}>
            <button
              type="button"
              className={approvePrimaryBtnClass}
              disabled={actionBusyId === `approve-${messageId}`}
              onClick={() => onApproveProposal(messageId)}
              data-testid={`approve-build-btn-${messageId}`}
            >
              <Icon icon="sparkles" />
              {actionBusyId === `approve-${messageId}`
                ? 'Starting Preview...'
                : meta?.proposalStatus === 'failed'
                  ? 'Retry Preview Build'
                  : 'Approve & Build Preview'}
            </button>
            {onTryOptionB ? (
              <button
                type="button"
                className={secondaryActionBtnClass}
                disabled={actionBusyId === `optb-${messageId}`}
                onClick={() =>
                  onTryOptionB(meta?.sourceMessageId || messageId)
                }
              >
                Try Option B
              </button>
            ) : null}
            {onHandToCli && projectMessage ? (
              <button
                type="button"
                className={secondaryActionBtnClass}
                onClick={() => onHandToCli(projectMessage)}
              >
                <Icon icon="code" />
                Run in CLI
              </button>
            ) : null}
          </div>
        ) : (
          <div>
            <span className={statusChipClass}>
              Waiting for {ownerUsername || 'founder'} to approve
            </span>
          </div>
        )
      ) : null}

      {isFounder && diff?.hasScreenshot && buildId && meta?.artifactVersionId ? (
        <ProjectChannelScreenshot
          key={`${buildId}-${messageId}-${meta.artifactVersionId}`}
          buildId={buildId}
          messageId={messageId}
          artifactVersionId={meta.artifactVersionId}
        />
      ) : null}
      {!isBuilding && buildId && diff?.showId ? (
        <ReplyShow
          key={diff.showId}
          buildId={buildId}
          showId={diff.showId}
          canChoose={isFounder}
          onSend={onReply ? (text) => onReply(text, messageId) : undefined}
        />
      ) : null}
      {hasPreview || (diff && diff.filesChanged > 0) ? (
        <div className={voteRowClass}>
          {publishedState.isPublishedVersion &&
          publishedState.publishedVersionId ? (
            <span
              className={publishedBadgeClass}
              data-testid={`published-badge-${messageId}`}
            >
              <Icon icon="check-circle" />
              Published
            </span>
          ) : null}
          {publishedState.isPublishedVersion && publishedState.liveUrl ? (
            <a
              href={publishedState.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={openLiveBtnClass}
              data-testid={`open-live-btn-${messageId}`}
            >
              <Icon icon="external-link-alt" />
              Open Live
            </a>
          ) : null}
          {hasPreview && meta?.artifactVersionId && onInspectPreview ? (
            <button
              type="button"
              className={previewActionBtnClass}
              onClick={() => onInspectPreview(meta.artifactVersionId!)}
              data-testid={`try-preview-btn-${messageId}`}
            >
              <Icon icon="play" />
              Try Preview
            </button>
          ) : null}
          {diff && diff.filesChanged > 0 && onInspectDiff ? (
            <button
              type="button"
              className={diffChipBtnClass}
              onClick={() => onInspectDiff(messageId, diff.paths)}
              data-testid={`files-changed-btn-${messageId}`}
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

      {hasPreview && onToggleVote ? (
        <div className={voteRowClass}>
          <button
            type="button"
            className={votePillClass}
            data-active={fixedActive ? 'true' : 'false'}
            disabled={actionBusyId === `vote-${messageId}-playtest_fixed`}
            onClick={() => onToggleVote(messageId, 'playtest_fixed')}
          >
            <span aria-hidden="true">👍</span>
            Works great
            {votes.playtest_fixed > 0 ? ` · ${votes.playtest_fixed}` : ''}
          </button>
          <button
            type="button"
            className={votePillClass}
            data-active={bugActive ? 'true' : 'false'}
            disabled={actionBusyId === `vote-${messageId}-playtest_bug`}
            onClick={() => onToggleVote(messageId, 'playtest_bug')}
          >
            <span aria-hidden="true">🐛</span>
            Spot a bug
            {votes.playtest_bug > 0 ? ` · ${votes.playtest_bug}` : ''}
          </button>
        </div>
      ) : null}
    </div>
  );
}
