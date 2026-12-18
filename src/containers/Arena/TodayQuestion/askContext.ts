import type { AssistantAskContext } from '~/containers/App/AssistantDock/dockState';
import type { TodayState } from './types';

type Assignment = TodayState['assignment'];

export function shouldShowTodayStickyBar({
  setup,
  viewingFocus,
  assignment
}: {
  setup: boolean;
  viewingFocus: boolean;
  assignment: Assignment | null | undefined;
}): boolean {
  return Boolean(!setup && !viewingFocus && assignment && assignment.attempted);
}

export function buildTodayAskContext({
  shared,
  sharedId = 0,
  assignment,
  showLesson,
  showCheck,
  lessonIndex
}: {
  shared: boolean;
  sharedId?: number;
  assignment: Assignment | null | undefined;
  showLesson: boolean;
  showCheck: boolean;
  lessonIndex: number;
}): AssistantAskContext | null {
  if (!assignment || !assignment.attempted) return null;
  const kind = shared ? 'arenaShared' : 'arenaToday';
  const label = shared ? 'Shared Challenge' : "Today's Challenge";
  const path =
    shared && sharedId > 0
      ? `/arena?mode=today&shared=${sharedId}`
      : '/arena?mode=today';
  return {
    kind,
    id: assignment.id,
    label,
    path,
    ...(showCheck
      ? { focus: 'check' as const }
      : showLesson
        ? { step: lessonIndex + 1 }
        : {}),
    arenaTodayState: {
      firstCorrect: assignment.firstCorrect,
      completed: Boolean(assignment.completedVia)
    }
  };
}
