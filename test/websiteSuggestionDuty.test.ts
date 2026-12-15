import assert from 'node:assert/strict';
import test from 'node:test';
import {
  type SuggestionDuty,
  canSaveDuty,
  dutyChoice
} from '../src/helpers/websiteSuggestionDuty';

const snapshot: SuggestionDuty = {
  duty: {
    mode: 'off',
    revision: 4,
    active: false,
    provider: null,
    expiresAt: 0,
    model: 'auto',
    intervalMinutes: 15,
    scheduledAvailable: false,
    nextRunAt: 0,
    lastRunAt: 0,
    lastRunStatus: 'idle'
  },
  modelOptions: [
    {
      model: 'auto',
      mode: 'auto',
      label: 'Auto',
      description: '',
      defaultReasoningEffort: 'medium',
      supportedReasoningEfforts: ['medium']
    }
  ]
};
test('a manual shift can be ended only with the current revision; read-only lease metadata stays private', () => {
  const active = {
    ...snapshot,
    duty: {
      ...snapshot.duty,
      mode: 'manual' as const,
      active: true,
      provider: 'codex'
    }
  };
  const next = dutyChoice({ ...active.duty, mode: 'off' });
  assert.deepEqual(next, {
    revision: 4,
    mode: 'off',
    model: 'auto',
    intervalMinutes: 15
  });
  assert(canSaveDuty(active, next));
  assert(!canSaveDuty(active, { ...next, revision: 3 }));
});
test('schedule requires the server gate and cannot replace a manual shift', () => {
  const open = {
    ...snapshot,
    duty: { ...snapshot.duty, scheduledAvailable: true }
  };
  const schedule = dutyChoice({ ...snapshot.duty, mode: 'scheduled' });
  assert(!canSaveDuty(snapshot, schedule));
  assert(canSaveDuty(open, schedule));
  assert(
    !canSaveDuty(
      { ...open, duty: { ...open.duty, mode: 'manual', active: true } },
      schedule
    )
  );
  assert(!canSaveDuty(open, { ...schedule, model: 'unknown' }));
  assert(!canSaveDuty(open, { ...schedule, intervalMinutes: 1 as 5 }));
  assert(!canSaveDuty(open, dutyChoice(open.duty)));
});

test('a retired model never traps the owner in a shift or silently changes models', () => {
  const retired = {
    ...snapshot,
    duty: {
      ...snapshot.duty,
      mode: 'scheduled' as const,
      scheduledAvailable: true,
      model: 'retired'
    }
  };
  const off = dutyChoice({ ...retired.duty, mode: 'off' });
  assert(canSaveDuty(retired, off));
  assert(canSaveDuty(retired, { ...off, mode: 'manual' }));
  assert(!canSaveDuty(retired, { ...off, model: 'other-retired' }));
  assert(
    !canSaveDuty(retired, { ...off, mode: 'scheduled', intervalMinutes: 5 })
  );
  assert(canSaveDuty(retired, { ...off, mode: 'scheduled', model: 'auto' }));
});
