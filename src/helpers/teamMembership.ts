export type TeamAction = 'join' | 'leave';

export interface TeamConfirmation {
  // 'ask': a teammate's card, so the owner decides
  action: TeamAction | 'ask';
  channelId: number;
  viewerId: number;
  ownerId: number;
  buildId: number;
  title: string;
}

export type ConfirmTeam = (team: TeamConfirmation) => Promise<boolean>;

interface TeamFields {
  teamAction: TeamAction;
  teamBuildId: number;
  teamOwnerId: number;
  teamViewerId: number;
}

export const joinTeamChatCopy =
  'You’ll join Team Chat, see earlier messages and project code, and get your own branch. The owner reviews your changes.';

export const askTeamCopy =
  'A teammate invited you, so the project owner decides. If they accept, you’ll join the team and its chat.';

export const askTeamSentCopy =
  'Request sent. You’ll join when the project owner accepts.';

export const leaveTeamChatCopy =
  'You’ll leave Team Chat and lose access to the team’s code and activity. Your branches will transfer to the project owner.';

// Only a fresh server challenge can connect a group action to a project.
// A background restore has no confirmation UI and must never join the team.
export async function changeChatMembership<T>({
  action,
  channelId,
  viewerId,
  teamBuildId,
  send,
  ask,
  confirm,
  assertStillBound
}: {
  action: TeamAction;
  channelId: number;
  viewerId?: number;
  teamBuildId?: number;
  send: (fields?: TeamFields) => Promise<T>;
  // Sends the owner a join request.
  ask?: (team: TeamConfirmation) => Promise<unknown>;
  confirm?: ConfirmTeam;
  assertStillBound: () => void;
}): Promise<T | { teamRequested: true } | null> {
  try {
    const result = await send();
    assertStillBound();
    return result;
  } catch (error: any) {
    assertStillBound();
    const { status, data } = error?.response || {};
    const asking =
      action === 'join' && !!ask && data?.code === 'team_approval_required';
    if (
      status !== 409 ||
      (data?.code !== 'team_confirmation_required' && !asking)
    )
      throw error;
    if (!confirm) return null;
    const team = data.team;
    if (
      !team ||
      team.action !== action ||
      team.channelId !== channelId ||
      team.viewerId !== viewerId ||
      team.ownerId === viewerId ||
      (teamBuildId !== undefined && team.buildId !== teamBuildId) ||
      ![viewerId, channelId, team.ownerId, team.buildId].every(
        (id) => Number.isSafeInteger(id) && id > 0
      ) ||
      typeof team.title !== 'string' ||
      !team.title.trim()
    )
      throw new Error('Team settings changed. Please refresh.');
    if (asking) {
      if (!(await confirm({ ...team, action: 'ask' }))) return null;
      assertStillBound();
      await ask(team);
      assertStillBound();
      return { teamRequested: true };
    }
    const fields = {
      teamAction: action,
      teamBuildId: team.buildId,
      teamOwnerId: team.ownerId,
      teamViewerId: team.viewerId
    };
    if (!(await confirm(team))) return null;
    assertStillBound();
    const result = await send(fields);
    assertStillBound();
    return result;
  }
}
