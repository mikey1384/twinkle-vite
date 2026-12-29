import React, { useEffect, useState } from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import Main from './Main';
import { useAppContext, useMissionContext, useKeyContext } from '~/contexts';

export default function Mission() {
  const [loading, setLoading] = useState(false);
  const currentMissionId = useKeyContext((v) => v.myState.currentMissionId);
  const userId = useKeyContext((v) => v.myState.userId);
  const isAdmin = useKeyContext((v) => v.myState.isAdmin);
  const loadMissionList = useAppContext(
    (v) => v.requestHelpers.loadMissionList
  );
  const missions = useMissionContext((v) => v.state.missions);
  const missionObj = useMissionContext((v) => v.state.missionObj);
  const myAttempts = useMissionContext((v) => v.state.myAttempts);
  const onLoadMissionList = useMissionContext(
    (v) => v.actions.onLoadMissionList
  );

  useEffect(() => {
    let retryCount = 0;
    const maxRetries = 3;
    init();

    async function init() {
      setLoading(true);
      try {
        const { missions, myAttempts, loadMoreButton } =
          await loadMissionList();
        let displayedMissions = missions;
        if (!isAdmin) {
          displayedMissions = displayedMissions.filter(
            (mission: { isHidden: number | string }) =>
              Number(mission.isHidden) !== 1
          );
        }
        onLoadMissionList({
          missions: displayedMissions,
          myAttempts,
          loadMoreButton,
          prevUserId: userId
        });
        retryCount = 0; // Reset the retry count on successful load
      } catch (error) {
        console.error(error);
        if (retryCount < maxRetries) {
          retryCount += 1;
          setTimeout(init, 3000); // Retry after 3 seconds if there's an error
        } else {
          console.error('Max retries exceeded');
        }
      } finally {
        setLoading(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, isAdmin]);

  return (
    <ErrorBoundary componentPath="Mission/index">
      <div style={{ width: '100%' }}>
        <Main
          loading={loading}
          userId={userId}
          currentMissionId={currentMissionId}
          missions={missions}
          missionObj={missionObj}
          myAttempts={myAttempts}
        />
      </div>
    </ErrorBoundary>
  );
}
