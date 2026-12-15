import type { BuildLumineModelOption } from '~/containers/Build/Editor/ChatPanel/types';

export const replyIntervals = [5, 15, 30, 60] as const;
export const replyModeNames = {
  off: 'Off',
  manual: 'Manual CLI',
  scheduled: 'Scheduled'
} as const;

export interface DutyChoice {
  mode: keyof typeof replyModeNames;
  revision: number;
  model: string;
  intervalMinutes: (typeof replyIntervals)[number];
}

export interface SuggestionDuty {
  duty: DutyChoice & {
    active: boolean;
    provider: string | null;
    expiresAt: number;
    scheduledAvailable: boolean;
    lastRunAt: number;
    nextRunAt: number;
    lastRunStatus:
      | 'idle'
      | 'running'
      | 'replied'
      | 'failed'
      | 'cancelled'
      | 'skipped'
      | 'unavailable'
      | 'limited';
  };
  modelOptions: BuildLumineModelOption[];
}

export function dutyChoice({
  mode,
  revision,
  model,
  intervalMinutes
}: DutyChoice): DutyChoice {
  return { mode, revision, model, intervalMinutes };
}

export function canSaveDuty(snapshot: SuggestionDuty, choice: DutyChoice) {
  const { duty, modelOptions } = snapshot;
  if (
    choice.revision !== duty.revision ||
    !Object.hasOwn(replyModeNames, choice.mode) ||
    !replyIntervals.includes(choice.intervalMinutes) ||
    (choice.mode === 'scheduled' &&
      (!duty.scheduledAvailable || (duty.active && duty.mode === 'manual'))) ||
    ((choice.mode === 'scheduled' || choice.model !== duty.model) &&
      !modelOptions.some((option) => option.model === choice.model))
  )
    return false;
  return (
    choice.mode !== duty.mode ||
    choice.model !== duty.model ||
    choice.intervalMinutes !== duty.intervalMinutes
  );
}
