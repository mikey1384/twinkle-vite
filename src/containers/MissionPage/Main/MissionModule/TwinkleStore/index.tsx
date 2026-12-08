import React, { useEffect, useMemo, useState } from 'react';
import Loading from '~/components/Loading';
import NotEnoughKarmaInstructions from './NotEnoughKarmaInstructions';
import EnoughKarmaInstructions from './EnoughKarmaInstructions';
import FinalStep from './FinalStep';
import StarterPickStep from './StarterPickStep';
import { usePicksState } from '~/helpers/picksStore';
import { karmaPointTable } from '~/constants/defaultValues';
import { useAppContext, useViewContext, useKeyContext } from '~/contexts';

export default function TwinkleStore({ mission }: { mission: any }) {
  const canChangeUsername = useKeyContext(
    (v) => v.myState.canChangeUsername
  );
  const userId = useKeyContext((v) => v.myState.userId);
  const karmaPoints = useKeyContext((v) => v.myState.karmaPoints);
  const loadKarmaPoints = useAppContext(
    (v) => v.requestHelpers.loadKarmaPoints
  );
  const loadMyData = useAppContext((v) => v.requestHelpers.loadMyData);
  const loadPicksStatus = useAppContext(
    (v) => v.requestHelpers.loadPicksStatus
  );
  const { picksV2 } = usePicksState(loadPicksStatus, {
    enabled: Boolean(userId)
  });
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const pageVisible = useViewContext((v) => v.state.pageVisible);
  const [loadingKarma, setLoadingKarma] = useState(false);
  const requiredKarmaPoints = karmaPointTable.username;
  const unlockProgress = useMemo(() => {
    return Math.floor(Math.min((karmaPoints * 100) / requiredKarmaPoints, 100));
  }, [karmaPoints, requiredKarmaPoints]);

  useEffect(() => {
    if (userId) {
      init();
    }

    async function init() {
      setLoadingKarma(true);
      const data = await loadMyData();
      onSetUserState({ userId: data.userId, newState: data });
      const { karmaPoints: kp } = await loadKarmaPoints();
      onSetUserState({ userId, newState: { karmaPoints: kp } });
      setLoadingKarma(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, pageVisible]);

  const hasEnoughKarmaPoints = useMemo(() => {
    return karmaPoints >= requiredKarmaPoints;
  }, [karmaPoints, requiredKarmaPoints]);

  return loadingKarma ? (
    <Loading />
  ) : canChangeUsername ? (
    <FinalStep mission={mission} userId={userId} picksV2={picksV2} />
  ) : (
    <div
      style={{
        width: '100%',
        display: 'flex',
        fontSize: '1.7rem',
        flexDirection: 'column',
        alignItems: 'center'
      }}
    >
      <div
        style={{
          marginTop: '2rem',
          display: 'flex',
          width: '100%',
          flexDirection: 'column',
          alignItems: 'center'
        }}
      >
        {hasEnoughKarmaPoints ? (
          <EnoughKarmaInstructions requiredKarmaPoints={requiredKarmaPoints} />
        ) : picksV2 ? (
          <StarterPickStep
            unlockProgress={unlockProgress}
            requiredKarmaPoints={requiredKarmaPoints}
            karmaPoints={karmaPoints}
          />
        ) : (
          <NotEnoughKarmaInstructions
            unlockProgress={unlockProgress}
            requiredKarmaPoints={requiredKarmaPoints}
            karmaPoints={karmaPoints}
          />
        )}
      </div>
    </div>
  );
}
