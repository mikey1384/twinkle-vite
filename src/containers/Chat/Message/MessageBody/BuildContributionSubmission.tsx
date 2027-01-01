import React, { useEffect, useMemo, useState } from 'react';
import { css } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import ReleaseButton from '~/components/Build/ReleaseButton';
import UpdateNoteDialog from '~/components/Build/UpdateNoteDialog';
import ContributionLumineFixPanel, {
  type BuildContributionLumineFix,
  type BuildContributionLumineFixDetails
} from '~/components/Build/ContributionLumineFix';
import SuggestionDecision from '~/components/Build/ProjectChannel/SuggestionDecision';
import useSuggestionCard from '~/components/Build/ProjectChannel/useSuggestionCard';
import type { ProjectChannelMessage } from '~/components/Build/ProjectChannel/types';
import Icon from '~/components/Icon';
import BuildMessageCard, { BuildMessageCardChip } from './BuildMessageCard';
import { Color } from '~/constants/css';
import { timeSince } from '~/helpers/timeStampHelpers';
import { useAppContext, useChatContext } from '~/contexts';
import { getBuildWorkspacePath } from '~/helpers/buildNavigationHelpers';
import {
  canUpdateAppFromBuildContributionSubmission,
  resolveBuildContributionSubmissionPayload
} from '~/helpers/buildContributionSubmissionHelpers';
import useRelease from '~/components/Build/hooks/useRelease';
import RewardSettingsModal from '~/components/Build/Rewards/RewardSettingsModal';
import { startBuildContributionLumineFixRecovery } from '~/helpers/buildContributionLumineFixRecovery';
import { socket } from '~/constants/sockets/api';

type BuildContributionSubmissionStatus =
  | 'open'
  | 'merging'
  | 'merged'
  | 'gone'
  | 'declined';
type ChangedFileStatus = 'added' | 'updated' | 'deleted';

const activeLumineFixStateRequests = new Map<string, Promise<any>>();
const lumineFixReconnectRefreshers = new Set<() => void>();

function refreshLumineFixCardsAfterReconnect() {
  for (const refresh of lumineFixReconnectRefreshers) refresh();
}

function subscribeToLumineFixReconnectRefresh(refresh: () => void) {
  const shouldAttachListeners = lumineFixReconnectRefreshers.size === 0;
  lumineFixReconnectRefreshers.add(refresh);
  if (shouldAttachListeners) {
    socket.on('connect', refreshLumineFixCardsAfterReconnect);
    window.addEventListener('online', refreshLumineFixCardsAfterReconnect);
    window.addEventListener('pageshow', refreshLumineFixCardsAfterReconnect);
  }
  return () => {
    lumineFixReconnectRefreshers.delete(refresh);
    if (lumineFixReconnectRefreshers.size > 0) return;
    socket.off('connect', refreshLumineFixCardsAfterReconnect);
    window.removeEventListener('online', refreshLumineFixCardsAfterReconnect);
    window.removeEventListener('pageshow', refreshLumineFixCardsAfterReconnect);
  };
}

function subscribeToLumineFixVisibleRefresh(refresh: () => void) {
  function handleVisibilityChange() {
    if (document.visibilityState === 'visible') refresh();
  }

  document.addEventListener('visibilitychange', handleVisibilityChange);
  return () => {
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  };
}

function scheduleLumineFixRefresh(refresh: () => void, delayMs: number) {
  const timer = window.setTimeout(refresh, delayMs);
  return () => window.clearTimeout(timer);
}

function loadCanonicalLumineFixStateOnce({
  buildId,
  contributionBuildId,
  loadState
}: {
  buildId: number;
  contributionBuildId: number;
  loadState: (input: {
    buildId: number;
    contributionBuildId: number;
    stateOnly?: boolean;
  }) => Promise<any>;
}) {
  const key = `${buildId}:${contributionBuildId}`;
  const activeRequest = activeLumineFixStateRequests.get(key);
  if (activeRequest) return activeRequest;
  const request = Promise.resolve()
    .then(() => loadState({ buildId, contributionBuildId, stateOnly: true }))
    .finally(() => {
      if (activeLumineFixStateRequests.get(key) === request) {
        activeLumineFixStateRequests.delete(key);
      }
    });
  activeLumineFixStateRequests.set(key, request);
  return request;
}

interface BuildContributionSubmissionPayload {
  rootBuildId?: number;
  branchBuildId?: number;
  contributorUserId?: number;
  ownerUserId?: number;
  title?: string;
  branchLabel?: string;
  branchNumber?: number;
  changedFiles?: Array<{ path?: string; status?: ChangedFileStatus }>;
  diffSummary?: {
    total?: number;
    added?: number;
    updated?: number;
    deleted?: number;
  };
  revisionHash?: string;
  submittedAfterMergeId?: number;
  submissionMergedAt?: number;
  lastCompletedMerge?: { id: number; createdAt: number } | null;
  status?: BuildContributionSubmissionStatus;
  createdAt?: number;
  ownerLastOpenedBranchAt?: number;
  ownerOpenedSubmittedWork?: boolean;
  ownerOpenedLatestWork?: boolean;
  hasNewerWorkSinceSubmission?: boolean;
  // Stamped by the hydrator when this payload was read, so the card can tell
  // it apart from anything this tab cached afterwards.
  eventTimeMs?: number;
  isPublic?: boolean;
  releaseStatus?: {
    hasUnpublishedChanges?: boolean;
  } | null;
  lumineFix?: BuildContributionLumineFix | null;
}

export default function BuildContributionSubmission({
  channelId,
  content,
  messageId,
  submission,
  suggestionCard: suggestionCardFromChat,
  myId,
  sender
}: {
  channelId?: number;
  content: string;
  messageId: number;
  submission?: BuildContributionSubmissionPayload | null;
  // Absent on cards sent before they had Accept.
  suggestionCard?: ProjectChannelMessage['branchSuggestion'];
  myId: number;
  sender: {
    id: number;
    username: string;
    profileTheme?: string | null;
  };
}) {
  const navigate = useNavigate();
  const mergeBuildContribution = useAppContext(
    (v) => v.requestHelpers.mergeBuildContribution
  );
  const replaceMainWithBuildContribution = useAppContext(
    (v) => v.requestHelpers.replaceMainWithBuildContribution
  );
  const loadBuildContributionLumineFix = useAppContext(
    (v) => v.requestHelpers.loadBuildContributionLumineFix
  );
  const sponsorBuildContributionLumineFix = useAppContext(
    (v) => v.requestHelpers.sponsorBuildContributionLumineFix
  );
  const applyBuildContributionLumineFix = useAppContext(
    (v) => v.requestHelpers.applyBuildContributionLumineFix
  );
  const declineBuildOwnerSuggestion = useAppContext(
    (v) => v.requestHelpers.declineBuildOwnerSuggestion
  );
  const onUpdateMessageSettings = useChatContext(
    (v) => v.actions.onUpdateMessageSettings
  );
  const onUpdateBuildContributionSubmissionState = useChatContext(
    (v) => v.actions.onUpdateBuildContributionSubmissionState
  );
  const [detailsShown, setDetailsShown] = useState(false);
  const [rewardsReviewOpen, setRewardsReviewOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState('');
  const [actionError, setActionError] = useState('');
  const [confirmingReplace, setConfirmingReplace] = useState(false);
  const [declined, setDeclined] = useState(false);
  const [lumineFixDetails, setLumineFixDetails] =
    useState<BuildContributionLumineFixDetails | null>(null);
  const [selectedLumineModel, setSelectedLumineModel] = useState('');

  const { card: suggestionCard, refresh: refreshSuggestionCard } =
    useSuggestionCard(suggestionCardFromChat, messageId);
  const rootBuildId = Number(submission?.rootBuildId || 0);
  const branchBuildId = Number(submission?.branchBuildId || 0);
  const cachedSubmissionState = useChatContext((v) =>
    branchBuildId > 0
      ? v.state.buildContributionSubmissionByBranchId?.[branchBuildId]
      : null
  );
  const cachedReleaseState = useChatContext((v) =>
    rootBuildId > 0
      ? v.state.buildContributionReleaseByRootBuildId?.[rootBuildId]
      : null
  );
  const isDeclined = declined || suggestionCard?.status === 'declined';
  const payload = useMemo(
    () =>
      resolveBuildContributionSubmissionPayload({
        submission,
        cachedSubmissionState,
        cachedReleaseState,
        declined: isDeclined
      }),
    [submission, cachedSubmissionState, cachedReleaseState, isDeclined]
  );
  const title = String(payload?.title || 'their project');
  const branchLabel = String(payload?.branchLabel || 'their branch');
  const changedFiles: Array<{ path?: string; status?: ChangedFileStatus }> =
    Array.isArray(payload?.changedFiles) ? payload.changedFiles : [];
  const diffSummary = payload?.diffSummary || {};
  const status: BuildContributionSubmissionStatus =
    (payload?.status as BuildContributionSubmissionStatus) || 'open';
  const sentByMe = Number(sender.id) === Number(myId);
  const isOwner = Number(payload?.ownerUserId || 0) === Number(myId);
  const isContributor =
    Number(payload?.contributorUserId || 0) === Number(myId);
  const lumineFix = payload?.lumineFix || null;
  const lumineFixStatus = lumineFix?.status || null;
  const hasUnresolvedLumineFix =
    (status === 'merging' || status === 'merged') && Boolean(lumineFix);
  const note = String(content || '').trim();
  const acceptState = suggestionCard?.accept?.state;
  // Accept takes the place of Merge, and asks about what it changes.
  const hasDecision = Boolean(
    suggestionCard?.canAccept &&
      (acceptState === 'accepted' ||
        (status === 'open' && suggestionCard.status === 'open'))
  );
  // Answered, or replaced by a newer one. The branch itself may well be open.
  const isSettled = Boolean(
    suggestionCard &&
      (suggestionCard.status !== 'open' || acceptState === 'accepted')
  );
  const canUpdateApp = canUpdateAppFromBuildContributionSubmission({
    isOwner,
    isPublic: payload?.isPublic,
    releaseStatus: payload?.releaseStatus,
    status
  });
  const release = useRelease({
    buildId: rootBuildId,
    enabled: canUpdateApp,
    isPublic: Boolean(payload?.isPublic),
    hasUnpublishedChanges: payload?.releaseStatus?.hasUnpublishedChanges,
    changeKey: JSON.stringify(payload?.releaseStatus || null),
    onPublished: applyCanonicalSubmissionState,
    onReviewProposal: () => setRewardsReviewOpen(true),
    onError: (error) => handleActionError(error, 'Failed to update app')
  });

  useEffect(() => {
    const shouldRecoverMissedOutcome =
      status === 'open' || hasUnresolvedLumineFix;
    if (!shouldRecoverMissedOutcome || !rootBuildId || !branchBuildId) {
      return;
    }
    // Waiting, failed, and stale fixes can also be closed by a branch edit or
    // a manual Main repair outside this chat surface.
    const shouldPoll = Boolean(lumineFixStatus);
    let canceled = false;
    const stopRecovery = startBuildContributionLumineFixRecovery({
      shouldPoll,
      refreshCanonicalState: refreshCanonicalLumineFixState,
      subscribeToReconnect: subscribeToLumineFixReconnectRefresh,
      subscribeToVisible: subscribeToLumineFixVisibleRefresh,
      scheduleRefresh: scheduleLumineFixRefresh
    });
    return () => {
      canceled = true;
      stopRecovery();
    };

    async function refreshCanonicalLumineFixState() {
      if (canceled) return;
      try {
        const result = await loadCanonicalLumineFixStateOnce({
          buildId: rootBuildId,
          contributionBuildId: branchBuildId,
          loadState: loadBuildContributionLumineFix
        });
        if (canceled || !result?.success) return;
        const hasLumineFix = Object.prototype.hasOwnProperty.call(
          result,
          'lumineFix'
        );
        const contribution =
          result.contribution && typeof result.contribution === 'object'
            ? result.contribution
            : null;
        const eventTimeMs = Number(result.eventTimeMs || 0);
        if ((hasLumineFix || contribution) && eventTimeMs > 0) {
          onUpdateBuildContributionSubmissionState({
            branchBuildId,
            rootBuildId,
            contribution,
            lumineFix: result.lumineFix,
            eventTimeMs
          });
        }
      } catch {
        // The socket event is primary. A later poll, entry, visibility,
        // reconnect, or canonical message hydration can retry this read.
      }
    }
    // Context actions and request helpers are stable and intentionally omitted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    acceptState,
    branchBuildId,
    hasUnresolvedLumineFix,
    lumineFixStatus,
    rootBuildId,
    status
  ]);

  if (!rootBuildId || !branchBuildId) {
    return <span>{content}</span>;
  }

  return (
    <BuildMessageCard
      themeName={sender.profileTheme}
      bannerText={
        <>Made updates to {isOwner ? 'your project' : 'this project'}</>
      }
      title={title}
      chips={
        <>
          <BuildMessageCardChip
            icon="code-branch"
            themeName={sender.profileTheme}
          >
            {branchLabel}
          </BuildMessageCardChip>
          {changedFiles.length > 0 ? (
            <BuildMessageCardChip muted>
              {formatDiffSummary(diffSummary, changedFiles.length)}
            </BuildMessageCardChip>
          ) : null}
        </>
      }
      actions={
        <>
          {/* Nothing to open once the branch is gone. The URL would 404, and a
              card offering a dead link reads as a bug rather than as the branch
              having been removed. */}
          {status !== 'gone' ? (
            <GameCTAButton
              variant="neutral"
              size="md"
              icon="external-link-alt"
              onClick={handleOpenBranch}
            >
              Open branch
            </GameCTAButton>
          ) : null}
          {/* Only an open branch can merge. Replace Main also supports a merged
              branch with an unresolved conflict as the owner's explicit
              fallback; a contributor never sees that destructive option. */}
          {isOwner && status === 'merging' && !hasUnresolvedLumineFix ? (
            <GameCTAButton
              variant="orange"
              size="md"
              icon="code-branch"
              onClick={handleOpenMergePanel}
            >
              Finish merge
            </GameCTAButton>
          ) : null}
          {isOwner &&
          acceptState !== 'working' &&
          ((status === 'open' && !isSettled) ||
            (status === 'merged' && hasUnresolvedLumineFix)) ? (
            confirmingReplace ? (
              <>
                <GameCTAButton
                  variant="orange"
                  size="md"
                  icon="exclamation-triangle"
                  loading={actionLoading === 'replace-main'}
                  onClick={handleReplaceMain}
                >
                  Yes, replace Main
                </GameCTAButton>
                <GameCTAButton
                  variant="neutral"
                  size="md"
                  onClick={() => setConfirmingReplace(false)}
                >
                  Cancel
                </GameCTAButton>
              </>
            ) : (
              <>
                {status === 'open' && !suggestionCard?.canAccept ? (
                  <GameCTAButton
                    variant="success"
                    size="md"
                    icon="code-branch"
                    shiny
                    loading={actionLoading === 'merge'}
                    disabled={actionLoading === 'decline'}
                    onClick={handleMerge}
                  >
                    Merge
                  </GameCTAButton>
                ) : null}
                <GameCTAButton
                  variant="orange"
                  size="md"
                  icon="repeat"
                  disabled={actionLoading === 'decline'}
                  onClick={() => setConfirmingReplace(true)}
                >
                  Replace Main
                </GameCTAButton>
                {status === 'open' && !suggestionCard?.canAccept ? (
                  <GameCTAButton
                    variant="neutral"
                    size="md"
                    loading={actionLoading === 'decline'}
                    disabled={actionLoading === 'merge'}
                    onClick={handleDecline}
                  >
                    Decline
                  </GameCTAButton>
                ) : null}
              </>
            )
          ) : null}
          {canUpdateApp ? (
            <ReleaseButton
              release={release}
              shiny
              disabled={Boolean(actionLoading)}
              onClick={() => {
                setActionError('');
                void release.run();
              }}
            />
          ) : null}
          {release.updateDialog ? (
            <UpdateNoteDialog {...release.updateDialog} />
          ) : null}
        </>
      }
    >
      {note ? <div className={noteClass}>{note}</div> : null}

      {hasDecision && suggestionCard ? (
        <SuggestionDecision
          suggestion={suggestionCard}
          project={{ title }}
          messageId={messageId}
          isCreator={isOwner}
          viewerUserId={Number(myId)}
          onRefresh={refreshSuggestionCard}
        />
      ) : null}

      {hasUnresolvedLumineFix ? (
        <ContributionLumineFixPanel
          fix={lumineFix}
          isOwner={isOwner}
          canSponsor={isContributor || isOwner}
          onOpenDetails={handleOpenLumineFix}
          details={lumineFixDetails}
          selectedModel={selectedLumineModel}
          loading={actionLoading}
          onSelectModel={setSelectedLumineModel}
          onSponsor={handleSponsorLumineFix}
          onApply={handleApplyLumineFix}
        />
      ) : null}

      {changedFiles.length > 0 ? (
        <div>
          <button
            className={disclosureClass}
            onClick={() => setDetailsShown((shown) => !shown)}
            type="button"
          >
            <Icon icon={detailsShown ? 'chevron-down' : 'chevron-right'} />
            <span>{detailsShown ? 'Hide changes' : 'See what changed'}</span>
          </button>
          {detailsShown ? (
            <ul className={fileListClass}>
              {changedFiles.map((file) => (
                <li key={String(file?.path || '')}>
                  <span
                    className={fileStatusClass}
                    style={{ background: getFileStatusColor(file?.status) }}
                  >
                    {getFileStatusLabel(file?.status)}
                  </span>
                  <span className={filePathClass}>
                    {String(file?.path || '')}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {status === 'merged' &&
      !hasUnresolvedLumineFix &&
      acceptState !== 'accepted' ? (
        <div className={settledClass}>
          <Icon icon="check" />
          <span>
            {isOwner
              ? 'You merged this into your project.'
              : 'Merged into the project.'}
          </span>
        </div>
      ) : null}

      {status === 'declined' ? (
        <div className={ownerLookClass}>
          <Icon icon="times" />
          <span>
            {isOwner
              ? 'You declined these updates.'
              : 'The owner declined these updates.'}
          </span>
        </div>
      ) : null}

      {status === 'open' &&
      suggestionCard?.status === 'closed' &&
      acceptState !== 'accepted' ? (
        <div className={ownerLookClass}>
          <Icon icon="info-circle" />
          <span>This one is closed. Look for a newer one below.</span>
        </div>
      ) : null}

      {status === 'gone' ? (
        <div className={ownerLookClass}>
          <Icon icon="times-circle" />
          <span>
            This branch is no longer available, so these changes cannot be
            merged.
          </span>
        </div>
      ) : null}

      {status === 'merging' ? (
        <div className={ownerLookClass}>
          <Icon icon="wand-magic-sparkles" />
          <span>
            {isOwner
              ? 'This branch is waiting for its Lumine fix.'
              : 'Lumine will help finish combining these changes.'}
          </span>
        </div>
      ) : null}

      {sentByMe && status !== 'merged' && status !== 'declined' ? (
        <div className={ownerLookClass}>{renderOwnerLookSignal(payload)}</div>
      ) : null}

      {/* The owner's half of the same signal. Merging takes the branch as it
          stands, not the file list frozen above, so when the two have drifted
          apart the owner is told which one the buttons act on. Deliberately not
          a blocker: a branch is a live thing and merging a newer version of it
          is the normal outcome, not an accident to be prevented. */}
      {isOwner &&
      status !== 'merged' &&
      status !== 'gone' &&
      status !== 'declined' &&
      !isSettled &&
      payload?.hasNewerWorkSinceSubmission ? (
        <div className={ownerLookClass}>
          <Icon icon="info-circle" />
          <span>
            {sender.username} has saved more changes since this message.{' '}
            {hasDecision
              ? 'Accept adds the version they sent.'
              : 'Merging takes the branch as it is now.'}
          </span>
        </div>
      ) : null}

      {release.action.notice ? (
        <div className={ownerLookClass} role="status">
          {release.action.notice}
        </div>
      ) : null}
      {actionError || release.error ? (
        <div className={errorClass} role="alert">
          {actionError || release.error}
        </div>
      ) : null}

      {confirmingReplace ? (
        <div className={confirmCopyClass}>
          Replace everything in <strong>{title}</strong> with this branch?
        </div>
      ) : null}
      {rewardsReviewOpen ? (
        <RewardSettingsModal
          buildId={rootBuildId}
          onSaveCode={async () => true}
          onPublish={() => {
            setRewardsReviewOpen(false);
            void release.run();
          }}
          onAccepted={() => {
            setRewardsReviewOpen(false);
            release.rewardStatus.refresh();
          }}
          onClose={() => {
            setRewardsReviewOpen(false);
            release.rewardStatus.refresh();
          }}
        />
      ) : null}
    </BuildMessageCard>
  );

  function handleOpenBranch() {
    // Built by the shared helper, never by hand: the client route is
    // `/build/:buildId/:branchNumber`, while the API's branch route is
    // `/:buildId/branches/:branchNumber`, and hand-writing the link here once
    // borrowed the API shape and sent the owner to a path that matches no route.
    // The helper also already falls back to the branch build's own page when the
    // payload predates branch numbering.
    navigate(
      getBuildWorkspacePath({
        id: branchBuildId,
        contributionRootBuildId: rootBuildId,
        contributionBranchNumber: payload?.branchNumber
      })
    );
  }

  function handleOpenMergePanel() {
    navigate(`/build/${rootBuildId}`, {
      state: {
        openVersionsPanel: true,
        contributionBuildId: branchBuildId
      }
    });
  }

  async function handleMerge() {
    if (actionLoading || release.publishing) return;
    setActionLoading('merge');
    setActionError('');
    try {
      // No filePaths: Merge here means the whole submitted branch. The card's
      // file list is a display summary capped at 60 entries, so sending it as
      // the selection would silently drop the rest of a large branch's work.
      // The server defaults to every changed file when the field is absent.
      const result = await mergeBuildContribution({
        buildId: rootBuildId,
        contributionBuildId: branchBuildId
      });
      if (!result?.success) {
        setActionError(result?.error || 'Failed to merge branch');
        return;
      }
      applyCanonicalSubmissionState(result);
    } catch (error: any) {
      handleActionError(error, 'Failed to merge branch');
    } finally {
      setActionLoading('');
    }
  }

  // Passing on these updates answers this card only: it settles as declined
  // for both sides and leaves the owner's suggestions. The branch stays open,
  // so the teammate can keep working and send it again as a new card.
  async function handleDecline() {
    if (actionLoading || release.publishing) return;
    setActionLoading('decline');
    setActionError('');
    try {
      const result = await declineBuildOwnerSuggestion({
        buildId: rootBuildId,
        contributionBuildId: branchBuildId,
        suggestionMessageId: messageId
      });
      if (!result?.success) {
        setActionError(result?.error || 'Failed to decline');
        return;
      }
      setDeclined(true);
      // keep it declined in the chat store too, so a remount (channel switch)
      // before a reload doesn't bring the buttons back
      if (channelId && submission) {
        onUpdateMessageSettings({
          channelId,
          messageId,
          settings: {
            buildContributionSubmission: {
              ...submission,
              status: 'declined',
              declinedAt: result?.declinedAt || Math.floor(Date.now() / 1000)
            }
          }
        });
      }
    } catch (error: any) {
      setActionError(
        error?.response?.data?.error || error?.message || 'Failed to decline'
      );
    } finally {
      setActionLoading('');
    }
  }

  async function handleReplaceMain() {
    if (actionLoading || release.publishing) return;
    setActionLoading('replace-main');
    setActionError('');
    setConfirmingReplace(false);
    try {
      const result = await replaceMainWithBuildContribution({
        buildId: rootBuildId,
        contributionBuildId: branchBuildId
      });
      if (!result?.success) {
        setActionError(result?.error || 'Failed to replace Main');
        return;
      }
      applyCanonicalSubmissionState(result);
    } catch (error: any) {
      handleActionError(error, 'Failed to replace Main');
    } finally {
      setActionLoading('');
    }
  }

  async function handleOpenLumineFix() {
    if (actionLoading || release.publishing) return;
    setActionLoading('load-lumine-fix');
    setActionError('');
    try {
      const result = await loadBuildContributionLumineFix({
        buildId: rootBuildId,
        contributionBuildId: branchBuildId
      });
      if (!result?.success) {
        setActionError(result?.error || 'Failed to load the Lumine fix.');
        return;
      }
      applyCanonicalSubmissionState(result);
      const details = result as BuildContributionLumineFixDetails & {
        lumineFix?: unknown;
      };
      setLumineFixDetails(details);
      const modelOptions = Array.isArray(details.modelOptions)
        ? details.modelOptions
        : [];
      const preferredModel = String(details.modelSelection?.model || '');
      setSelectedLumineModel(
        modelOptions.some((option) => option.model === preferredModel)
          ? preferredModel
          : modelOptions[0]?.model || ''
      );
    } catch (error: any) {
      handleActionError(error, 'Failed to load the Lumine fix.');
    } finally {
      setActionLoading('');
    }
  }

  async function handleSponsorLumineFix() {
    if (actionLoading || !selectedLumineModel) return;
    const modelOptions = lumineFixDetails?.modelOptions || [];
    const selectedOption = modelOptions.find(
      (option) => option.model === selectedLumineModel
    );
    if (!selectedOption) {
      setActionError('Choose a Lumine model before sponsoring this fix.');
      return;
    }
    setActionLoading('sponsor-lumine-fix');
    setActionError('');
    try {
      const result = await sponsorBuildContributionLumineFix({
        buildId: rootBuildId,
        contributionBuildId: branchBuildId,
        model: selectedOption.model,
        reasoningEffort: selectedOption.defaultReasoningEffort
      });
      if (!result?.success) {
        setActionError(result?.error || 'Failed to sponsor the Lumine fix.');
        return;
      }
      applyCanonicalSubmissionState(result);
      setLumineFixDetails(null);
    } catch (error: any) {
      handleActionError(error, 'Failed to sponsor the Lumine fix.');
    } finally {
      setActionLoading('');
    }
  }

  async function handleApplyLumineFix() {
    if (actionLoading || release.publishing) return;
    setActionLoading('apply-lumine-fix');
    setActionError('');
    try {
      const result = await applyBuildContributionLumineFix({
        buildId: rootBuildId,
        contributionBuildId: branchBuildId
      });
      if (!result?.success) {
        setActionError(result?.error || 'Failed to apply the Lumine fix.');
        return;
      }
      applyCanonicalSubmissionState(result);
      setLumineFixDetails(null);
    } catch (error: any) {
      handleActionError(error, 'Failed to apply the Lumine fix.');
    } finally {
      setActionLoading('');
    }
  }

  // Only the server's returned branch and root rows can move card or release
  // state. A request completing by itself proves neither merge nor publish.
  function applyCanonicalSubmissionState(result: any) {
    const contribution = result?.contribution || null;
    const build = result?.build || null;
    const hasLumineFix = Object.prototype.hasOwnProperty.call(
      result || {},
      'lumineFix'
    );
    const eventTimeMs = Number(result?.eventTimeMs || 0);
    if ((!contribution && !build && !hasLumineFix) || !eventTimeMs) return;
    onUpdateBuildContributionSubmissionState({
      branchBuildId,
      rootBuildId: Number(build?.id || rootBuildId),
      build,
      contribution,
      ...(hasLumineFix ? { lumineFix: result.lumineFix } : {}),
      eventTimeMs
    });
  }

  function handleActionError(error: any, fallbackMessage: string) {
    const responseData = error?.responseData || error?.response?.data || {};
    applyCanonicalSubmissionState(responseData);
    const code = String(responseData?.code || '');
    if (code === 'build_contribution_root_drifted') {
      setActionError(
        'Main moved on since this branch was made. Open the project to update and merge it.'
      );
      handleOpenMergePanel();
      return;
    }
    setActionError(responseData?.error || error?.message || fallbackMessage);
  }
}

// The sender's half of the card: did the owner actually look at the work, as
// opposed to the message being delivered. Hash-based, so updating from Main
// does not read as "they looked again".
function renderOwnerLookSignal(payload: BuildContributionSubmissionPayload) {
  const ownerLastOpenedBranchAt = Number(payload?.ownerLastOpenedBranchAt || 0);
  if (!ownerLastOpenedBranchAt) {
    return (
      <>
        <Icon icon="eye-slash" />
        <span>The owner hasn&apos;t opened your branch yet.</span>
      </>
    );
  }
  if (payload?.hasNewerWorkSinceSubmission && !payload?.ownerOpenedLatestWork) {
    return (
      <>
        <Icon icon="eye" />
        <span>
          The owner opened your branch {timeSince(ownerLastOpenedBranchAt)}, but
          you have saved changes since then.
        </span>
      </>
    );
  }
  if (payload?.ownerOpenedSubmittedWork || payload?.ownerOpenedLatestWork) {
    return (
      <>
        <Icon icon="eye" />
        <span>
          The owner opened your branch {timeSince(ownerLastOpenedBranchAt)}.
        </span>
      </>
    );
  }
  return (
    <>
      <Icon icon="eye-slash" />
      <span>
        The owner last opened your branch {timeSince(ownerLastOpenedBranchAt)},
        before these changes.
      </span>
    </>
  );
}

function formatDiffSummary(
  diffSummary: BuildContributionSubmissionPayload['diffSummary'],
  fallbackTotal: number
) {
  const total = Number(diffSummary?.total || fallbackTotal || 0);
  const parts = [
    Number(diffSummary?.added || 0) > 0 ? `${diffSummary?.added} added` : '',
    Number(diffSummary?.updated || 0) > 0
      ? `${diffSummary?.updated} updated`
      : '',
    Number(diffSummary?.deleted || 0) > 0
      ? `${diffSummary?.deleted} deleted`
      : ''
  ].filter(Boolean);
  if (parts.length === 0) {
    return `${total} file${total === 1 ? '' : 's'} changed`;
  }
  return parts.join(', ');
}

function getFileStatusLabel(status?: ChangedFileStatus) {
  if (status === 'added') return 'new';
  if (status === 'deleted') return 'del';
  return 'mod';
}

function getFileStatusColor(status?: ChangedFileStatus) {
  if (status === 'added') return Color.green();
  if (status === 'deleted') return Color.rose();
  return Color.darkGray();
}

const noteClass = css`
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  background: #f8fafc;
  padding: 0.7rem 0.9rem;
  color: ${Color.black()};
  line-height: 1.45;
  white-space: pre-wrap;
  font-size: 1.3rem;
`;

const disclosureClass = css`
  display: flex;
  align-items: center;
  gap: 0.4rem;
  background: none;
  border: none;
  padding: 0;
  cursor: pointer;
  color: ${Color.logoBlue()};
  font-size: 1.1rem;
  font-weight: 800;
  &:hover {
    text-decoration: underline;
  }
`;

const fileListClass = css`
  margin: 0.6rem 0 0 0;
  padding: 0.5rem 0.6rem;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  max-height: 16rem;
  overflow-y: auto;
  background: ${Color.highlightGray()};
  border-radius: 8px;
  > li {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    font-size: 1.1rem;
  }
`;

const fileStatusClass = css`
  font-family: 'Roboto Mono', monospace;
  font-size: 1.1rem;
  font-weight: 800;
  color: #fff;
  border-radius: 5px;
  padding: 0.1rem 0.4rem;
  flex-shrink: 0;
  text-transform: uppercase;
`;

const filePathClass = css`
  font-family: 'Roboto Mono', monospace;
  font-size: 1.1rem;
  color: ${Color.black()};
  word-break: break-all;
`;

const settledClass = css`
  display: flex;
  align-items: center;
  gap: 0.45rem;
  color: ${Color.green()};
  font-size: 1.2rem;
  font-weight: 800;
`;

// Both sides' status line: the sender's "have they looked at it yet" and the
// owner's "the branch has moved since this". flex-start rather than center
// because either one can wrap to two lines on a phone, and a centred icon next
// to two lines of text sits in the middle of the block.
const ownerLookClass = css`
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  color: ${Color.darkerGray()};
  font-size: 1.1rem;
  font-weight: 700;
  line-height: 1.4;
`;

const errorClass = css`
  color: ${Color.rose()};
  font-size: 1.1rem;
  font-weight: 700;
  line-height: 1.4;
`;

const confirmCopyClass = css`
  color: ${Color.black()};
  font-size: 1.2rem;
  font-weight: 700;
`;
