export type TeamAction = 'join' | 'leave';

export interface TeamConfirmation {
  action: TeamAction;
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
  confirm,
  assertStillBound
}: {
  action: TeamAction;
  channelId: number;
  viewerId?: number;
  teamBuildId?: number;
  send: (fields?: TeamFields) => Promise<T>;
  confirm?: ConfirmTeam;
  assertStillBound: () => void;
}): Promise<T | null> {
  try {
    const result = await send();
    assertStillBound();
    return result;
  } catch (error: any) {
    assertStillBound();
    const { status, data } = error?.response || {};
    if (status !== 409 || data?.code !== 'team_confirmation_required')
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
