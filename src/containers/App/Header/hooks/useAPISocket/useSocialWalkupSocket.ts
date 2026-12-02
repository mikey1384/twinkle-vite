import { useEffect } from 'react';
import { useAppContext, useKeyContext } from '~/contexts';
import { socket } from '~/constants/sockets/api';
import { socialWalkupStore } from '~/helpers/socialWalkups';

// Walk-up events for this member ("someone walked up", "your match is
// ready", "they left"), kept for whichever app page is open or about to
// open: a match can become ready while the app is still loading.
export default function useSocialWalkupSocket() {
  const userId = useKeyContext((v) => v.myState.userId);
  const cancelSocialMatch = useAppContext(
    (v) => v.requestHelpers.cancelSocialMatch
  );
  useEffect(() => {
    if (!userId) {
      socialWalkupStore.reset();
      return;
    }
    function handleEvent(event: any) {
      // Race guard: if challenger tapped Cancel milliseconds after host tapped
      // Play, matchReady arrives after visit was cleared; cancel the pending
      // match immediately so the host isn't stranded in an empty room.
      if (
        event?.type === 'matchReady' &&
        event.role !== 'host' &&
        event.dropIn !== true &&
        typeof event.matchKey === 'string' &&
        Number(event.buildId) > 0 &&
        Number(event.host?.id) > 0 &&
        socialWalkupStore.get(Number(event.buildId)).visit?.status !== 'waiting' &&
        socialWalkupStore.consumeRecentlyCancelled(
          Number(event.buildId),
          Number(event.host.id)
        )
      ) {
        void cancelSocialMatch({
          buildId: Number(event.buildId),
          matchKey: event.matchKey
        });
        return;
      }
      socialWalkupStore.apply(event);
    }
    socket.on('social_walkup_event', handleEvent);
    return () => {
      socket.off('social_walkup_event', handleEvent);
      socialWalkupStore.reset();
    };
  }, [cancelSocialMatch, userId]);
}
