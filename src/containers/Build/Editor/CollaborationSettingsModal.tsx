import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Modal from '~/components/Modal';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import { useAppContext } from '~/contexts';
import { Color } from '~/constants/css';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import { LoadTeamError } from './AppPeopleRow';
import BuildCeoCard from './BuildCeoCard';
import ContributorInvitePicker from './ContributorInvitePicker';
import type { BuildCeo } from '~/helpers/buildCeo';
import {
  normalizeBuildCollaborationMode,
  teamJoinPolicy,
  type TeamJoinPolicy,
  type BuildContributionAccess,
  type BuildCollaborationMode
} from '~/helpers/buildProjectHelpers';

type BuildLumineChatVisibility = 'private' | 'collaborators';

interface BuildLike {
  id: number;
  projectChannelSummary?: { teamMembership?: boolean } | null;
  isPublic?: boolean;
  publishedArtifactVersionId?: number | null;
  collaborationMode?: BuildCollaborationMode | 'contribution';
  contributionAccess?: BuildContributionAccess;
  lumineChatVisibility?: BuildLumineChatVisibility | 'public';
  lumineFixReviewRequired?: boolean | number;
  ceo?: BuildCeo | null;
}

interface BuildContributorInvite {
  userId: number;
  username?: string | null;
  profilePicUrl?: string | null;
  acceptedAt?: number | null;
}

interface CollaborationSettingsModalProps {
  build: BuildLike;
  canShowLumineChatVisibilitySetting: boolean;
  onBuildPatch: (patch: Record<string, any>, onlyForBuildId?: number) => void;
  onHide: () => void;
}

const bodyClass = css`
  display: flex;
  flex-direction: column;
  gap: 1rem;
`;

const introClass = css`
  font-size: 1.15rem;
  line-height: 1.5;
  color: ${Color.darkGray()};
`;

const sectionClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
`;

const sectionTitleClass = css`
  font-size: 1.1rem;
  font-weight: 900;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: ${Color.darkGray()};
`;

const optionGridClass = css`
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.7rem;
`;

const optionButtonClass = css`
  min-height: 44px;
  width: 100%;
  border: 1px solid var(--ui-border);
  border-radius: 8px;
  background: #fff;
  color: var(--chat-text);
  padding: 0.8rem 0.9rem;
  display: flex;
  align-items: flex-start;
  gap: 0.7rem;
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease,
    transform 0.15s ease;
  &:hover:not(:disabled) {
    border-color: var(--collaboration-accent-border);
    background: var(--collaboration-accent-hover-bg);
    transform: translateY(-1px);
  }
  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
  &.selected {
    border-color: var(--collaboration-accent);
    background: var(--collaboration-accent-bg);
  }
`;

const optionIconClass = css`
  width: 2rem;
  height: 2rem;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--collaboration-accent-bg);
  color: var(--collaboration-accent);
  flex: 0 0 auto;
`;

const optionContentClass = css`
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
`;

const optionTitleClass = css`
  font-weight: 900;
  font-size: 1.1rem;
`;

const optionDescriptionClass = css`
  color: var(--chat-text);
  opacity: 0.68;
  font-size: 1.1rem;
  line-height: 1.35;
`;

const inviteCardClass = css`
  border: 1px solid var(--ui-border);
  border-radius: 8px;
  background: #fff;
  padding: 0.9rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
`;

const rowClass = css`
  display: flex;
  align-items: center;
  gap: 0.7rem;
  flex-wrap: wrap;
`;

const mutedTextClass = css`
  color: var(--chat-text);
  opacity: 0.68;
  font-size: 1.1rem;
  font-weight: 700;
`;

const errorClass = css`
  color: #be123c;
  font-weight: 800;
  font-size: 1.1rem;
`;

interface Choice<T> {
  value: T;
  icon: string;
  title: string;
  description: string;
}

function SettingsChoices<T extends string>({
  title,
  options,
  value,
  onChange,
  disabled,
  disabledValue
}: {
  title: string;
  options: Choice<T>[];
  disabled: boolean;
  disabledValue?: T;
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div className={sectionClass}>
      <div className={sectionTitleClass}>{title}</div>
      <div className={optionGridClass}>
        {options.map((option) => (
          <button
            key={option.value}
            disabled={disabled || disabledValue === option.value}
            type="button"
            className={`${optionButtonClass}${value === option.value ? ' selected' : ''}`}
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
          >
            <span className={optionIconClass}>
              <Icon icon={option.icon} />
            </span>
            <span className={optionContentClass}>
              <span className={optionTitleClass}>{option.title}</span>
              <span className={optionDescriptionClass}>
                {option.description}
              </span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

const teamOptions: Choice<TeamJoinPolicy>[] = [
  {
    value: 'invite_only',
    icon: 'lock',
    title: 'I approve',
    description: 'Invite people or approve their requests.'
  },
  {
    value: 'open_team',
    icon: 'users',
    title: 'Anyone can join',
    description: 'Members can join a published project without asking.'
  }
];

const modeOptions: Choice<BuildCollaborationMode>[] = [
  {
    value: 'private',
    icon: 'lock',
    title: 'No public forks',
    description: 'Players can’t use Fork to copy your published app.'
  },
  {
    value: 'open_source',
    icon: 'globe',
    title: 'Open source',
    description: 'Anyone can fork the published version.'
  }
];

const lumineChatVisibilityOptions: Choice<BuildLumineChatVisibility>[] = [
  {
    value: 'private',
    icon: 'lock',
    title: 'Nobody',
    description: 'Only you can see your Lumine chat history.'
  },
  {
    value: 'collaborators',
    icon: 'users',
    title: 'Team',
    description: 'Team members can see the chat history.'
  }
];

export default function CollaborationSettingsModal({
  build,
  canShowLumineChatVisibilitySetting,
  onBuildPatch,
  onHide
}: CollaborationSettingsModalProps) {
  const updateBuildCollaboration = useAppContext(
    (v) => v.requestHelpers.updateBuildCollaboration
  );
  const updateBuildLumineChatVisibility = useAppContext(
    (v) => v.requestHelpers.updateBuildLumineChatVisibility
  );
  const loadBuildContributors = useAppContext(
    (v) => v.requestHelpers.loadBuildContributors
  );
  const revokeBuildContributor = useAppContext(
    (v) => v.requestHelpers.revokeBuildContributor
  );
  const accentRole = useRoleColor('itemSelected', {
    fallback: 'logoBlue'
  });

  const savedJoinPolicy = teamJoinPolicy(build.contributionAccess);
  const [joinPolicy, setJoinPolicy] = useState(savedJoinPolicy);
  useEffect(() => setJoinPolicy(savedJoinPolicy), [build.id, savedJoinPolicy]);
  const [collaborationMode, setCollaborationMode] =
    useState<BuildCollaborationMode>(
      normalizeBuildCollaborationMode(build.collaborationMode)
    );
  const [lumineChatVisibility, setLumineChatVisibility] =
    useState<BuildLumineChatVisibility>(
      normalizeLumineChatVisibility(build.lumineChatVisibility)
    );
  const [lumineFixReviewRequired, setLumineFixReviewRequired] = useState(
    Number(build.lumineFixReviewRequired || 0) === 1
  );
  const [contributors, setContributors] = useState<BuildContributorInvite[]>(
    []
  );
  const [contributorsBuildId, setContributorsBuildId] = useState(0);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState('');
  const [loadingContributors, setLoadingContributors] = useState(false);
  const [contributorsFailed, setContributorsFailed] = useState(false);
  const modalMountedRef = useRef(false);
  const activeBuildIdRef = useRef(Number(build.id || 0));
  const contributorLoadSequenceRef = useRef(0);
  activeBuildIdRef.current = Number(build.id || 0);
  const persistedCollaborationMode = normalizeBuildCollaborationMode(
    build.collaborationMode
  );
  const canInviteContributors = true;
  const contributorsCardShown = true;
  const contributorsReady = contributorsBuildId === Number(build.id || 0);
  const openSourceNotPublished =
    collaborationMode === 'open_source' && !build.isPublic;
  const persistedLumineChatVisibility = normalizeLumineChatVisibility(
    build.lumineChatVisibility
  );
  const lumineChatVisibilityChanged =
    canShowLumineChatVisibilitySetting &&
    lumineChatVisibility !== persistedLumineChatVisibility;
  const persistedLumineFixReviewRequired =
    Number(build.lumineFixReviewRequired || 0) === 1;
  const published =
    !!build.isPublic && Number(build.publishedArtifactVersionId) > 0;
  const cannotEnable = !published && savedJoinPolicy !== 'open_team';
  const settingsChanged =
    joinPolicy !== savedJoinPolicy ||
    collaborationMode !== persistedCollaborationMode ||
    lumineChatVisibilityChanged ||
    lumineFixReviewRequired !== persistedLumineFixReviewRequired;
  const collaborationThemeStyle = {
    '--collaboration-accent': accentRole.getColor(1),
    '--collaboration-accent-border': accentRole.getColor(0.5),
    '--collaboration-accent-bg': accentRole.getColor(0.12),
    '--collaboration-accent-hover-bg': accentRole.getColor(0.06)
  } as React.CSSProperties;

  useEffect(() => {
    modalMountedRef.current = true;
    return () => {
      modalMountedRef.current = false;
      contributorLoadSequenceRef.current += 1;
    };
  }, []);

  useEffect(() => {
    setCollaborationMode(
      normalizeBuildCollaborationMode(build.collaborationMode)
    );
    setLumineChatVisibility(
      normalizeLumineChatVisibility(build.lumineChatVisibility)
    );
    setLumineFixReviewRequired(
      Number(build.lumineFixReviewRequired || 0) === 1
    );
  }, [
    build.collaborationMode,
    build.lumineChatVisibility,
    build.lumineFixReviewRequired
  ]);

  useEffect(() => {
    void reloadContributors();
    // request helpers are stable context helpers; do not include them in deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [build.id]);

  return (
    <Modal
      modalKey="CollaborationSettingsModal"
      isOpen
      onClose={savingSettings ? () => {} : onHide}
      closeOnBackdropClick={!savingSettings}
      title="Team Settings"
      size="md"
      footer={
        <div>
          <Button
            variant="ghost"
            disabled={savingSettings}
            onClick={onHide}
            style={{ marginRight: '0.7rem' }}
          >
            Cancel
          </Button>
          <Button
            color="logoBlue"
            loading={savingSettings}
            disabled={
              savingSettings ||
              !settingsChanged ||
              (cannotEnable && joinPolicy === 'open_team')
            }
            onClick={handleSaveSettings}
          >
            Save
          </Button>
        </div>
      }
    >
      <div className={bodyClass} style={collaborationThemeStyle}>
        <SettingsChoices
          disabled={savingSettings}
          disabledValue={cannotEnable ? 'open_team' : undefined}
          title="Who can join the team?"
          options={teamOptions}
          value={joinPolicy}
          onChange={setJoinPolicy}
        />
        <div className={introClass}>
          {!published &&
            'Publish your project to let people join without approval. '}
          Teammates can see draft code and make branches. You decide what goes
          into the main project.
          {build.projectChannelSummary?.teamMembership && (
            joinPolicy === 'open_team'
              ? ' Joining includes Team Chat and its earlier messages. You can list the chat in Groups from Chat settings.'
              : ' Only approved teammates get Team Chat. This also stops new joins from Groups. Current teammates keep access.'
          )}
          {(joinPolicy === 'open_team' || savedJoinPolicy === 'open_team') &&
            ' You can’t remove teammates once they join, even if you switch back to approval.'}
        </div>
        <SettingsChoices
          disabled={savingSettings}
          title="Public forks"
          options={modeOptions}
          value={collaborationMode}
          onChange={setCollaborationMode}
        />
        {openSourceNotPublished ? (
          <div className={mutedTextClass}>
            Publish this build when you are ready for people to see and fork it.
          </div>
        ) : null}
        {canShowLumineChatVisibilitySetting ? (
          <SettingsChoices
            disabled={savingSettings}
            title="Share Lumine chat with"
            options={lumineChatVisibilityOptions}
            value={lumineChatVisibility}
            onChange={setLumineChatVisibility}
          />
        ) : null}
        <div className={sectionClass}>
          <div className={sectionTitleClass}>Lumine merge help</div>
          <button
            type="button"
            className={`${optionButtonClass}${
              lumineFixReviewRequired ? ' selected' : ''
            }`}
            disabled={savingSettings}
            aria-pressed={lumineFixReviewRequired}
            onClick={() =>
              setLumineFixReviewRequired((reviewRequired) => !reviewRequired)
            }
          >
            <span className={optionIconClass}>
              <Icon icon={lumineFixReviewRequired ? 'check' : 'bolt'} />
            </span>
            <span className={optionContentClass}>
              <span className={optionTitleClass}>
                Review fixes before applying
              </span>
              <span className={optionDescriptionClass}>
                {lumineFixReviewRequired
                  ? 'Lumine will wait for you before changing Main.'
                  : 'Off — sponsored fixes apply to Main automatically after safety checks pass.'}
              </span>
            </span>
          </button>
        </div>
        {contributorsCardShown ? (
          <div className={inviteCardClass}>
            <div className={rowClass}>
              <strong>Team members</strong>
              {loadingContributors ? (
                <span className={mutedTextClass}>Loading...</span>
              ) : null}
            </div>
            {contributorsFailed ? (
              <LoadTeamError onRetry={reloadContributors} />
            ) : null}
            {contributorsReady ? (
              <ContributorInvitePicker
                buildId={build.id}
                canInvite={canInviteContributors}
                confirmModalOverModal
                contributors={contributors}
                onInvited={reloadContributors}
                onRemoveContributor={handleRevokeContributor}
              />
            ) : null}
          </div>
        ) : null}
        {contributorsReady ? (
          <BuildCeoCard
            key={build.id}
            buildId={Number(build.id)}
            ceo={build.ceo || null}
            teammates={contributors.filter(
              (contributor) => Number(contributor.acceptedAt || 0) > 0
            )}
            invitedCount={
              contributors.filter(
                (contributor) => Number(contributor.acceptedAt || 0) <= 0
              ).length
            }
            disabled={savingSettings}
            onChange={(ceo) => onBuildPatch({ ceo }, Number(build.id))}
          />
        ) : null}
        {settingsError ? (
          <span className={errorClass}>{settingsError}</span>
        ) : null}
      </div>
    </Modal>
  );

  async function handleSaveSettings() {
    if (savingSettings) return;
    if (!settingsChanged) return;
    setSavingSettings(true);
    setSettingsError('');
    let shouldClose = false;
    try {
      const changes = {
        ...(collaborationMode !== persistedCollaborationMode
          ? { collaborationMode }
          : {}),
        ...(savedJoinPolicy !== joinPolicy
          ? { teamJoinPolicy: joinPolicy }
          : {}),
        ...(lumineFixReviewRequired !== persistedLumineFixReviewRequired
          ? { lumineFixReviewRequired }
          : {})
      };
      if (Object.keys(changes).length) {
        const result = await updateBuildCollaboration({
          buildId: build.id,
          ...changes
        });
        if (
          !result?.build ||
          (changes.teamJoinPolicy &&
            result.build.contributionAccess !== changes.teamJoinPolicy)
        ) {
          throw new Error(
            'Could not confirm the team settings. Please try again.'
          );
        }
        onBuildPatch(result.build);
      }
      if (lumineChatVisibilityChanged) {
        const visibilityResult = await updateBuildLumineChatVisibility({
          buildId: build.id,
          visibility: lumineChatVisibility
        });
        if (visibilityResult?.build) {
          onBuildPatch(visibilityResult.build);
        }
      }
      shouldClose = true;
    } catch (error: any) {
      setSettingsError(
        error?.response?.data?.error ||
          error?.message ||
          'Failed to save team settings'
      );
    } finally {
      setSavingSettings(false);
    }
    if (shouldClose) {
      onHide();
    }
  }

  async function reloadContributors() {
    const buildId = Number(build.id || 0);
    if (!buildId) return;
    const loadSequence = ++contributorLoadSequenceRef.current;
    setLoadingContributors(true);
    setContributorsFailed(false);
    try {
      const result = await loadBuildContributors(buildId, {
        collapseKey: null
      });
      if (
        !modalMountedRef.current ||
        activeBuildIdRef.current !== buildId ||
        loadSequence !== contributorLoadSequenceRef.current
      ) {
        return;
      }
      setContributors(
        Array.isArray(result?.contributors) ? result.contributors : []
      );
      setContributorsBuildId(buildId);
    } catch (error) {
      console.error('Failed to load build contributors:', error);
      if (loadSequence === contributorLoadSequenceRef.current) {
        setContributorsFailed(true);
      }
    } finally {
      if (
        modalMountedRef.current &&
        activeBuildIdRef.current === buildId &&
        loadSequence === contributorLoadSequenceRef.current
      ) {
        setLoadingContributors(false);
      }
    }
  }

  async function handleRevokeContributor(contributorUserId: number) {
    if (!build.id || contributorUserId <= 0) return;
    try {
      await revokeBuildContributor({
        buildId: build.id,
        userId: contributorUserId
      });
      await reloadContributors();
    } catch (error) {
      console.error('Failed to revoke build contributor:', error);
    }
  }
}

function normalizeLumineChatVisibility(
  value: unknown
): BuildLumineChatVisibility {
  return value === 'collaborators' ? value : 'private';
}
