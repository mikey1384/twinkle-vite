import assert from 'node:assert/strict';
import test from 'node:test';
import BuildReducer from '../src/contexts/Build/reducer';
import {
  normalizeBuildResumeRunState,
  replayBuildResumeRunState
} from '../src/contexts/Build/resumeRunState';
import { hydrateBuildRunFromPersistedSnapshot } from '../src/containers/Build/helpers/persistedRunSnapshot';

// One project, three runs: A finished, B was stopped by "Switch to this now",
// C was started by the server and picked up with build_resume_run.
const A = '42-1000-aaaaaaaa';
const B = '42-2000';
const C = '42-3000-cccccccc';

function thought(requestId: string, sequence: number, text: string) {
  return {
    id: `${requestId}:${sequence}`,
    requestId,
    sequence,
    buildId: 42,
    kind: 'status' as const,
    phase: 'implementing',
    message: 'Thinking',
    createdAt: Number(requestId.split('-')[1]) + sequence,
    details: { thoughtContent: text, isComplete: true }
  };
}

const emptyState = {
  buildsById: {},
  buildRuns: {},
  buildRunRequestMap: {},
  buildWorkspaces: {},
  buildWorkspaceUi: {},
  forumInvalidationVersions: {}
} as any;

const act = (state: any, type: string, buildRun: any) =>
  BuildReducer(state, { type, buildRun } as any) as any;
const register = (state: any, requestId: string, more = {}) =>
  act(state, 'REGISTER_BUILD_RUN', { buildId: 42, requestId, ...more });
const thoughts = (state: any) =>
  state.buildRuns['42'].runEvents.map(
    (event: any) => event.details?.thoughtContent
  );

// What the API answers for C: its events merged with the project's history.
function resumeReplyForC() {
  return {
    requestId: C,
    buildId: 42,
    runMode: 'user' as const,
    status: 'Working',
    assistantStatusSteps: ['Working'],
    lifecycle: { state: 'stopped', requestId: B },
    runEvents: [
      thought(A, 22, 'Inspecting title styling details'),
      thought(C, 1, 'Reading the new message')
    ],
    lastActivityAt: 3100
  };
}

test('resuming a run the server started shows only its own thoughts', () => {
  let state = register(emptyState, B);
  state = act(state, 'STOP_BUILD_RUN', {
    buildId: 42,
    requestId: B,
    stopReason: 'replacement'
  });
  state = register(state, C);
  // As useBuildSocket replays build_resume_run_state.
  replayBuildResumeRunState({
    normalized: normalizeBuildResumeRunState(resumeReplyForC()),
    onRunningSnapshot: (runningSnapshot) => {
      state = act(state, 'APPLY_BUILD_RUN_RUNNING_SNAPSHOT', {
        buildId: 42,
        requestId: C,
        runningSnapshot
      });
    },
    onRunEvent: (event) => {
      state = act(state, 'APPEND_BUILD_RUN_EVENT', {
        buildId: 42,
        requestId: C,
        event
      });
    }
  });
  assert.deepEqual(thoughts(state), ['Reading the new message']);
  assert.equal(state.buildRuns['42'].lifecycle, null);
  assert.equal(state.buildRuns['42'].generating, true);
});

test('a page opened mid-run keeps the run to its own thoughts', () => {
  let state = emptyState;
  const on = (type: string) => (buildRun: any) => {
    state = act(state, type, buildRun);
  };
  hydrateBuildRunFromPersistedSnapshot({
    activeRunSnapshot: resumeReplyForC(),
    build: { id: 42 },
    chatMessages: [],
    projectFiles: [],
    currentRun: null,
    replayedPersistedRunStateKeys: {},
    actions: {
      onRegisterBuildRun: on('REGISTER_BUILD_RUN'),
      onApplyBuildRunRunningSnapshot: on('APPLY_BUILD_RUN_RUNNING_SNAPSHOT'),
      onUpdateBuildRunStream: on('UPDATE_BUILD_RUN_STREAM'),
      onAppendBuildRunEvent: on('APPEND_BUILD_RUN_EVENT'),
      onCompleteBuildRun: on('COMPLETE_BUILD_RUN'),
      onFailBuildRun: on('FAIL_BUILD_RUN'),
      onStopBuildRun: on('STOP_BUILD_RUN')
    }
  });
  assert.deepEqual(thoughts(state), ['Reading the new message']);
});

test("an earlier run's events do not push out the run's own", () => {
  const { runEvents } = normalizeBuildResumeRunState({
    ...resumeReplyForC(),
    runEvents: [
      thought(C, 1, 'Reading the new message'),
      ...Array.from({ length: 40 }, (_, index) => thought(A, index + 1, 'old'))
    ]
  });
  assert.deepEqual(
    runEvents.map((event) => event.id),
    [`${C}:1`]
  );
});

const updates: Array<[string, any]> = [
  ['UPDATE_BUILD_RUN_STATUS', { status: 'Stopping...' }],
  ['UPDATE_BUILD_RUN_STREAM', { reply: 'other words' }],
  ['APPLY_BUILD_RUN_RUNNING_SNAPSHOT', { runningSnapshot: { status: 'Old' } }],
  ['APPEND_BUILD_RUN_EVENT', { event: { ...thought(B, 1, 'old'), requestId: null } }],
  ['COMPLETE_BUILD_RUN', { assistantText: 'Done' }],
  ['FAIL_BUILD_RUN', { error: 'Broke' }],
  ['STOP_BUILD_RUN', { stopReason: 'user' }],
  ['REMOVE_BUILD_RUN_MESSAGE', { messageId: 7, messageRole: 'assistant' }]
];

const runC = () =>
  register(emptyState, C, {
    assistantMessage: { id: 7, role: 'assistant', content: 'mine', persisted: true }
  });

for (const [type, payload] of updates) {
  test(`${type}: only its own run changes`, () => {
    const state = runC();
    assert.equal(act(state, type, { buildId: 42, requestId: B, ...payload }), state);
    // The run's own updates, and ones that name no run, still apply.
    assert.notEqual(act(state, type, { buildId: 42, requestId: C, ...payload }), state);
    assert.notEqual(act(state, type, { buildId: 42, ...payload }), state);
  });
}

test('an update found through a replaced run leaves the new run alone', () => {
  // The editor completes and stops runs by requestId alone.
  const state = register(register(emptyState, B), C);
  assert.equal(act(state, 'COMPLETE_BUILD_RUN', { requestId: B }), state);
  assert.equal(act(state, 'STOP_BUILD_RUN', { requestId: B }), state);
});

test('an event that names another run is refused even under this run', () => {
  const state = runC();
  const event = thought(A, 22, 'Inspecting title styling details');
  assert.equal(
    act(state, 'APPEND_BUILD_RUN_EVENT', { buildId: 42, requestId: C, event }),
    state
  );
});

test('a newer run still replaces an older one, and starts empty', () => {
  let state = register(emptyState, A);
  state = act(state, 'APPEND_BUILD_RUN_EVENT', {
    buildId: 42,
    requestId: A,
    event: thought(A, 22, 'Inspecting title styling details')
  });
  state = register(state, C);
  assert.equal(state.buildRuns['42'].requestId, C);
  assert.deepEqual(thoughts(state), []);
});
