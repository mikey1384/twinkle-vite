import React, { useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import ConfirmModal from '~/components/Modals/ConfirmModal';
import { useAppContext, useKeyContext } from '~/contexts';
import { useToast } from '~/contexts/Toast';
import { isAccountChangedError } from '~/helpers/authTokenIdentity';
import {
  joinTeamChatCopy,
  leaveTeamChatCopy,
  type TeamAction,
  type TeamConfirmation
} from '~/helpers/teamMembership';

interface Decision {
  team: TeamConfirmation;
  resolve: (accepted: boolean) => void;
}

export function useChatMembership() {
  const viewerId = Number(useKeyContext((v) => v.myState.userId));
  const join = useAppContext((v) => v.requestHelpers.acceptInvitation);
  const leave = useAppContext((v) => v.requestHelpers.leaveChannel);
  const showToast = useToast();
  const { key } = useLocation();
  const [decision, setDecision] = useState<Decision | null>(null);
  const active = useRef<{ pending?: Decision } | null>(null);

  useLayoutEffect(() => {
    const scope: { pending?: Decision } = {};
    active.current = scope;
    setDecision(null);
    return () => {
      active.current = null;
      scope.pending?.resolve(false);
    };
  }, [key, viewerId]);

  const joining = decision?.team.action === 'join';
  return {
    acceptInvitation: (id: number, inlineError = false) =>
      change('join', id, undefined, inlineError),
    leaveChannel: (id: number, teamBuildId?: number) =>
      change('leave', id, teamBuildId, !teamBuildId),
    membershipModal: decision && (
      <ConfirmModal
        title={
          joining
            ? `Join the team for ${decision.team.title}?`
            : `Leave the team for ${decision.team.title}?`
        }
        description={joining ? joinTeamChatCopy : leaveTeamChatCopy}
        confirmButtonLabel={joining ? 'Join team' : 'Leave team'}
        confirmButtonColor={joining ? 'logoBlue' : 'red'}
        onHide={() => decide(false)}
        onConfirm={() => decide(true)}
      />
    )
  };

  function decide(accepted: boolean) {
    const scope = active.current;
    if (!scope || !decision || scope.pending !== decision) return;
    scope.pending = undefined;
    setDecision(null);
    decision.resolve(accepted);
  }

  async function change(
    action: TeamAction,
    channelId: number,
    teamBuildId: number | undefined,
    inlineError: boolean
  ) {
    const scope = active.current;
    if (!scope || !viewerId || scope.pending) return null;
    const send = action === 'join' ? join : leave;
    try {
      const result = await send(
        channelId,
        viewerId,
        (team: TeamConfirmation) =>
          new Promise<boolean>((resolve) => {
            if (scope !== active.current || scope.pending)
              return resolve(false);
            scope.pending = { team, resolve };
            setDecision(scope.pending);
          }),
        teamBuildId
      );
      if (scope !== active.current || !result) return null;
      if (
        action === 'join'
          ? result.channel?.id !== channelId
          : result.success !== true
      ) {
        throw new Error('Unexpected membership response');
      }
      return result;
    } catch (error: any) {
      if (scope !== active.current || isAccountChangedError(error)) return null;
      // Invitation cards and the transfer-and-leave dialog already have
      // inline error/retry controls.
      if (inlineError) throw error;
      showToast({
        message:
          error?.status >= 400 && error.status < 500 && error.message
            ? error.message
            : 'Couldn’t update membership. Please try again.'
      });
      return null;
    }
  }
}
