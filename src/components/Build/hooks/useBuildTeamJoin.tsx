import React, { useEffect, useRef, useState } from 'react';
import { useAppContext, useBuildContext, useKeyContext } from '~/contexts';
import CollaborationRequestModal from '~/components/Modals/BuildCollaborationRequestModal';
import { getErrorMessage } from '~/helpers/errorMessageHelpers';
import { useCollaborationDirectMessageUpdater } from '~/helpers/hooks/useCollaborationDirectMessageUpdater';
import { useContributionInviteStatusUpdater } from '~/helpers/hooks/useContributionInviteStatusUpdater';
import {
  getBuildTeamAction,
  confirmedTeamJoin
} from '~/helpers/buildProjectHelpers';
import type { BuildSummary } from '~/helpers/buildSummaryHelpers';
import {
  useEnsureBuildViewerCollaborationRequest,
  viewerRequestPatch
} from './useEnsureBuildViewerCollaborationRequest';

export function useBuildTeamJoin({
  build,
  enabled,
  navigate,
  compact = false
}: {
  build: BuildSummary | null;
  enabled: boolean;
  navigate: (url: string, options?: Record<string, any>) => void;
  compact?: boolean;
}) {
  const buildId = Number(build?.id || 0);
  const ownerId = Number(build?.userId || 0);
  const viewerId = Number(useKeyContext((v) => v.myState.userId) || 0);
  const signIn = useAppContext((v) => v.user.actions.onOpenSigninModal);
  const load = useAppContext(
    (v) => v.requestHelpers.loadMyBuildCollaborationRequest
  );
  const create = useAppContext(
    (v) => v.requestHelpers.createBuildCollaborationRequest
  );
  const cancel = useAppContext(
    (v) => v.requestHelpers.cancelBuildCollaborationRequest
  );
  const accept = useAppContext(
    (v) => v.requestHelpers.acceptBuildContributorInvite
  );
  const decline = useAppContext(
    (v) => v.requestHelpers.declineBuildContributorInvite
  );
  const patch = useBuildContext((v) => v.actions.onPatchBuildSummary);
  const updateInvite = useContributionInviteStatusUpdater();
  const updateDirectMessage = useCollaborationDirectMessageUpdater();
  const [shown, setShown] = useState(false);
  const [teamMembership, setTeamMembership] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const inFlight = useRef<symbol | null>(null);
  const action = getBuildTeamAction(build, viewerId, compact);
  const { request, status, canJoin } = action;
  useEnsureBuildViewerCollaborationRequest({
    buildId,
    enabled,
    isOwner: ownerId === viewerId,
    loaded: Boolean(build?.viewerCollaborationRequestLoaded),
    loading: Boolean(build?.viewerCollaborationRequestLoading),
    viewerStateUserId: build?.viewerStateUserId,
    userId: viewerId
  });
  useEffect(() => {
    setShown(false);
    setTeamMembership(false);
    setBusy(false);
    setMessage('');
    setError('');
    return () => {
      inFlight.current = null;
    };
  }, [buildId, ownerId, viewerId, enabled]);

  function workspace() {
    setShown(false);
    navigate('/build/' + buildId, { state: { openVersionsPanel: true } });
  }

  async function run(
    intent: 'refresh' | 'ask' | 'join' | 'cancel' | 'accept' | 'decline'
  ) {
    if (
      !enabled ||
      !buildId ||
      !viewerId ||
      inFlight.current ||
      (unavailable && intent !== 'refresh' && shown)
    )
      return;
    const token = Symbol();
    inFlight.current = token;
    setBusy(true);
    setUnavailable(false);
    setError('');
    const started = Date.now();
    const inviteId = Number(request?.inviteId);
    function apply(result: any) {
      if (inFlight.current !== token) return;
      patch({ buildId, patch: viewerRequestPatch(result, viewerId, started) });
    }
    async function refresh() {
      const response = await load(buildId);
      if (inFlight.current !== token) return;
      if (
        !response ||
        typeof response.hasActiveContributionInvite !== 'boolean' ||
        !ownerId
      ) {
        throw new Error('Please reload the project and try again.');
      }
      setTeamMembership(response.teamMembership === true);
      apply(response);
    }
    try {
      let result;
      switch (intent) {
        case 'refresh':
          await refresh();
          return;
        case 'join':
          result = await create({
            buildId,
            expectedViewerId: viewerId,
            joinMode: 'open_team',
            expectedOwnerUserId: ownerId
          });
          if (!confirmedTeamJoin(result))
            throw new Error(
              'Could not confirm membership. Please check again.'
            );
          break;
        case 'ask':
          result = await create({
            buildId,
            expectedViewerId: viewerId,
            joinMode: 'invite_only',
            expectedOwnerUserId: ownerId,
            message
          });
          break;
        case 'cancel':
          if (!request?.id) return;
          result = await cancel({ buildId, requestId: request.id });
          break;
        case 'accept':
        case 'decline':
          if (!inviteId) throw new Error('Please check this invitation again.');
          result = await (intent === 'accept' ? accept : decline)({
            buildId,
            expectedViewerId: viewerId,
            inviteId
          });
          break;
      }
      if (inFlight.current !== token) return;
      if (!result?.success)
        throw new Error('Could not confirm this change. Please try again.');
      if (intent === 'accept' || intent === 'decline') {
        updateInvite({
          invite: result.invite,
          inviteId,
          eventTimeMs: result.eventTimeMs,
          status: intent === 'accept' ? 'accepted' : 'declined'
        });
      }
      if (result.directMessage)
        updateDirectMessage({ directMessage: result.directMessage });
      apply(result);
      setMessage('');
      if (
        (intent === 'join' || intent === 'accept') &&
        result.hasActiveContributionInvite
      )
        workspace();
    } catch (err: any) {
      if (inFlight.current !== token) return;
      setShown(true);
      setError(
        getErrorMessage(
          err,
          'Could not update team membership. Please try again.'
        )
      );
      if (intent === 'refresh') {
        setUnavailable(true);
      } else {
        try {
          await refresh();
        } catch {
          if (inFlight.current === token) setUnavailable(true);
        }
      }
    } finally {
      if (inFlight.current === token) {
        inFlight.current = null;
        setBusy(false);
      }
    }
  }
  function open(event?: React.MouseEvent) {
    event?.preventDefault();
    event?.stopPropagation();
    if (!enabled || busy) return;
    if (!viewerId) return signIn();
    if (status === 'accepted') return workspace();
    if (status === 'invited') return void run('accept');
    setShown(true);
    void run('refresh');
  }
  return {
    ...action,
    busy,
    open,
    modal:
      enabled && shown ? (
        <CollaborationRequestModal
          buildId={buildId}
          error={error}
          loading={busy}
          unavailable={unavailable}
          message={status === 'pending' ? request?.message || '' : message}
          request={request}
          canJoin={canJoin}
          teamMembership={teamMembership}
          accepted={status === 'accepted'}
          onAcceptInvite={() => void run('accept')}
          onCancelRequest={() => void run('cancel')}
          onClose={() => setShown(false)}
          onDeclineInvite={() => void run('decline')}
          onMessageChange={setMessage}
          onOpenWorkspace={workspace}
          onSubmitRequest={() => void run(canJoin ? 'join' : 'ask')}
        />
      ) : null
  };
}
