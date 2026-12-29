import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import harness from './helpers/chatDialogHarness.cjs';

const here = dirname(fileURLToPath(import.meta.url));
const read = (relPath: string) =>
  readFileSync(join(here, '../src', relPath), 'utf8');

const { compile, driver, css } = harness;
const noop = () => {};
const Color = new Proxy({}, { get: () => () => '#000' });

function makeRect(left: number, top: number, width: number, height: number) {
  return {
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    toJSON() {
      return this;
    }
  };
}

function loadDockState() {
  return compile('src/containers/App/AssistantDock/dockState.ts', {
    '~/helpers/conceptLab': { clearConceptLabHtmlCache: noop },
    '~/helpers/conceptLabStore': { resetConceptLabStore: noop },
    '~/constants/defaultValues': { CHAT_ID_BASE_NUMBER: 100000 }
  });
}

function loadSpotlightModule(dockState: any, extraDeps: Record<string, any> = {}) {
  const view = driver();
  const hooks = {
    ...view.hooks,
    useLayoutEffect: view.hooks.useEffect,
    useSyncExternalStore: (_sub: any, getSnapshot: any) => getSnapshot()
  };
  const mod = compile('src/containers/App/WebsiteAgentSpotlight.tsx', {
    react: hooks,
    'react-dom': { createPortal: (node: any) => node },
    'react-router-dom': { useLocation: () => ({ pathname: '/ai-cards', search: '' }) },
    '@emotion/css': { css, keyframes: () => 'anim' },
    '~/constants/css': { Color, borderRadius: '8px', mobileMaxWidth: '767px' },
    '~/constants/appShell': { APP_SHELL_HEADER_SELECTOR: '[data-app-shell-header]' },
    '~/helpers/websiteAgentPage': {
      WEBSITE_AGENT_UI_ATTRIBUTE: 'data-website-agent-ui',
      countControlsUnder: () => 0,
      findWebsiteAgentElement: (ref: string) => extraDeps.findRef?.(ref) ?? null,
      isCoveredOnScreen: () => false,
      readWebsiteAgentPage: () => ({})
    },
    '~/components/AssistantFace': () => null,
    '~/components/GuideSpotlightRing': () => null,
    './AssistantDock/dockState': dockState,
    '~/helpers/scrollAnchorRestorationCoordinator': {
      releaseScrollAnchorTopPin: noop
    },
    '~/helpers/guideSpotlight': {
      TWINKLE_GUIDE_TARGET_LABELS: {
        'satchel-entry': 'Satchel & Forge',
        'forge-recipes': 'The Forge'
      },
      findGuideSpotlightTargetElement: (id: string) =>
        extraDeps.findGuideTarget?.(id) ?? null,
      isGuideTargetElementCurrent: () => true
    },
    '~/helpers/guidePhoneMenu': {
      waitForGuideTargetElement: async (id: string) =>
        extraDeps.findGuideTarget?.(id) ?? null
    },
    '~/helpers/guideTour': {
      GUIDE_TOUR_TARGET_WAIT_MS: 200,
      advanceGuideTour: (state: any, action: string) =>
        action === 'close' ? { ...state, done: true } : state,
      createGuideTourState: (steps: any[]) => ({ steps, index: 0, done: false }),
      guideTourNavigationFor: () => null,
      guideTourNavigationReplaces: () => false,
      guideTourPrimaryLabel: () => 'Next →',
      guideTourRouteDecision: () => ({ kind: 'stay' }),
      guideTourStepLabel: (s: any) => `Step ${s.index + 1} of ${s.steps.length}`,
      safeGuideTourResultPath: (p: string) => p
    },
    '~/helpers/featureHealthBeacon': { reportFeatureHealth: noop }
  });
  return { mod, view };
}

function withFakeBrowser(
  {
    innerWidth,
    innerHeight,
    dockRect = null,
    rafMode = 'sync'
  }: {
    innerWidth: number;
    innerHeight: number;
    dockRect?: ReturnType<typeof makeRect> | null;
    rafMode?: 'sync' | 'queue' | 'none';
  },
  fn: (ctx: {
    setDockRect: (next: ReturnType<typeof makeRect> | null) => void;
    flushRaf: (steps?: number) => void;
    cancelledRafIds: number[];
    pendingRafCount: number;
  }) => Promise<void> | void
) {
  const prevWindow = (globalThis as any).window;
  const prevDocument = (globalThis as any).document;
  const prevRaf = (globalThis as any).requestAnimationFrame;
  const prevCancelRaf = (globalThis as any).cancelAnimationFrame;
  const prevSetTimeout = globalThis.setTimeout;
  const activeTimers = new Set<ReturnType<typeof setTimeout>>();
  let currentDockRect = dockRect;
  let nextRafId = 1;
  const rafMap = new Map<number, () => void>();
  const cancelledRafIds: number[] = [];

  (globalThis as any).setTimeout = ((fn: (...args: any[]) => void, ms?: number, ...args: any[]) => {
    const id = prevSetTimeout((...cbArgs: any[]) => {
      activeTimers.delete(id);
      fn(...cbArgs);
    }, ms, ...args);
    activeTimers.add(id);
    return id;
  }) as typeof setTimeout;

  const dockEl = {
    getBoundingClientRect: () => currentDockRect || makeRect(0, 0, 0, 0)
  };
  (globalThis as any).window = {
    innerWidth,
    innerHeight,
    visualViewport: { width: innerWidth, height: innerHeight, offsetLeft: 0, offsetTop: 0 },
    location: { pathname: '/ai-cards', search: '' },
    dispatchEvent: noop,
    getComputedStyle: () => ({ display: 'flex', visibility: 'visible' })
  };
  (globalThis as any).document = {
    querySelector: (selector: string) => {
      if (selector === '[data-assistant-dock="true"]') {
        return currentDockRect ? dockEl : null;
      }
      return null;
    },
    querySelectorAll: () => []
  };
  if (rafMode === 'none') {
    (globalThis as any).requestAnimationFrame = undefined;
    (globalThis as any).cancelAnimationFrame = undefined;
  } else if (rafMode === 'queue') {
    (globalThis as any).requestAnimationFrame = (cb: () => void) => {
      const id = nextRafId++;
      rafMap.set(id, cb);
      return id;
    };
    (globalThis as any).cancelAnimationFrame = (id: number) => {
      cancelledRafIds.push(id);
      rafMap.delete(id);
    };
  } else {
    (globalThis as any).requestAnimationFrame = (cb: () => void) => {
      cb();
      return 1;
    };
    (globalThis as any).cancelAnimationFrame = noop;
  }

  const restore = () => {
    for (const id of activeTimers) clearTimeout(id);
    activeTimers.clear();
    globalThis.setTimeout = prevSetTimeout;
    (globalThis as any).window = prevWindow;
    (globalThis as any).document = prevDocument;
    (globalThis as any).requestAnimationFrame = prevRaf;
    (globalThis as any).cancelAnimationFrame = prevCancelRaf;
  };
  const ctx = {
    setDockRect(next: ReturnType<typeof makeRect> | null) {
      currentDockRect = next;
    },
    flushRaf(steps = 5) {
      for (let i = 0; i < steps && rafMap.size > 0; i++) {
        const firstKey = rafMap.keys().next().value;
        if (firstKey === undefined) break;
        const next = rafMap.get(firstKey);
        rafMap.delete(firstKey);
        next?.();
      }
    },
    get cancelledRafIds() {
      return [...cancelledRafIds];
    },
    get pendingRafCount() {
      return rafMap.size;
    }
  };
  try {
    const result = fn(ctx);
    if (result && typeof (result as Promise<void>).then === 'function') {
      return (result as Promise<void>).finally(restore);
    }
    restore();
  } catch (error) {
    restore();
    throw error;
  }
}

test('computeNudgedDockPosition slides dock horizontally to opposite clear edge or tucks vertically on full-width targets', () => {
  const dockState = loadDockState();
  const viewport = { width: 1280, height: 900 };

  // Target on right half overlapping right-edge dock -> nudges to x = 12
  const leftNudge = dockState.computeNudgedDockPosition({
    targetRect: makeRect(960, 180, 180, 44),
    dockRect: makeRect(908, 70, 360, 450),
    viewport
  });
  assert.deepEqual(leftNudge, { x: 12, y: 70 });

  // Target on left half overlapping left-edge dock -> nudges to x = 1280 - 360 - 12 = 908
  const rightNudge = dockState.computeNudgedDockPosition({
    targetRect: makeRect(100, 180, 180, 44),
    dockRect: makeRect(12, 70, 360, 450),
    viewport
  });
  assert.deepEqual(rightNudge, { x: 908, y: 70 });

  // Full-width target near top -> tucks vertically below target with 12px margin
  const belowNudge = dockState.computeNudgedDockPosition({
    targetRect: makeRect(24, 150, 1232, 60),
    dockRect: makeRect(908, 70, 360, 400),
    viewport
  });
  assert.deepEqual(belowNudge, { x: 908, y: 222 });

  // Full-width target near bottom -> tucks vertically above target with 12px margin
  const aboveNudge = dockState.computeNudgedDockPosition({
    targetRect: makeRect(24, 700, 1232, 60),
    dockRect: makeRect(908, 420, 360, 400),
    viewport
  });
  assert.deepEqual(aboveNudge, { x: 908, y: 288 });

  // Non-overlapping target -> null (no jump)
  const noNudge = dockState.computeNudgedDockPosition({
    targetRect: makeRect(100, 180, 180, 44),
    dockRect: makeRect(908, 70, 360, 450),
    viewport
  });
  assert.equal(noNudge, null);
});

test('desktop tour overlap nudges dock away instead of minimizing, and waits for scrollIntoView to settle', async () => {
  const dockState = loadDockState();
  dockState.openAssistantDock('Ciel');
  const nudgedPositions: Array<{ x: number; y: number }> = [];
  dockState.subscribeAssistantDockPosition((pos: { x: number; y: number }) =>
    nudgedPositions.push(pos)
  );

  // Target starts at right-side coordinates (overlapping dock), then settles on the left
  // after scrollIntoView — waiting for settle prevents an unnecessary jump!
  let rect = makeRect(960, 180, 160, 44);
  const settledLeftTarget = {
    isConnected: true,
    scrollIntoView: noop,
    getBoundingClientRect: () => rect
  };

  await withFakeBrowser(
    {
      innerWidth: 1280,
      innerHeight: 900,
      dockRect: makeRect(908, 70, 360, 450),
      rafMode: 'queue'
    },
    async ({ flushRaf }) => {
      const { mod } = loadSpotlightModule(dockState, {
        findGuideTarget: () => settledLeftTarget
      });
      await mod.startGuideTour({
        steps: [
          { target: 'satchel-entry', caption: 'Tap **Satchel & Forge**!' },
          { target: 'forge-recipes', caption: 'Check **The Forge**!' }
        ],
        assistant: 'Ciel',
        navigate: noop
      });

      // Before scroll settles, target moves off the dock to the left
      rect = makeRect(140, 200, 160, 44);
      flushRaf(4);
      assert.equal(dockState.getAssistantDockMinimized(), false, 'desktop never auto-minimizes');
      assert.equal(nudgedPositions.length, 0, 'no unnecessary jump after scroll settled clear of dock');

      // Now spotlight a target that settles overlapping the right-side dock
      const rightTarget = {
        isConnected: true,
        scrollIntoView: noop,
        getBoundingClientRect: () => makeRect(960, 220, 160, 44)
      };
      await mod.showGuideSpotlight({
        target: 'satchel-entry',
        element: rightTarget as any,
        caption: 'Right-side button!',
        assistant: 'Ciel'
      });
      flushRaf(4);
      assert.equal(dockState.getAssistantDockMinimized(), false, 'desktop still stays open');
      assert.deepEqual(nudgedPositions, [{ x: 12, y: 70 }], 'dock slides cleanly to left edge');
    }
  );
});

test('chooseCardSpot and resolveCardSpot avoid visible AssistantDock and clamp fallback spots away from it', () => {
  const dockState = loadDockState();
  const { mod } = loadSpotlightModule(dockState);

  const dockRect = makeRect(908, 70, 360, 480);
  // Target sits immediately to the left of the dock: centered below/above & right spots all intersect dock!
  const targetRect = makeRect(720, 200, 160, 44);
  const spotIndex = mod.chooseCardSpot({
    rect: targetRect,
    cardHeight: 150,
    target: null,
    dockRect,
    viewportWidth: 1280,
    viewportHeight: 900,
    bottomGutter: 16
  });
  const card = mod.resolveCardSpot({
    rect: targetRect,
    cardHeight: 150,
    spotIndex,
    dockRect,
    viewportWidth: 1280,
    viewportHeight: 900,
    bottomGutter: 16
  });
  const cardRight = card.left + 320;
  assert.ok(
    cardRight <= dockRect.left || card.left >= dockRect.right || card.top + 150 <= dockRect.top || card.top >= dockRect.bottom,
    `expected card (${card.left}..${cardRight}, ${card.top}..${card.top + 150}) to avoid dock (${dockRect.left}..${dockRect.right})`
  );

  // Fallback case: giant target covers most of the viewport so every directional spot overlaps target.
  // resolveCardSpot must still clamp the popover completely clear of AssistantDock!
  const giantTarget = makeRect(60, 80, 760, 740);
  const fallbackIndex = mod.chooseCardSpot({
    rect: giantTarget,
    cardHeight: 140,
    target: null,
    dockRect,
    viewportWidth: 1280,
    viewportHeight: 900,
    bottomGutter: 16
  });
  const fallbackCard = mod.resolveCardSpot({
    rect: giantTarget,
    cardHeight: 140,
    spotIndex: fallbackIndex,
    dockRect,
    viewportWidth: 1280,
    viewportHeight: 900,
    bottomGutter: 16
  });
  assert.ok(
    fallbackCard.left + 320 <= dockRect.left || fallbackCard.top >= dockRect.bottom,
    'fallback tour popover never lands underneath AssistantDock'
  );
});

test('highlight walkthrough does NOT activate overlay hide, while blocking permission prompts still do', async () => {
  const dockState = loadDockState();
  const targetEl = {
    isConnected: true,
    scrollIntoView: noop,
    getBoundingClientRect: () => makeRect(200, 200, 140, 44)
  };
  await withFakeBrowser(
    { innerWidth: 1280, innerHeight: 900, dockRect: makeRect(908, 70, 360, 450), rafMode: 'none' },
    async () => {
      const { mod } = loadSpotlightModule(dockState, {
        findRef: () => targetEl
      });
      assert.equal(mod.useWebsiteAgentOverlayActive(), false);

      // Highlight walkthrough keeps AssistantDock visible (overlayActive stays false)
      const pendingHighlight = mod.showWebsiteAgentSpotlight({
        ref: 'btn-1',
        caption: 'Look here!',
        waitForUser: true,
        assistant: 'Ciel'
      });
      assert.equal(
        mod.useWebsiteAgentOverlayActive(),
        false,
        'highlight spotlight must NOT hide AssistantDock'
      );
      mod.dismissWebsiteAgentPrompts();
      await pendingHighlight;

      // Blocking permission prompt DOES activate overlay (hides/compacts dock)
      const pendingPrompt = mod.askWebsiteAgentPermission({
        summary: 'Spend 20 Coins?',
        assistant: 'Ciel'
      });
      assert.equal(
        mod.useWebsiteAgentOverlayActive(),
        true,
        'blocking permission prompt must still hide/compact dock'
      );
      mod.dismissWebsiteAgentPrompts();
      await pendingPrompt;
      assert.equal(mod.useWebsiteAgentOverlayActive(), false);
    }
  );
});

test('mobile (<= 767px) auto-minimizes to Peek Pill and restores on closeGuideTour while respecting manual user minimize', async () => {
  const dockState = loadDockState();
  dockState.openAssistantDock('Ciel');
  const targetEl = {
    isConnected: true,
    scrollIntoView: noop,
    getBoundingClientRect: () => makeRect(40, 200, 160, 44)
  };

  await withFakeBrowser(
    { innerWidth: 767, innerHeight: 844, rafMode: 'none' },
    async () => {
      const { mod } = loadSpotlightModule(dockState, {
        findGuideTarget: () => targetEl
      });
      await mod.startGuideTour({
        steps: [
          { target: 'satchel-entry', caption: 'Step 1' },
          { target: 'forge-recipes', caption: 'Step 2' }
        ],
        assistant: 'Ciel',
        navigate: noop
      });
      assert.equal(dockState.getAssistantDockMinimized(), true, '767px auto-minimizes dock');
      assert.equal(dockState.getAssistantDockAutoMinimizedByTour(), true);

      // Starting another tour replaces & closes the first; simulate tour dismissal via route change / finish
      // Close via starting a tour whose target is missing (closes old tour cleanly)
      await mod.startGuideTour({
        steps: [
          { target: 'satchel-entry', caption: 'Step 1' },
          { target: 'forge-recipes', caption: 'Step 2' }
        ],
        assistant: 'Ciel',
        navigate: noop
      });
      assert.equal(dockState.getAssistantDockMinimized(), true);

      // Now test manual minimize respected: user manually minimizes BEFORE tour starts
      dockState.setAssistantDockMinimized(true);
      assert.equal(dockState.getAssistantDockAutoMinimizedByTour(), false);

      // Ending tour via restoreAssistantDockAfterTour must NOT reopen a user-minimized dock
      dockState.restoreAssistantDockAfterTour();
      assert.equal(
        dockState.getAssistantDockMinimized(),
        true,
        'manual user minimize must remain minimized'
      );

      // Reopen dock, auto-minimize via tour, then verify closeGuideTour restores it
      dockState.setAssistantDockMinimized(false);
      assert.equal(dockState.getAssistantDockMinimized(), false);
      const { mod: mod2 } = loadSpotlightModule(dockState, {
        findGuideTarget: (id: string) => (id === 'satchel-entry' ? targetEl : null)
      });
      await mod2.startGuideTour({
        steps: [
          { target: 'satchel-entry', caption: 'Step 1' },
          { target: 'forge-recipes', caption: 'Step 2' }
        ],
        assistant: 'Ciel',
        navigate: noop
      });
      assert.equal(dockState.getAssistantDockMinimized(), true);
      assert.equal(dockState.getAssistantDockAutoMinimizedByTour(), true);

      // Starting a tour whose Step 1 is missing calls closeGuideTour on the previous active tour
      await mod2.startGuideTour({
        steps: [
          { target: 'forge-recipes', caption: 'Missing target' },
          { target: 'satchel-entry', caption: 'Step 2' }
        ],
        assistant: 'Ciel',
        navigate: noop
      });
      assert.equal(
        dockState.getAssistantDockMinimized(),
        false,
        'auto-minimized dock restores when tour closes'
      );
      assert.equal(dockState.getAssistantDockAutoMinimizedByTour(), false);
    }
  );
});

test('Peek Pill subtitle prioritizes Ciel live commentary and Working on it over static Tap <target>', () => {
  const source = read('containers/App/AssistantDock/index.tsx');
  assert.match(source, /export function formatAssistantPeekSubtitle/);
  const dockIndexMod = compile('src/containers/App/AssistantDock/index.tsx', {
    react: {
      default: {},
      useEffect: noop,
      useLayoutEffect: noop,
      useRef: () => ({ current: null }),
      useState: (v: any) => [typeof v === 'function' ? v() : v, noop],
      useSyncExternalStore: () => null
    },
    'react-dom': { createPortal: (n: any) => n },
    'react-router-dom': { useLocation: () => ({ pathname: '/' }), useNavigate: () => noop },
    '@emotion/css': { css, keyframes: () => 'anim' },
    '~/constants/css': { Color },
    '~/constants/appShell': { APP_SHELL_FIXED_BOTTOM_OFFSET_STYLE: '6rem' },
    '~/constants/defaultValues': {
      CHAT_ID_BASE_NUMBER: 100000,
      ZERO_TWINKLE_ID: 1,
      CIEL_TWINKLE_ID: 2,
      mb: 1_000_000,
      returnMaxUploadSize: () => 500_000_000
    },
    '~/constants/chatReactions': { getChatReaction: () => null },
    '~/contexts': { useAppContext: noop, useChatContext: noop, useKeyContext: noop },
    '~/helpers': { isMobile: () => false },
    '~/helpers/uiScale': { uiScale: () => 1 },
    '~/components/Icon': () => null,
    '~/components/Loading': () => null,
    '~/components/AssistantFace': () => null,
    '~/components/Texts/RichText': () => null,
    '~/containers/Chat/Message/MessageBody/SponsoredHelpCard': () => null,
    '~/components/SponsoredHelp/WandCard': () => null,
    '~/containers/Chat/Message/MessageBody/TextMessage/ThinkingIndicator': {
      latestThoughtLine: () => ''
    },
    '~/containers/Chat/Body/MessagesContainer/MessageInput/AgentSuggestions': () => null,
    '~/helpers/websiteAgentPage': { WEBSITE_AGENT_UI_ATTRIBUTE: 'data-website-agent-ui' },
    '~/helpers/aiVoiceCall': {
      aiVoiceSession: { subscribe: () => noop, getSnapshot: () => ({ phase: 'text' }) },
      startAiVoiceCall: noop,
      endAiVoiceCall: noop,
      updateAiVoiceContext: noop,
      AI_VOICE_RESUME_MICROPHONE: 'resume'
    },
    '../WebsiteAgentSpotlight': {
      useGuideSpotlightState: () => ({ active: false, targetLabel: '', targetNearBottom: false }),
      useWebsiteAgentOverlayActive: () => false
    },
    './frame': { EnergyChip: () => null, useDraggableWindow: noop },
    './AssistantReplyView': { default: () => null, AssistantReplyNotice: () => null },
    './askIdeas': { askIdeasFor: () => [] },
    './conversationStore': {
      attachAssistantConversationListeners: () => noop,
      ensureAssistantReplyForSession: noop,
      getAssistantTranscript: () => [],
      subscribeAssistantReplies: () => noop
    },
    './dockState': loadDockState(),
    './useAssistantConversation': () => ({}),
    '../QuickAsk/AssistantModeBar': () => null,
    '../QuickAsk/assistantMode': { useAssistantMode: () => ({ mode: 'saved', saveMode: noop }) },
    '../QuickAsk/state': { openQuickAsk: noop },
    '~/helpers/hooks/useUserPlace': () => {}
  });

  const { formatAssistantPeekSubtitle } = dockIndexMod;
  assert.equal(
    formatAssistantPeekSubtitle({
      voicePhase: 'text',
      replyText: 'Start by tapping **Satchel & Forge** to inspect your dust!',
      replying: false,
      guideSpotlightActive: true,
      guideTargetLabel: 'Satchel & Forge'
    }),
    'Start by tapping Satchel & Forge to inspect your dust!'
  );
  assert.equal(
    formatAssistantPeekSubtitle({
      voicePhase: 'text',
      replyText: '',
      replying: true,
      guideSpotlightActive: true,
      guideTargetLabel: 'Satchel & Forge'
    }),
    'Working on it…'
  );
  assert.equal(
    formatAssistantPeekSubtitle({
      voicePhase: 'text',
      replyText: '',
      replying: false,
      guideSpotlightActive: true,
      guideTargetLabel: 'Satchel & Forge'
    }),
    'Tap Satchel & Forge'
  );
  assert.equal(
    formatAssistantPeekSubtitle({
      voicePhase: 'voice',
      voiceSpeaking: true,
      replyText: 'Ignored during voice',
      guideSpotlightActive: true,
      guideTargetLabel: 'Satchel & Forge'
    }),
    'Speaking'
  );
});

test('narrow viewport breakpoint is aligned to 767px across Spotlight, AssistantDock, and QuickAskWindow', () => {
  for (const file of [
    'containers/App/WebsiteAgentSpotlight.tsx',
    'containers/App/AssistantDock/index.tsx',
    'containers/App/QuickAsk/QuickAskWindow.tsx'
  ]) {
    const src = read(file);
    assert.doesNotMatch(src, /innerWidth\s*<=\s*640/, `${file} must not use stale 640px breakpoint`);
    assert.match(src, /ASSISTANT_DOCK_NARROW_MAX_WIDTH/, `${file} uses canonical 767px breakpoint`);
  }
  const dockStateSrc = read('containers/App/AssistantDock/dockState.ts');
  assert.match(dockStateSrc, /export const ASSISTANT_DOCK_NARROW_MAX_WIDTH = 767;/);
});

test('programmatic nudges are suppressed while dragging the dock and guarded in useDraggableWindow & DockWindow', () => {
  const dockState = loadDockState();
  dockState.openAssistantDock('Ciel');
  const nudged: Array<{ x: number; y: number }> = [];
  dockState.subscribeAssistantDockPosition((pos: { x: number; y: number }) =>
    nudged.push(pos)
  );

  withFakeBrowser(
    {
      innerWidth: 1280,
      innerHeight: 900,
      dockRect: makeRect(908, 70, 360, 450),
      rafMode: 'none'
    },
    () => {
      dockState.setAssistantDockDragging(true);
      assert.equal(dockState.getAssistantDockDragging(), true);
      assert.equal(
        dockState.nudgeAssistantDockAwayFrom(makeRect(960, 180, 160, 44)),
        false,
        'nudge must early-return false while user is actively dragging'
      );
      assert.equal(nudged.length, 0);

      // Closing or resetting dock clears dragging state cleanly
      dockState.closeAssistantDock();
      assert.equal(dockState.getAssistantDockDragging(), false);
      dockState.openAssistantDock('Ciel');

      assert.equal(
        dockState.nudgeAssistantDockAwayFrom(makeRect(960, 180, 160, 44)),
        true,
        'nudge succeeds once not dragging'
      );
      assert.deepEqual(nudged, [{ x: 12, y: 70 }]);
    }
  );

  // Structural guard checks in frame.tsx and AssistantDock/index.tsx
  const frameSrc = read('containers/App/AssistantDock/frame.tsx');
  assert.match(frameSrc, /const draggingRef = useRef\(false\);/);
  assert.match(frameSrc, /if \(draggingRef\.current\) return;/);
  const dockIndexSrc = read('containers/App/AssistantDock/index.tsx');
  assert.match(dockIndexSrc, /setAssistantDockDragging\(dragging\)/);
  assert.match(dockIndexSrc, /setAssistantDockDragging\(false\)/);
  assert.match(dockIndexSrc, /if \(draggingRef\.current\) return;\s*setPosition\(nextPosition\);/);
});

test('scroll-settle watcher keeps a single active rAF and cancels cleanly on replacement or dismissal', async () => {
  const dockState = loadDockState();
  dockState.openAssistantDock('Ciel');
  const nudged: Array<{ x: number; y: number }> = [];
  dockState.subscribeAssistantDockPosition((pos: { x: number; y: number }) =>
    nudged.push(pos)
  );
  const targetA = {
    isConnected: true,
    scrollIntoView: noop,
    getBoundingClientRect: () => makeRect(960, 180, 160, 44)
  };
  const targetB = {
    isConnected: true,
    scrollIntoView: noop,
    getBoundingClientRect: () => makeRect(980, 220, 160, 44)
  };

  await withFakeBrowser(
    {
      innerWidth: 1280,
      innerHeight: 900,
      dockRect: makeRect(908, 70, 360, 450),
      rafMode: 'queue'
    },
    async (ctx) => {
      const { mod } = loadSpotlightModule(dockState);
      await mod.showGuideSpotlight({
        target: 'satchel-entry',
        element: targetA as any,
        caption: 'First spotlight',
        assistant: 'Ciel'
      });
      assert.equal(ctx.pendingRafCount, 1, 'exactly one rAF queued');

      // Starting a second spotlight cancels the first watcher's rAF immediately
      await mod.showGuideSpotlight({
        target: 'forge-recipes',
        element: targetB as any,
        caption: 'Second spotlight',
        assistant: 'Ciel'
      });
      assert.deepEqual(ctx.cancelledRafIds, [1], 'prior scroll-settle rAF cancelled');
      assert.equal(ctx.pendingRafCount, 1, 'still only one active watcher');

      // Dismissing cancels the active watcher's rAF immediately and prevents any stale nudge
      mod.dismissWebsiteAgentPrompts();
      assert.deepEqual(ctx.cancelledRafIds, [1, 2], 'active scroll-settle rAF cancelled on finish');
      assert.equal(ctx.pendingRafCount, 0);
      ctx.flushRaf(5);
      assert.equal(nudged.length, 0, 'cancelled watcher never triggers a nudge');
    }
  );
});

test('minimizeAssistantDockForTour is a no-op when no assistant dock is open', () => {
  const dockState = loadDockState();
  assert.equal(dockState.getAssistantDock(), null);
  assert.equal(dockState.minimizeAssistantDockForTour(), false);
  assert.equal(dockState.getAssistantDockMinimized(), false);
  assert.equal(dockState.getAssistantDockAutoMinimizedByTour(), false);

  dockState.openAssistantDock('Ciel');
  assert.equal(dockState.minimizeAssistantDockForTour(), true);
  assert.equal(dockState.getAssistantDockMinimized(), true);
  assert.equal(dockState.getAssistantDockAutoMinimizedByTour(), true);
});
