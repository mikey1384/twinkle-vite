import { useEffect, useRef } from 'react';
import { useAppContext, useKeyContext } from '~/contexts';
import { observeInvitation } from './classVisibility';

export default function useClassVisibility<T extends Element>(
  active: boolean,
  classroomId: number
) {
  const record = useAppContext((v) => v.requestHelpers.recordClassroomEvent);
  const userId = useKeyContext((v) => v.myState.userId);
  const ref = useRef<T>(null);
  useEffect(() => {
    const node = ref.current;
    if (!active || !node || !userId) return;
    return observeInvitation(
      node,
      () => {
        void record({
          kind: 'qr_visible',
          detail: 'classes',
          classroomId
        });
      },
      true
    );
  }, [record, active, classroomId, userId]);
  return ref;
}
