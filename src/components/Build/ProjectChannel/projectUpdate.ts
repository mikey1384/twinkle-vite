import type { RewardSettings } from '../Rewards/types';
import type { ProjectChannelState } from './types';

// The project's owner, or the CEO they chose, looking at Main of an app that
// is already live. Going public for the first time stays in Studio, where the
// app gets its picture and settings.
export function canUpdateFromChat(
  state: ProjectChannelState,
  subchannelId = 0
) {
  return Boolean(
    state.build.id > 0 &&
      state.build.isPublic &&
      state.build.projectKind !== 'movie' &&
      state.link &&
      !state.activeBranch &&
      !subchannelId &&
      (state.permissions.isFounder || state.permissions.isCeo)
  );
}

// The saved version against the live one. Either answer can be the newer of
// the two: the room hears about a publish by socket, the settings by reading.
export function hasUnpublishedVersion(
  settings: RewardSettings | null,
  publishedArtifactVersionId: number
) {
  const saved = Number(settings?.sourceVersionId || 0);
  return Boolean(
    settings &&
      saved > 0 &&
      settings.state !== 'published' &&
      saved !== Number(publishedArtifactVersionId || 0)
  );
}

export function projectUpdateCopy({
  approvalRequested,
  label
}: {
  approvalRequested: boolean;
  label: string;
}) {
  if (approvalRequested) {
    return {
      title: 'Waiting for approval',
      description: 'The current version stays live until then.'
    };
  }
  if (label === 'Review changes' || label === 'Review feedback') {
    return {
      title: 'The reviewer answered',
      description: 'Have a look before this update goes live.'
    };
  }
  return {
    title: 'Update ready',
    description: 'The draft has changes players can’t see yet.'
  };
}
