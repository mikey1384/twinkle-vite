import { useEffect } from 'react';
import { useKeyContext } from '~/contexts';
import {
  createUserPlaceRegistry,
  type PublicPresencePlace
} from '../userPlace';

export const userPlaceRegistry = createUserPlaceRegistry();

export default function useUserPlace(
  place: PublicPresencePlace | null,
  { active = true, priority = 10 }: { active?: boolean; priority?: number } = {}
) {
  const userId = useKeyContext((v) => v.myState.userId);
  const kind = place?.kind;
  const targetId = place?.targetId;
  const state = place?.state;
  useEffect(() => {
    if (!userId || !active || !kind) return;
    const key = {};
    userPlaceRegistry.set(
      key,
      userId,
      {
        kind,
        ...(targetId ? { targetId } : {}),
        ...(state ? { state } : {})
      },
      priority
    );
    return () => userPlaceRegistry.remove(key);
  }, [active, kind, priority, state, targetId, userId]);
}
