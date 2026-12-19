import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  buildWatchLumineCodeRouteTarget,
  shouldShowBuildingActionRow,
  shouldShowBuildingCancelButton,
  shouldShowWatchLumineCodeButton,
  WATCH_LUMINE_CODE_LABEL
} from '../src/components/Build/ProjectChannel/watchLumineCodeHelpers';
import {
  canApplyWorkspaceStageTab,
  normalizeInitialStageTab,
  resolveInitialWorkspaceStageTab,
  resolveNextInitialStageTabTransition,
  shouldCloseMobileSheetForInitialStageTab,
  stripInitialStageTabFromRouteState
} from '../src/containers/Build/Editor/helpers/initialStageTab';

const viteRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..'
);

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(viteRoot, relPath), 'utf8');
}

test('Watch Lumine code visibility guards only allow active Built-in Lumine runs for founders with a handler', () => {
  assert.equal(WATCH_LUMINE_CODE_LABEL, 'Watch Lumine code');

  // Active Built-in Lumine run, founder, handler present -> shown
  assert.equal(
    shouldShowWatchLumineCodeButton({
      isBuilding: true,
      isFounder: true,
      isViaLumineCli: false,
      hasHandler: true
    }),
    true
  );

  // CLI duty run -> hidden (shows fallback + Cancel instead)
  assert.equal(
    shouldShowWatchLumineCodeButton({
      isBuilding: true,
      isFounder: true,
      isViaLumineCli: true,
      hasHandler: true
    }),
    false
  );

  // Non-founder -> hidden
  assert.equal(
    shouldShowWatchLumineCodeButton({
      isBuilding: true,
      isFounder: false,
      isViaLumineCli: false,
      hasHandler: true
    }),
    false
  );

  // Non-building message -> hidden
  assert.equal(
    shouldShowWatchLumineCodeButton({
      isBuilding: false,
      isFounder: true,
      isViaLumineCli: false,
      hasHandler: true
    }),
    false
  );

  // Desktop Studio (no handler passed) -> hidden, while Cancel still shows
  assert.equal(
    shouldShowWatchLumineCodeButton({
      isBuilding: true,
      isFounder: true,
      isViaLumineCli: false,
      hasHandler: false
    }),
    false
  );
  assert.equal(
    shouldShowBuildingCancelButton({
      isBuilding: true,
      isFounder: true,
      isViaLumineCli: false,
      hasDismissHandler: true
    }),
    true
  );
  assert.equal(
    shouldShowBuildingActionRow({
      isBuilding: true,
      isFounder: true,
      isViaLumineCli: false,
      hasWatchHandler: false,
      hasDismissHandler: true
    }),
    true
  );

  // Even without dismiss handler, founder with watch handler gets the row
  assert.equal(
    shouldShowBuildingActionRow({
      isBuilding: true,
      isFounder: true,
      isViaLumineCli: false,
      hasWatchHandler: true,
      hasDismissHandler: false
    }),
    true
  );
  assert.equal(
    shouldShowBuildingCancelButton({
      isBuilding: true,
      isFounder: true,
      isViaLumineCli: false,
      hasDismissHandler: false
    }),
    false
  );

  // Route target helper produces /build/:buildId with initialStageTab: 'code'
  assert.deepEqual(buildWatchLumineCodeRouteTarget(42), {
    pathname: '/build/42',
    state: { initialStageTab: 'code' }
  });
});

test('initialStageTab one-shot consumption applies once code workspace is ready and never yanks user back', () => {
  assert.equal(normalizeInitialStageTab('code'), 'code');
  assert.equal(normalizeInitialStageTab('preview'), 'preview');
  assert.equal(normalizeInitialStageTab('changes'), 'changes');
  assert.equal(normalizeInitialStageTab('manual'), 'manual');
  assert.equal(normalizeInitialStageTab('unknown'), null);
  assert.equal(normalizeInitialStageTab(undefined), null);

  assert.equal(canApplyWorkspaceStageTab('code', true), true);
  assert.equal(canApplyWorkspaceStageTab('code', false), false);
  assert.equal(canApplyWorkspaceStageTab('changes', false), false);
  assert.equal(canApplyWorkspaceStageTab('preview', false), true);
  assert.equal(canApplyWorkspaceStageTab('manual', false), true);

  // Immediate availability: initializes straight to 'code'
  assert.equal(
    resolveInitialWorkspaceStageTab({
      requestedTab: 'code',
      codeWorkspaceAvailable: true
    }),
    'code'
  );
  // Unavailable initially: stays 'preview'
  assert.equal(
    resolveInitialWorkspaceStageTab({
      requestedTab: 'code',
      codeWorkspaceAvailable: false
    }),
    'preview'
  );

  // Delayed availability flow: wait while false -> apply once when true -> never re-apply
  const intent = { tab: 'code' as const, key: 'loc1:42:code' };
  const waiting = resolveNextInitialStageTabTransition({
    intent,
    consumedKey: null,
    codeWorkspaceAvailable: false
  });
  assert.deepEqual(waiting, {
    shouldApply: false,
    nextTab: null,
    nextConsumedKey: null
  });

  const applied = resolveNextInitialStageTabTransition({
    intent,
    consumedKey: waiting.nextConsumedKey,
    codeWorkspaceAvailable: true
  });
  assert.deepEqual(applied, {
    shouldApply: true,
    nextTab: 'code',
    nextConsumedKey: 'loc1:42:code'
  });

  // Subsequent re-renders (e.g. user switches to 'preview' or streaming ends) MUST NOT re-apply
  const repeat = resolveNextInitialStageTabTransition({
    intent,
    consumedKey: applied.nextConsumedKey,
    codeWorkspaceAvailable: true
  });
  assert.deepEqual(repeat, {
    shouldApply: false,
    nextTab: null,
    nextConsumedKey: 'loc1:42:code'
  });

  // A fresh navigation (new location key) DOES apply once
  const freshNav = resolveNextInitialStageTabTransition({
    intent: { tab: 'code', key: 'loc2:42:code' },
    consumedKey: applied.nextConsumedKey,
    codeWorkspaceAvailable: true
  });
  assert.deepEqual(freshNav, {
    shouldApply: true,
    nextTab: 'code',
    nextConsumedKey: 'loc2:42:code'
  });

  // Mobile sheet stays closed for initialStageTab: 'code'
  assert.equal(shouldCloseMobileSheetForInitialStageTab('code'), true);
  assert.equal(shouldCloseMobileSheetForInitialStageTab(null), false);

  // Strip only initialStageTab from route state
  assert.equal(
    stripInitialStageTabFromRouteState({ initialStageTab: 'code' }),
    null
  );
  assert.deepEqual(
    stripInitialStageTabFromRouteState({
      initialStageTab: 'code',
      forumThreadId: 7
    }),
    { forumThreadId: 7 }
  );
});

test('ProjectChannelLumineBody uses registered FontAwesome icon and Profile-Theme accentTint tactile button', () => {
  const bodySrc = readSrc(
    'src/components/Build/ProjectChannel/ProjectChannelLumineBody.tsx'
  );
  const stylesSrc = readSrc('src/components/Build/ProjectChannel/styles.ts');
  const mainSrc = readSrc('src/main.tsx');

  // Tactile accentTint button + flex-wrap row
  assert.match(bodySrc, /getTactileActionClass\(\{\s*variant:\s*'accentTint'/);
  assert.match(bodySrc, /data-testid=\{`watch-lumine-code-btn-\$\{messageId\}`\}/);
  assert.match(bodySrc, /<Icon icon="code" \/>/);
  assert.match(bodySrc, /WATCH_LUMINE_CODE_LABEL/);
  assert.match(bodySrc, /<div className=\{voteRowClass\}>/);
  assert.match(stylesSrc, /export const voteRowClass = css`[\s\S]*flex-wrap:\s*wrap;/);

  // FontAwesome 'code' icon is registered in main.tsx library.add(...)
  assert.match(mainSrc, /import \{ faCode \} from '@fortawesome\/pro-solid-svg-icons\/faCode';/);
  assert.match(mainSrc, /library\.add\([\s\S]*\bfaCode\b/);

  // Preserves CLI fallback + Cancel buttons
  assert.match(bodySrc, /Run with Built-In Lumine instead/);
  assert.match(bodySrc, /data-testid=\{`cancel-lumine-btn-\$\{messageId\}`\}/);
});

test('All 4 call sites wire onWatchLumineCode cleanly (Chat, InPlacePreviewModal, Studio unified ProjectChannel, Studio CollaborationPanel)', () => {
  const chatContextSrc = readSrc(
    'src/components/Build/ProjectChannel/ChatContext.tsx'
  );
  const messageBodySrc = readSrc(
    'src/containers/Chat/Message/MessageBody/index.tsx'
  );
  const inPlaceModalSrc = readSrc(
    'src/components/Build/ProjectChannel/InPlacePreviewModal.tsx'
  );
  const messageRowSrc = readSrc(
    'src/components/Build/ProjectChannel/ProjectMessageRow.tsx'
  );
  const projectChannelSrc = readSrc(
    'src/components/Build/ProjectChannel/index.tsx'
  );
  const editorSrc = readSrc('src/containers/Build/Editor/index.tsx');
  const collabPanelSrc = readSrc(
    'src/containers/Build/Editor/CollaborationPanel/index.tsx'
  );
  const workspaceSrc = readSrc('src/containers/Build/Editor/Workspace.tsx');
  const previewPanelSrc = readSrc(
    'src/containers/Build/PreviewPanel/index.tsx'
  );
  const editorRouteSrc = readSrc('src/containers/Build/EditorRoute.tsx');

  // 1. Standalone /chat: ChatContext closes in-place modal & navigates with { state: { initialStageTab: 'code' } }
  assert.match(chatContextSrc, /buildWatchLumineCodeRouteTarget/);
  assert.match(chatContextSrc, /onWatchLumineCode:\s*handleWatchLumineCode/);
  assert.match(
    messageBodySrc,
    /onWatchLumineCode=\{projectChannelChat\?\.onWatchLumineCode\}/
  );

  // 2. InPlacePreviewModal (surface="studio"): threads through ProjectMessageRow -> ProjectChannelLumineBody
  assert.match(
    chatContextSrc,
    /onWatchLumineCode=\{contextValue\.onWatchLumineCode\}/
  );
  assert.match(inPlaceModalSrc, /onWatchLumineCode=\{onWatchLumineCode\}/);
  assert.match(messageRowSrc, /onWatchLumineCode=\{onWatchLumineCode\}/);

  // 3 & 4. Build Studio: desktop (>= 800px) passes undefined; mobile (< 800px) closes sheet & opens 'code' tab
  assert.match(editorSrc, /NARROW_BREAKPOINT_PX/);
  assert.match(
    editorSrc,
    /isNarrowLayout && canInspectCurrentBuildProject\s*\?\s*handleWatchLumineCodeInStudio\s*:\s*undefined/
  );
  assert.match(
    editorSrc,
    /function handleWatchLumineCodeInStudio\(\)\s*\{\s*previewPanelRef\.current\?\.showCode\(\);\s*setMobilePanelTab\('preview'\);/
  );
  assert.match(
    projectChannelSrc,
    /onWatchLumineCode=\{studioBridge\?\.onWatchLumineCode\}/
  );
  assert.match(
    collabPanelSrc,
    /onWatchLumineCode:\s*onWatchProjectChannelLumineCode/
  );

  // Studio arrival: EditorRoute preserves location.state on redirects and doesn't clear initialStageTab
  assert.match(editorRouteSrc, /state:\s*location\.state/);
  assert.ok(
    !editorRouteSrc.includes('initialStageTab'),
    'EditorRoute should not prematurely strip initialStageTab before BuildEditor consumes it'
  );

  // Studio arrival: mobile sheet stays closed for initialStageTab and Workspace consumes one-shot intent
  assert.match(
    editorSrc,
    /if \(shouldCloseMobileSheetForInitialStageTab\(routeInitialStageTab\)\)\s*\{\s*return 'preview';\s*\}/
  );
  assert.match(workspaceSrc, /consumedInitialStageTabKeyRef/);
  assert.match(workspaceSrc, /resolveNextInitialStageTabTransition/);

  // PreviewPanel preserves auto-return to preview after streaming ends and guards showCode
  assert.match(
    previewPanelSrc,
    /showCode\(filePath\?: string\)\s*\{\s*if \(!codeWorkspaceAvailable\) return;/
  );
  assert.match(previewPanelSrc, /autoReturnToPreviewPendingRef\.current = true/);
});
