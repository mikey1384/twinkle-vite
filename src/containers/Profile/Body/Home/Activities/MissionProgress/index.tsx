import { Link } from 'react-router-dom';
import React, { useEffect, useMemo } from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import FilterBar from '~/components/FilterBar';
import SectionPanel from '~/components/SectionPanel';
import EmptyStateMessage from '~/components/EmptyStateMessage';
import MissionItem from './MissionItem';
import { css } from '@emotion/css';
import { useAppContext } from '~/contexts';
import { shelfHeaderLink } from '../../Showcase';

const missionProgressLabel = 'Mission Progress';
const completeLabel = 'Complete';
const incompleteLabel = 'Incomplete';
const legacyLabel = 'Legacy';

export default function MissionProgress({
  compact,
  showcaseOwner,
  missionsLoaded,
  missions,
  selectedMissionListTab,
  selectedTheme,
  style,
  title = missionProgressLabel,
  userId,
  username
}: {
  showcaseOwner?: boolean;
  compact?: (label: string) => React.ReactElement;
  missionsLoaded: boolean;
  missions: any[];
  selectedMissionListTab: string;
  selectedTheme: string;
  style?: React.CSSProperties;
  title?: string;
  userId: number;
  username: string;
}) {
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const loadMissionProgress = useAppContext(
    (v) => v.requestHelpers.loadMissionProgress
  );
  const allMissionsCompleteLabel = useMemo(() => {
    return `${username} has completed all available missions`;
  }, [username]);
  const noMissionsCompleteLabel = useMemo(() => {
    return `${username} has not completed any missions yet`;
  }, [username]);

  const regularMissions = useMemo(() => {
    return missions.filter((mission) => !mission.isHidden);
  }, [missions]);

  const completedMissions = useMemo(() => {
    return regularMissions.filter((mission) => mission.status === 'pass');
  }, [regularMissions]);

  const incompleteMissions = useMemo(() => {
    return regularMissions.filter((mission) => mission.status !== 'pass');
  }, [regularMissions]);

  const legacyMissions = useMemo(() => {
    return missions.filter(
      (mission) => mission.isHidden && mission.status === 'pass'
    );
  }, [missions]);

  const filteredMissions = useMemo(() => {
    if (selectedMissionListTab === 'complete') {
      return completedMissions;
    }
    if (selectedMissionListTab === 'legacy') {
      return legacyMissions;
    }
    return incompleteMissions;
  }, [
    completedMissions,
    incompleteMissions,
    legacyMissions,
    selectedMissionListTab
  ]);

  useEffect(() => {
    if (userId) {
      handleLoadMissionProgress(userId);
    }

    async function handleLoadMissionProgress(userId: number) {
      const missions = await loadMissionProgress(userId);
      const passedMissions = [];
      for (const mission of missions) {
        if (mission.status === 'pass') {
          passedMissions.push(mission);
        }
      }
      if (!missionsLoaded) {
        onSetUserState({
          userId,
          newState: {
            selectedMissionListTab:
              passedMissions.length > 0 ? 'complete' : 'ongoing'
          }
        });
      }
      onSetUserState({
        userId,
        newState: {
          missions,
          missionsLoaded: true
        }
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const hasProgress = missions.some(
    (m) => m.status || Number.parseInt(m.taskProgress, 10) > 0
  );
  if (showcaseOwner === false && !hasProgress) return null;
  if (showcaseOwner && missionsLoaded && !hasProgress) {
    if (compact) return compact('Start your first mission');
    return (
      <SectionPanel loaded title={title} customColorTheme={selectedTheme}>
        <Link to="/missions">Choose your first mission →</Link>
      </SectionPanel>
    );
  }
  if (compact)
    return missionsLoaded
      ? compact(
          `${completedMissions.length} of ${regularMissions.length} missions complete`
        )
      : null;

  return (
    <ErrorBoundary componentPath="Profile/Body/Home/Activities/MissionProgress/index">
      <SectionPanel
        elevated
        customColorTheme={selectedTheme}
        title={title}
        loaded={missionsLoaded}
        style={style}
        button={
          showcaseOwner !== undefined ? (
            <Link
              className={shelfHeaderLink}
              to={`/users/${username}/achievements`}
            >
              See all →
            </Link>
          ) : undefined
        }
      >
        <FilterBar
          color={selectedTheme}
          style={{ fontSize: '1.5rem', height: '5rem' }}
        >
          <nav
            className={selectedMissionListTab === 'complete' ? 'active' : ''}
            onClick={() =>
              onSetUserState({
                userId,
                newState: { selectedMissionListTab: 'complete' }
              })
            }
          >
            {`${completedMissions.length}/${regularMissions.length}`}{' '}
            {completeLabel}
          </nav>
          <nav
            className={selectedMissionListTab === 'ongoing' ? 'active' : ''}
            onClick={() =>
              onSetUserState({
                userId,
                newState: { selectedMissionListTab: 'ongoing' }
              })
            }
          >
            {incompleteLabel}
          </nav>
          {legacyMissions.length > 0 && (
            <nav
              className={selectedMissionListTab === 'legacy' ? 'active' : ''}
              onClick={() =>
                onSetUserState({
                  userId,
                  newState: { selectedMissionListTab: 'legacy' }
                })
              }
            >
              {legacyLabel}
            </nav>
          )}
        </FilterBar>
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            width: '100%',
            padding: '2rem 0'
          }}
        >
          <div
            className={css`
              display: flex;
              height: auto;
              flex-wrap: wrap;
              justify-content: center;
              margin-bottom: ${missions.length > 0 ? '-1rem' : 0};
            `}
          >
            {filteredMissions.length > 0 ? (
              <>
                {(showcaseOwner === undefined
                  ? filteredMissions
                  : filteredMissions.slice(0, 4)
                ).map((mission) => (
                  <div
                    key={mission.key}
                    data-scroll-anchor-id={`profile-mission:${mission.key}`}
                    data-scroll-anchor-content-key={`mission:${mission.key}`}
                  >
                    <MissionItem
                      style={{ marginRight: '1rem', marginBottom: '1rem' }}
                      completed={
                        selectedMissionListTab === 'complete' ||
                        selectedMissionListTab === 'legacy'
                      }
                      taskProgress={mission.taskProgress}
                      missionName={mission.name}
                      missionType={mission.key}
                    />
                  </div>
                ))}
              </>
            ) : (
              <EmptyStateMessage
                theme={selectedTheme}
                style={{
                  width: '100%',
                  marginTop: '3rem'
                }}
              >
                {selectedMissionListTab === 'complete'
                  ? noMissionsCompleteLabel
                  : allMissionsCompleteLabel}
              </EmptyStateMessage>
            )}
          </div>
        </div>
      </SectionPanel>
    </ErrorBoundary>
  );
}
