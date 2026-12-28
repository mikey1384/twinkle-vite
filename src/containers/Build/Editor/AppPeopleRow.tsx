import React, { useEffect, useRef, useState } from 'react';
import UsernameText from '~/components/Texts/UsernameText';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import Modal from '~/components/Modal';
import ProfilePic from '~/components/ProfilePic';
import { mobileMaxWidth } from '~/constants/css';
import { socket } from '~/constants/sockets/api';
import { useAppContext, useKeyContext } from '~/contexts';
import { getAppPeople, teamSizeText, type BuildCeo } from '~/helpers/buildCeo';
import BuildCeoCard from './BuildCeoCard';
import ContributorInvitePicker from './ContributorInvitePicker';

interface AppPeopleRowProps {
  build: Parameters<typeof getAppPeople>[0] & {
    title: string;
    rootBuildTitle?: string | null;
    ceo?: BuildCeo | null;
  };
  // edge to edge under the Team Channel's header, instead of its own card
  flush?: boolean;
  onBuildPatch: (patch: Record<string, any>, onlyForBuildId?: number) => void;
}

interface Teammate {
  userId: number;
  username?: string | null;
  profilePicUrl?: string | null;
  acceptedAt?: number | null;
}

// The top of the Team tab: who runs this app. Its owner chooses the CEO from
// here, on Main and on every branch; both act on the app itself (Main).
export default function AppPeopleRow(props: AppPeopleRowProps) {
  const userId = useKeyContext((v) => v.myState.userId);
  const { rootBuildId } = getAppPeople(props.build, userId);
  if (!rootBuildId || !userId) return null;
  return (
    <PeopleRow key={`${props.build.id}:${rootBuildId}:${userId}`} {...props} />
  );
}

function PeopleRow({ build, flush = false, onBuildPatch }: AppPeopleRowProps) {
  const userId = useKeyContext((v) => v.myState.userId);
  const loadBuild = useAppContext((v) => v.requestHelpers.loadBuild);
  const loadBuildContributors = useAppContext(
    (v) => v.requestHelpers.loadBuildContributors
  );
  const {
    rootBuildId,
    onBranch,
    ownerUserId,
    ownerUsername,
    ownerProfilePicUrl,
    viewerIsOwner
  } = getAppPeople(build, userId);
  // Main's workspace already carries its CEO; a branch asks Main for it.
  // undefined: not known.
  const [mainCeo, setMainCeo] = useState<BuildCeo | null | undefined>();
  const ceo = onBranch ? mainCeo : build.ceo || null;
  const [team, setTeam] = useState<Teammate[] | null>(null);
  const [teamFailed, setTeamFailed] = useState(false);
  const [ceoFailed, setCeoFailed] = useState(false);
  const loadFailed = teamFailed || ceoFailed;
  const [chooserShown, setChooserShown] = useState(false);
  const ceoLoadRef = useRef(0);
  const teamLoadRef = useRef(0);

  const reloadRef = useRef(() => {});
  reloadRef.current = () => {
    if (onBranch) void reloadMainCeo();
    if (viewerIsOwner) void reloadTeam();
  };
  useEffect(() => {
    reloadRef.current();
    function handleUpdated(update: any) {
      if (Number(update?.buildId || 0) === rootBuildId) reloadRef.current();
    }
    socket.on('build_ceo_updated', handleUpdated);
    socket.on('build_collaboration_updated', handleUpdated);
    return () => {
      socket.off('build_ceo_updated', handleUpdated);
      socket.off('build_collaboration_updated', handleUpdated);
      ceoLoadRef.current += 1;
      teamLoadRef.current += 1;
    };
  }, [rootBuildId, viewerIsOwner]);

  const teamSize =
    viewerIsOwner && team && ceo !== undefined ? teamSizeText(team, ceo) : '';

  return (
    <div
      className={flush ? `${rowClass} ${flushRowClass}` : rowClass}
      role="group"
      aria-label="Who runs this app"
      data-testid="app-people-row"
    >
      <ProfilePic
        key={ceo?.userId || ownerUserId}
        className={picClass}
        userId={ceo?.userId || ownerUserId}
        profilePicUrl={
          (ceo ? ceo.profilePicUrl : ownerProfilePicUrl) || undefined
        }
        statusShown={false}
      />
      <div className={textClass}>
        <strong>{ceoLine()}</strong>
        <div className={peopleClass}>
          {ownerUsername ? (
            <>
              Owner:{' '}
              {viewerIsOwner ? (
                'you'
              ) : (
                <UsernameText
                  plain
                  user={{ id: ownerUserId, username: ownerUsername }}
                />
              )}
            </>
          ) : null}
          {ownerUsername && teamSize ? ' · ' : ''}
          {teamSize}
        </div>
      </div>
      {viewerIsOwner ? (
        <GameCTAButton
          variant="logoBlue"
          size="sm"
          icon="user-check"
          aria-haspopup="dialog"
          onClick={handleOpenChooser}
        >
          {ceo ? 'Change CEO' : 'Choose CEO'}
        </GameCTAButton>
      ) : null}
      {viewerIsOwner && chooserShown ? renderChooser() : null}
    </div>
  );

  function ceoLine() {
    if (ceo) {
      return (
        <>
          {onBranch ? 'Main app CEO: ' : 'CEO: '}
          {Number(ceo.userId) === Number(userId) ? (
            'you'
          ) : (
            <UsernameText
              plain
              user={{ id: ceo.userId, username: ceo.username }}
            />
          )}
        </>
      );
    }
    if (ceo === undefined) return onBranch ? 'Main app' : 'CEO';
    return onBranch ? 'Main app: no CEO yet' : 'No CEO yet';
  }

  function renderChooser() {
    const joined = (team || []).filter(
      ({ acceptedAt }) => Number(acceptedAt || 0) > 0
    );
    return (
      <Modal
        modalKey="AppCeoModal"
        isOpen
        onClose={() => setChooserShown(false)}
        title="Who runs this app"
        size="sm"
        footer={
          <Button variant="ghost" onClick={() => setChooserShown(false)}>
            Done
          </Button>
        }
      >
        <div className={chooserClass}>
          {onBranch ? (
            <p>
              This is for the whole app
              {build.rootBuildTitle ? (
                <>
                  , <b>{build.rootBuildTitle}</b>
                </>
              ) : null}
              . It isn’t only for this branch.
            </p>
          ) : null}
          {loadFailed ? (
            <LoadTeamError onRetry={() => reloadRef.current()} />
          ) : null}
          {team && ceo !== undefined ? (
            <>
              <BuildCeoCard
                focusOnOpen
                buildId={rootBuildId}
                ceo={ceo}
                teammates={joined}
                invitedCount={team.length - joined.length}
                disabled={false}
                onChange={handleCeoChange}
              />
              {joined.length === 0 && !ceo ? (
                <ContributorInvitePicker
                  buildId={rootBuildId}
                  contributors={team}
                  confirmModalOverModal
                  onInvited={reloadTeam}
                />
              ) : null}
            </>
          ) : !loadFailed ? (
            <p role="status">Loading your team...</p>
          ) : null}
        </div>
      </Modal>
    );
  }

  function handleOpenChooser() {
    setChooserShown(true);
    reloadRef.current();
  }

  function handleCeoChange(next: BuildCeo | null) {
    if (onBranch) {
      ceoLoadRef.current += 1;
      setMainCeo(next);
    } else {
      onBuildPatch({ ceo: next }, rootBuildId);
    }
  }

  async function reloadMainCeo() {
    const loadId = ++ceoLoadRef.current;
    setCeoFailed(false);
    try {
      const payload = await loadBuild(rootBuildId, {
        fromWriter: true,
        collapseKey: null
      });
      if (loadId !== ceoLoadRef.current) return;
      if (payload?.build) setMainCeo(payload.build.ceo || null);
      else setCeoFailed(true);
    } catch {
      if (loadId === ceoLoadRef.current) setCeoFailed(true);
    }
  }

  async function reloadTeam() {
    const loadId = ++teamLoadRef.current;
    setTeamFailed(false);
    try {
      const result = await loadBuildContributors(rootBuildId, {
        collapseKey: null
      });
      if (loadId !== teamLoadRef.current) return;
      setTeam(Array.isArray(result?.contributors) ? result.contributors : []);
    } catch {
      if (loadId === teamLoadRef.current) setTeamFailed(true);
    }
  }
}

export function LoadTeamError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className={loadErrorClass}>
      <span>Couldn’t load your team.</span>
      <GameCTAButton
        variant="neutral"
        size="sm"
        icon="redo"
        onClick={onRetry}
      >
        Try again
      </GameCTAButton>
    </div>
  );
}

// Drawn like the Team tab's other cards.
const rowClass = css`
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 0.9rem;
  min-width: 0;
  box-sizing: border-box;
  padding: 0.9rem;
  border: 1px solid var(--ui-border);
  border-radius: 8px;
  background: #fff;
  > button {
    flex: 0 0 auto;
    white-space: nowrap;
  }
`;

const flushRowClass = css`
  border-width: 0 0 1px;
  border-radius: 0;
  padding-block: 0.6rem;
`;

const picClass = css`
  width: 3.2rem !important;
  height: 3.2rem !important;
  flex: 0 0 auto;
`;

const textClass = css`
  flex: 1 1 auto;
  min-width: 0;
  line-height: 1.35;
  > strong,
  > div {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

const peopleClass = css`
  color: var(--chat-text);
  opacity: 0.68;
  font-size: 1.1rem;
  font-weight: 700;
`;

const chooserClass = css`
  display: flex;
  flex-direction: column;
  gap: 1rem;
  width: 100%;
  > p {
    margin: 0;
    padding: 0 0.9rem;
    font-size: 1.15rem;
    line-height: 1.5;
    color: #536178;
    overflow-wrap: anywhere;
    @media (max-width: ${mobileMaxWidth}) {
      font-size: 1.5rem;
    }
  }
`;

const loadErrorClass = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.8rem;
  color: #be123c;
  font-size: 1.3rem;
  font-weight: 700;
`;
