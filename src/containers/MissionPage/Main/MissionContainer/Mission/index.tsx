import React, { useEffect, useMemo, useRef, useState } from 'react';
import MissionModule from '../../MissionModule';
import MultiMission from './MultiMission';
import ErrorBoundary from '~/components/ErrorBoundary';
import ApprovedStatus from '../../ApprovedStatus';
import PendingStatus from '../../PendingStatus';
import Loading from '~/components/Loading';
import MissionCover from '../../MissionCover';
import { missionBody } from '../../../Styles';
import { chestIsOpen } from '../../MissionModule/components/openChests';
import {
  useViewContext,
  useAppContext,
  useMissionContext
} from '~/contexts';

export default function Mission({
  mission,
  mission: { title, id: missionId },
  onSetMissionState
}: {
  onSetMissionState: (arg0: any) => any;
  mission: {
    title: string;
    subtitle: string;
    description: string;
    objective: string;
    id: number;
    isMultiMission: boolean;
    missionType: string;
    xpReward: number;
    coinReward: number;
    repeatXpReward: number;
    repeatable: boolean;
    repeatCoinReward: number;
    isHidden?: boolean | number;
  };
}) {
  const [loading, setLoading] = useState(false);
  const checkMissionStatus = useAppContext(
    (v) => v.requestHelpers.checkMissionStatus
  );
  const myAttempts = useMissionContext((v) => v.state.myAttempts);
  const onUpdateMissionAttempt = useMissionContext(
    (v) => v.actions.onUpdateMissionAttempt
  );
  const onSetPageTitle = useViewContext((v) => v.actions.onSetPageTitle);
  const pageVisible = useViewContext((v) => v.state.pageVisible);
  const hasCheckedStatusRef = useRef(false);
  // these keep their own work on the page, so coming back from another tab
  // never reloads them
  const skipPageVisibleReload = ['system-prompt', 'basics', 'explore', 'karma', 'lumine'].includes(mission.missionType);
  const myAttempt = useMemo(
    () => myAttempts[missionId],
    [missionId, myAttempts]
  );
  const isRepeating = useMemo(
    () => myAttempt?.status === 'pass' && !!mission.repeatable,
    [mission.repeatable, myAttempt?.status]
  );

  useEffect(() => {
    if (pageVisible) {
      handleCheckMissionStatus();
    }

    async function handleCheckMissionStatus() {
      if (skipPageVisibleReload && hasCheckedStatusRef.current) return;
      if (chestIsOpen(missionId)) return;
      setLoading(true);
      const { filePath, feedback, status, reviewTimeStamp, reviewer } =
        await checkMissionStatus(missionId);
      if (status && !(status === 'fail' && myAttempt?.tryingAgain)) {
        onUpdateMissionAttempt({
          missionId,
          newState: { filePath, feedback, reviewer, reviewTimeStamp, status }
        });
      }
      setLoading(false);
      hasCheckedStatusRef.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageVisible, skipPageVisibleReload]);

  useEffect(() => {
    hasCheckedStatusRef.current = false;
  }, [missionId]);

  useEffect(() => {
    if (title) {
      onSetPageTitle(`Mission: ${title}`);
    }
    return () => onSetPageTitle('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title]);

  return (
    <ErrorBoundary
      componentPath="MissionPage/Main/MissionContainer/Mission/index"
      className={missionBody}
    >
      <MissionCover
        mission={mission}
        status={myAttempt?.status}
        isRepeating={isRepeating}
      />
      {loading ? (
        <Loading />
      ) : myAttempt?.status === 'pending' ? (
        <ErrorBoundary componentPath="MissionPage/PendingStatus">
          <PendingStatus style={{ marginTop: '3rem' }} />
        </ErrorBoundary>
      ) : (!mission.repeatable && myAttempt?.status === 'pass') ||
        (myAttempt?.status === 'fail' && !myAttempt?.tryingAgain) ? (
        // these stay open afterwards, and Explore gets new chapters as the site grows
        ['system-prompt', 'build', 'basics', 'explore', 'karma', 'lumine'].includes(
          mission.missionType
        ) ? (
          <MissionModule
            mission={mission}
            isRepeating={isRepeating}
            onSetMissionState={onSetMissionState}
            style={{ marginTop: '2.4rem' }}
          />
        ) : (
          <ErrorBoundary componentPath="MissionPage/ApprovedStatus">
            <ApprovedStatus
              missionId={mission.id}
              xpReward={mission.xpReward}
              coinReward={mission.coinReward}
              myAttempt={myAttempt}
              isLegacy={Boolean(Number(mission.isHidden))}
              style={{ marginTop: '3rem' }}
            />
          </ErrorBoundary>
        )
      ) : mission.isMultiMission ? (
        <ErrorBoundary componentPath="MissionPage/MultiMission">
          <MultiMission myAttempts={myAttempts} mission={mission} />
        </ErrorBoundary>
      ) : (
        <MissionModule
          mission={mission}
          isRepeating={isRepeating}
          onSetMissionState={onSetMissionState}
          style={{ marginTop: '2.4rem' }}
        />
      )}
    </ErrorBoundary>
  );
}
