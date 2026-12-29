import React, { useEffect, useMemo, useState } from 'react';
import GoBack from '~/components/GoBack';
import Task from './Task';
import InvalidPage from '~/components/InvalidPage';
import Loading from '~/components/Loading';
import { useParams } from 'react-router-dom';
import { useAppContext, useMissionContext, useKeyContext } from '~/contexts';
import NotUnlocked from './NotUnlocked';

export default function TaskContainer({ mission }: { mission: any }) {
  const { taskType } = useParams();
  const userId = useKeyContext((v) => v.myState.userId);
  const managementLevel = useKeyContext((v) => v.myState.managementLevel);
  const missionTypeIdHash = useMissionContext((v) => v.state.missionTypeIdHash);
  const taskId = useMemo(() => {
    if (!taskType) return null;
    return missionTypeIdHash?.[taskType];
  }, [missionTypeIdHash, taskType]);
  const isManager = useMemo(() => managementLevel >= 2, [managementLevel]);
  const loadMission = useAppContext((v) => v.requestHelpers.loadMission);
  const loadMissionTypeIdHash = useAppContext(
    (v) => v.requestHelpers.loadMissionTypeIdHash
  );
  const onSetMissionState = useMissionContext(
    (v) => v.actions.onSetMissionState
  );
  const onLoadMission = useMissionContext((v) => v.actions.onLoadMission);
  const onLoadMissionTypeIdHash = useMissionContext(
    (v) => v.actions.onLoadMissionTypeIdHash
  );
  const onSetMyMissionAttempts = useMissionContext(
    (v) => v.actions.onSetMyMissionAttempts
  );
  const missionObj = useMissionContext((v) => v.state.missionObj);
  const myAttempts = useMissionContext((v) => v.state.myAttempts);
  const prevUserId = useMissionContext((v) => v.state.prevUserId);
  const [loading, setLoading] = useState(false);

  const task = missionObj[taskId] || {};

  useEffect(() => {
    execute();

    async function execute() {
      setLoading(true);
      try {
        if (!taskId) {
          await getMissionId();
        } else if (!task.loaded || (userId && prevUserId !== userId)) {
          await init();
        }
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    }

    async function getMissionId() {
      const data = await loadMissionTypeIdHash();
      onLoadMissionTypeIdHash(data);
    }

    async function init() {
      if (userId) {
        const { page, myAttempts } = await loadMission({
          missionId: taskId,
          isTask: true
        });
        onLoadMission({ mission: page, prevUserId: userId });
        onSetMyMissionAttempts(myAttempts);
      } else if (taskId) {
        onLoadMission({ mission: { id: taskId }, prevUserId: userId });
      }
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, prevUserId, taskId, mission.loaded, task.loaded]);

  const taskOrder = useMemo(() => {
    const result = [];
    for (const subMission of mission?.subMissions || []) {
      for (const task of subMission?.tasks || []) {
        result.push(task.missionType);
      }
    }
    return result;
  }, [mission.subMissions]);

  const currentTaskOrderIndex = useMemo(
    () => taskOrder.indexOf(taskType),
    [taskOrder, taskType]
  );

  const nextTask = useMemo(() => {
    const finalTaskIndex = taskOrder.length - 1;
    if (currentTaskOrderIndex < finalTaskIndex) {
      return taskOrder[currentTaskOrderIndex + 1];
    }
    return '';
  }, [currentTaskOrderIndex, taskOrder]);

  const prevTaskPassed = useMemo(() => {
    if (isManager || currentTaskOrderIndex === 0) {
      return true;
    }
    if (currentTaskOrderIndex > 0 && myAttempts.loaded) {
      const prevTaskType = taskOrder[currentTaskOrderIndex - 1];
      const prevTaskId = missionTypeIdHash[prevTaskType];
      if (myAttempts[prevTaskId]?.status === 'pass') {
        return true;
      }
    }
    return false;
  }, [
    isManager,
    currentTaskOrderIndex,
    missionTypeIdHash,
    myAttempts,
    taskOrder
  ]);

  if (!!mission.prevUserId && !mission.isMultiMission) {
    return <InvalidPage />;
  }

  if (!!mission.prevUserId && currentTaskOrderIndex === -1) {
    return <InvalidPage />;
  }

  if (userId && taskType && missionTypeIdHash && !missionTypeIdHash[taskType]) {
    return <InvalidPage />;
  }

  if (!mission.prevUserId || !myAttempts.loaded) {
    return <Loading />;
  }

  if (!prevTaskPassed) {
    return <NotUnlocked missionTitle={mission.title} />;
  }

  return (
    <div
      data-scroll-anchor-id={`mission-task:${task.id || taskType}:page`}
      data-scroll-anchor-content-key={`mission-task:${task.missionType || taskType}:page`}
      style={{ width: '100%' }}
    >
      {loading ? (
        <Loading />
      ) : (
        <>
          <GoBack to=".." text={mission.title} />
          <div
            data-scroll-anchor-id={`mission-task:${task.id || taskType}:task`}
            data-scroll-anchor-content-key={`mission-task:${task.missionType || taskType}:task`}
          >
            <Task
              style={{ width: '100%', marginTop: '1rem' }}
              task={task}
              onSetMissionState={onSetMissionState}
              nextTaskType={nextTask}
            />
          </div>
          <GoBack
            style={{ marginTop: '2rem' }}
            to=".."
            text={mission.title}
          />
        </>
      )}
    </div>
  );
}
