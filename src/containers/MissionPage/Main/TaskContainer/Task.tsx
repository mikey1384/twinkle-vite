import React, { useEffect, useMemo } from 'react';
import MissionModule from '../MissionModule';
import ErrorBoundary from '~/components/ErrorBoundary';
import ApprovedStatus from '../ApprovedStatus';
import PendingStatus from '../PendingStatus';
import { useAppContext, useMissionContext, useViewContext } from '~/contexts';
import MissionCover from '../MissionCover';
import { missionBody } from '../../Styles';
import GoToNextTask from './GoToNextTask';
import { chestIsOpen } from '../MissionModule/components/openChests';

export default function Task({
  task,
  task: {
    id: taskId,
    title,
    xpReward,
    coinReward,
    retryable
  },
  onSetMissionState,
  style,
  nextTaskType
}: {
  task: {
    id: number;
    description: string;
    title: string;
    subtitle: string;
    objective: string;
    xpReward: number;
    coinReward: number;
    retryable: boolean;
    missionType: string;
  };
  onSetMissionState: (v: any) => void;
  style?: React.CSSProperties;
  nextTaskType?: string;
}) {
  const checkMissionStatus = useAppContext(
    (v) => v.requestHelpers.checkMissionStatus
  );
  const myAttempts = useMissionContext((v) => v.state.myAttempts);
  const onUpdateMissionAttempt = useMissionContext(
    (v) => v.actions.onUpdateMissionAttempt
  );
  const onSetPageTitle = useViewContext((v) => v.actions.onSetPageTitle);
  const pageVisible = useViewContext((v) => v.state.pageVisible);
  const myAttempt = useMemo(() => myAttempts[taskId], [myAttempts, taskId]);
  const approvedStatusShown = useMemo(
    () =>
      myAttempt?.status === 'pass' ||
      (myAttempt?.status === 'fail' && !myAttempt?.tryingAgain),
    [myAttempt?.status, myAttempt?.tryingAgain]
  );
  const missionModuleShown = useMemo(
    () =>
      !!retryable ||
      !myAttempt?.status ||
      (myAttempt?.status === 'fail' && myAttempt?.tryingAgain),
    [myAttempt?.status, myAttempt?.tryingAgain, retryable]
  );
  useEffect(() => {
    if (pageVisible) {
      handleCheckMissionStatus();
    }

    async function handleCheckMissionStatus() {
      if (chestIsOpen(taskId)) return;
      const { filePath, feedback, status, reviewTimeStamp, reviewer } =
        await checkMissionStatus(taskId);
      if (chestIsOpen(taskId)) return;
      if (status && !(status === 'fail' && myAttempt?.tryingAgain)) {
        onUpdateMissionAttempt({
          missionId: taskId,
          newState: { filePath, feedback, reviewer, reviewTimeStamp, status }
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageVisible]);
  useEffect(() => {
    if (title) {
      onSetPageTitle(title);
    }
    return () => onSetPageTitle('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title]);

  return (
    <ErrorBoundary
      componentPath="TaskContainer/Task"
      className={missionBody}
      style={style}
    >
      <MissionCover mission={task} status={myAttempt?.status} />
      {missionModuleShown && (
        <MissionModule
          mission={task}
          onSetMissionState={onSetMissionState}
          style={{ marginTop: '2.4rem' }}
        />
      )}
      {myAttempt?.status === 'pending' ? (
        <PendingStatus style={{ marginTop: '3rem' }} />
      ) : approvedStatusShown ? (
        <ApprovedStatus
          isTask
          missionId={taskId}
          xpReward={xpReward}
          coinReward={coinReward}
          myAttempt={myAttempt}
          style={{ marginTop: '3rem' }}
        />
      ) : null}
      {myAttempt?.status === 'pass' && (
        <GoToNextTask
          style={{ marginTop: '5rem' }}
          nextTaskType={nextTaskType}
        />
      )}
    </ErrorBoundary>
  );
}
