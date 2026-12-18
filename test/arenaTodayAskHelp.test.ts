import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import path from 'node:path';
import { buildSync } from 'esbuild';
import { askIdeasFor } from '../src/containers/App/AssistantDock/askIdeas';
import {
  buildTodayAskContext,
  shouldShowTodayStickyBar
} from '../src/containers/Arena/TodayQuestion/askContext';
import type { TodayState } from '../src/containers/Arena/TodayQuestion/types';

// dockState imports constants/defaultValues (which reads import.meta.env at module scope),
// so bundle the dock + QuickAsk + triggerAskAgent modules together with a stubbed env.
function loadDockHarness() {
  const repo = path.resolve('.');
  const output = buildSync({
    stdin: {
      contents: `
        export {
          getAssistantAskContext,
          getAssistantDock,
          resetAssistantDock
        } from './src/containers/App/AssistantDock/dockState';
        export {
          closeQuickAsk,
          getQuickAskOpen,
          openQuickAsk
        } from './src/containers/App/QuickAsk/state';
        export { triggerAskAgent } from './src/components/Buttons/AskAgentButton/triggerAskAgent';
      `,
      resolveDir: repo,
      loader: 'ts'
    },
    alias: { '~': path.join(repo, 'src') },
    bundle: true,
    define: { 'import.meta.env': JSON.stringify({}) },
    format: 'cjs',
    platform: 'node',
    write: false
  }).outputFiles[0].text;
  const mod: { exports: any } = { exports: {} };
  new Function('require', 'module', 'exports', output)(
    createRequire(path.join(repo, 'package.json')),
    mod,
    mod.exports
  );
  return mod.exports as {
    getAssistantAskContext: () => any;
    getAssistantDock: () => 'Zero' | 'Ciel' | null;
    resetAssistantDock: () => void;
    closeQuickAsk: () => void;
    getQuickAskOpen: () => boolean;
    openQuickAsk: (args?: any) => void;
    triggerAskAgent: (
      assistant: 'Zero' | 'Ciel',
      context: any,
      opts?: { forceFullDock?: boolean; summon?: (...args: any[]) => unknown }
    ) => 'dock' | 'summon';
  };
}

const dock = loadDockHarness();

function makeAssignment(
  overrides: Partial<NonNullable<TodayState['assignment']>> = {}
): NonNullable<TodayState['assignment']> {
  return {
    id: 41,
    dayIndex: 20400,
    title: 'Spotting the Real Subject',
    skill: 'Subject-Verb Agreement',
    question: { prompt: 'A basket of ripe peaches ___ on the table.' },
    rewards: { correctXP: 50000, correctCoins: 5000, guidedXP: 25000, guidedCoins: 0 },
    attempted: true,
    firstCorrect: false,
    firstAnswer: 0,
    completedVia: null,
    reward: { xp: 0, coins: 0 },
    ...overrides
  };
}

test('sticky bar is hidden before attempt, during setup, and while viewing focus; shown post-attempt', () => {
  const unattempted = makeAssignment({ attempted: false, firstAnswer: null, firstCorrect: null });
  const attempted = makeAssignment({ attempted: true });

  assert.equal(shouldShowTodayStickyBar({ setup: false, viewingFocus: false, assignment: null }), false);
  assert.equal(shouldShowTodayStickyBar({ setup: false, viewingFocus: false, assignment: unattempted }), false);
  assert.equal(shouldShowTodayStickyBar({ setup: true, viewingFocus: false, assignment: attempted }), false);
  assert.equal(shouldShowTodayStickyBar({ setup: false, viewingFocus: true, assignment: attempted }), false);
  assert.equal(shouldShowTodayStickyBar({ setup: false, viewingFocus: false, assignment: attempted }), true);
});

test('buildTodayAskContext carries arenaToday/arenaShared with 1-based step or check focus', () => {
  const unattempted = makeAssignment({ attempted: false });
  assert.equal(
    buildTodayAskContext({
      shared: false,
      assignment: unattempted,
      showLesson: false,
      showCheck: false,
      lessonIndex: 0
    }),
    null
  );

  const stepCtx = buildTodayAskContext({
    shared: false,
    assignment: makeAssignment(),
    showLesson: true,
    showCheck: false,
    lessonIndex: 1
  });
  assert.deepEqual(stepCtx, {
    kind: 'arenaToday',
    id: 41,
    label: "Today's Challenge",
    path: '/arena?mode=today',
    step: 2,
    arenaTodayState: { firstCorrect: false, completed: false }
  });

  const checkCtx = buildTodayAskContext({
    shared: false,
    assignment: makeAssignment(),
    showLesson: true,
    showCheck: true,
    lessonIndex: 2
  });
  assert.deepEqual(checkCtx, {
    kind: 'arenaToday',
    id: 41,
    label: "Today's Challenge",
    path: '/arena?mode=today',
    focus: 'check',
    arenaTodayState: { firstCorrect: false, completed: false }
  });

  const sharedCtx = buildTodayAskContext({
    shared: true,
    sharedId: 505,
    assignment: makeAssignment({ id: 88, firstCorrect: true, completedVia: 'correct' }),
    showLesson: false,
    showCheck: false,
    lessonIndex: 0
  });
  assert.deepEqual(sharedCtx, {
    kind: 'arenaShared',
    id: 88,
    label: 'Shared Challenge',
    path: '/arena?mode=today&shared=505',
    arenaTodayState: { firstCorrect: true, completed: true }
  });
});

test('forceFullDock closes Quick Ask and opens AssistantDock with context without calling summon', () => {
  dock.resetAssistantDock();
  dock.closeQuickAsk();

  dock.openQuickAsk({ agent: 'Zero', context: null, question: 'draft' });
  assert.equal(dock.getQuickAskOpen(), true);

  const ctx = buildTodayAskContext({
    shared: false,
    assignment: makeAssignment(),
    showLesson: true,
    showCheck: true,
    lessonIndex: 2
  })!;

  let summonCalled = 0;
  const result = dock.triggerAskAgent('Ciel', ctx, {
    forceFullDock: true,
    summon: () => {
      summonCalled++;
    }
  });
  assert.equal(result, 'dock');
  assert.equal(summonCalled, 0);
  assert.equal(dock.getQuickAskOpen(), false);
  assert.equal(dock.getAssistantDock(), 'Ciel');
  assert.deepEqual(dock.getAssistantAskContext(), ctx);

  // Default (forceFullDock = false) delegates to summon without bypassing user preference
  const defaultResult = dock.triggerAskAgent('Zero', ctx, {
    forceFullDock: false,
    summon: () => {
      summonCalled++;
    }
  });
  assert.equal(defaultResult, 'summon');
  assert.equal(summonCalled, 1);

  dock.resetAssistantDock();
  dock.closeQuickAsk();
});

test('askIdeasFor returns tailored starters for arenaToday and arenaShared across states', () => {
  const missedIdeas = askIdeasFor({ kind: 'arenaToday' });
  assert.ok(missedIdeas.includes('Walk me through this explanation step by step'));
  assert.ok(missedIdeas.includes('Explain why my answer was wrong'));
  assert.ok(missedIdeas.includes('Show me an interactive visual example'));

  const checkIdeas = askIdeasFor({ kind: 'arenaToday', focus: 'check' });
  assert.equal(checkIdeas[0], 'Give me a hint for the understanding check');
  assert.ok(checkIdeas.includes('Show me an interactive visual example'));

  const sharedCheckIdeas = askIdeasFor({
    kind: 'arenaShared',
    focus: 'check',
    arenaTodayState: { firstCorrect: false, completed: false }
  });
  assert.equal(sharedCheckIdeas[0], 'Give me a hint for the understanding check');

  const firstTryCorrectIdeas = askIdeasFor({
    kind: 'arenaToday',
    arenaTodayState: { firstCorrect: true, completed: true }
  });
  assert.ok(firstTryCorrectIdeas.includes('Walk me through this explanation step by step'));
  assert.ok(firstTryCorrectIdeas.includes('Show me an interactive visual example'));
  assert.ok(!firstTryCorrectIdeas.includes('Explain why my answer was wrong'));

  const completedCheckIdeas = askIdeasFor({
    kind: 'arenaToday',
    focus: 'check',
    arenaTodayState: { firstCorrect: false, completed: true }
  });
  assert.ok(!completedCheckIdeas.includes('Give me a hint for the understanding check'));
});
