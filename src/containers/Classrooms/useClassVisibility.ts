import { useEffect, useRef } from 'react';
import { useAppContext, useKeyContext } from '~/contexts';
import { observeInvitation } from './classVisibility';

export default function useClassVisibility<T extends Element>(
  active: boolean,
  detail: 'home' | 'videos' | 'teacher_home' | 'classes',
  classroomId?: number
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
          kind: classroomId ? 'qr_visible' : 'offer_visible',
          detail,
          classroomId
        });
      },
      !!classroomId
    );
  }, [record, active, detail, classroomId, userId]);
  return ref;
}
