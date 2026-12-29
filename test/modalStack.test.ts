import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { Z_INDEX } from '../src/constants/zIndex';
import {
  createModalStack,
  shouldUseModalBodyBottomBorder
} from '../src/helpers/modalStack';
import { lockBodyScroll } from '../src/helpers/bodyScrollLock';

test('z-index bands maintain strict global hierarchy without 32-bit overflow', () => {
  assert.ok(Z_INDEX.header < Z_INDEX.mobileNav);
  assert.ok(Z_INDEX.mobileNavOverlay < Z_INDEX.mobileMenu);
  assert.ok(Z_INDEX.mobileMenu < Z_INDEX.fullscreenActivity);
  assert.ok(Z_INDEX.fullscreenActivity < Z_INDEX.fullscreenActivityNested);
  assert.ok(Z_INDEX.fullscreenActivityNested < Z_INDEX.modalBase);
  assert.ok(Z_INDEX.modalMax < Z_INDEX.popover);
  assert.ok(Z_INDEX.popover < Z_INDEX.dropdown);
  assert.ok(Z_INDEX.dropdown < Z_INDEX.socialChallengeBar);
  assert.ok(Z_INDEX.socialChallengeBar < Z_INDEX.assistantDock);
  assert.ok(Z_INDEX.assistantDock < Z_INDEX.aboveAssistantModalBase);
  assert.ok(Z_INDEX.aboveAssistantModalMax < Z_INDEX.fatalRecoveryOverlay);
  assert.equal(Z_INDEX.fatalRecoveryOverlay, 2_147_483_647);
});

test('deep nested flow (Wordle -> Overview -> WordModal -> WordBattle -> Satchel -> AICard -> Confirm) layers strictly in LIFO open order', () => {
  const stack = createModalStack();
  const names = [
    'WordleModal',
    'OverviewModal',
    'WordModal',
    'WordBattle',
    'SatchelModal',
    'AICardModal',
    'ConfirmModal'
  ];
  const ids: number[] = [];
  const zIndices: number[] = [];

  for (const _name of names) {
    const id = stack.allocateId();
    const openOrder = stack.allocateOpenOrder();
    const z = stack.register(id, { openOrder, tier: 'normal' });
    ids.push(id);
    zIndices.push(z);
    assert.equal(stack.isTopModal(id), true);
  }

  for (let i = 1; i < zIndices.length; i++) {
    assert.ok(
      zIndices[i] > zIndices[i - 1],
      `${names[i]} (${zIndices[i]}) must layer above ${names[i - 1]} (${zIndices[i - 1]})`
    );
  }
  assert.ok(zIndices[zIndices.length - 1] < Z_INDEX.assistantDock);

  // Closing top-down via Escape hands ownership strictly in LIFO order.
  for (let i = ids.length - 1; i >= 0; i--) {
    assert.equal(stack.getTopModalId(), ids[i]);
    for (let j = 0; j < i; j++) {
      assert.equal(stack.isTopModal(ids[j]), false);
    }
    stack.unregister(ids[i]);
  }
  assert.equal(stack.getOpenCount(), 0);
  assert.equal(stack.getTopModalId(), null);
});

test('always-mounted modal reopened while a later-mounted modal is open layers ON TOP and owns Escape', () => {
  const stack = createModalStack();

  // Modal A mounts at app startup (low id = 1) while closed.
  const alwaysMountedId = stack.allocateId();
  // Later, Modal B mounts and opens (higher id = 2).
  const dynamicId = stack.allocateId();
  const dynamicZ = stack.register(dynamicId, {
    openOrder: stack.allocateOpenOrder()
  });

  // Now Modal A opens from inside Modal B (fresh openOrder!).
  const alwaysMountedZ = stack.register(alwaysMountedId, {
    openOrder: stack.allocateOpenOrder()
  });

  assert.ok(alwaysMountedZ > dynamicZ);
  assert.equal(stack.isTopModal(alwaysMountedId), true);
  assert.equal(stack.isTopModal(dynamicId), false);

  // Close Modal A, open Modal C, then reopen Modal A again.
  stack.unregister(alwaysMountedId);
  assert.equal(stack.isTopModal(dynamicId), true);

  const modalCId = stack.allocateId();
  const modalCZ = stack.register(modalCId, {
    openOrder: stack.allocateOpenOrder()
  });
  const alwaysMountedReopenZ = stack.register(alwaysMountedId, {
    openOrder: stack.allocateOpenOrder()
  });
  assert.ok(alwaysMountedReopenZ > modalCZ);
  assert.equal(stack.isTopModal(alwaysMountedId), true);
});

test('out-of-order close never causes z-index collisions and resets cleanly when stack empties', () => {
  const stack = createModalStack();
  const a = stack.allocateId();
  const b = stack.allocateId();
  const c = stack.allocateId();

  const zA = stack.register(a, { openOrder: stack.allocateOpenOrder() });
  const zB = stack.register(b, { openOrder: stack.allocateOpenOrder() });
  assert.ok(zB > zA);

  // Close lower modal A while B stays open.
  stack.unregister(a);
  assert.equal(stack.getZIndex(b), zB);

  // Open C while B is open: C must be strictly above B (no collision!).
  const zC = stack.register(c, { openOrder: stack.allocateOpenOrder() });
  assert.ok(zC > zB);
  assert.equal(stack.isTopModal(c), true);

  // Empty stack -> next modal resets cleanly to modalBase.
  stack.unregister(b);
  stack.unregister(c);
  assert.equal(stack.getOpenCount(), 0);

  const fresh = stack.allocateId();
  const zFresh = stack.register(fresh, {
    openOrder: stack.allocateOpenOrder()
  });
  assert.equal(zFresh, Z_INDEX.modalBase);
});

test('simultaneous parent + child mount preserves parent < child ordering despite bottom-up layout effects', () => {
  const stack = createModalStack();
  let notifications = 0;
  stack.subscribe(() => {
    notifications += 1;
  });

  // Render runs top-down: grandparent -> parent -> child.
  const gpId = stack.allocateId();
  const gpOrder = stack.allocateOpenOrder();
  const parentId = stack.allocateId();
  const parentOrder = stack.allocateOpenOrder();
  const childId = stack.allocateId();
  const childOrder = stack.allocateOpenOrder();

  // React runs useLayoutEffect bottom-up: child -> parent -> grandparent.
  stack.register(childId, { openOrder: childOrder });
  stack.register(parentId, { openOrder: parentOrder });
  stack.register(gpId, { openOrder: gpOrder });

  const gpZ = stack.getZIndex(gpId)!;
  const parentZ = stack.getZIndex(parentId)!;
  const childZ = stack.getZIndex(childId)!;

  assert.ok(gpZ < parentZ, `grandparent (${gpZ}) < parent (${parentZ})`);
  assert.ok(parentZ < childZ, `parent (${parentZ}) < child (${childZ})`);
  assert.equal(stack.isTopModal(childId), true);
  assert.equal(stack.isTopModal(parentId), false);
  assert.equal(stack.isTopModal(gpId), false);
  assert.ok(notifications >= 3);
});

test('aboveAssistant tier floats above assistant dock and normal modals, and stacks monotonically', () => {
  const stack = createModalStack();
  const normalId = stack.allocateId();
  const normalZ = stack.register(normalId, {
    openOrder: stack.allocateOpenOrder(),
    tier: 'normal'
  });
  assert.ok(normalZ < Z_INDEX.assistantDock);

  const assistantChild1 = stack.allocateId();
  const assistantZ1 = stack.register(assistantChild1, {
    openOrder: stack.allocateOpenOrder(),
    tier: 'aboveAssistant'
  });
  assert.ok(assistantZ1 > Z_INDEX.assistantDock);
  assert.equal(stack.isTopModal(assistantChild1), true);

  // Even a child modal opened inside an aboveAssistant modal stays above it.
  const assistantChild2 = stack.allocateId();
  const assistantZ2 = stack.register(assistantChild2, {
    openOrder: stack.allocateOpenOrder(),
    tier: 'aboveAssistant'
  });
  assert.ok(assistantZ2 > assistantZ1);
  assert.equal(stack.isTopModal(assistantChild2), true);

  // Overlays/popovers stay above normal modals at popover tier, and elevate
  // cleanly above aboveAssistant modals without overflowing 32-bit signed int.
  assert.ok(
    stack.getOverlayZIndexAboveModals(Z_INDEX.dropdown) > assistantZ2
  );
  assert.ok(
    stack.getOverlayZIndexAboveModals(Z_INDEX.dropdown) <
      Z_INDEX.fatalRecoveryOverlay
  );

  stack.unregister(assistantChild2);
  stack.unregister(assistantChild1);
  assert.equal(
    stack.getOverlayZIndexAboveModals(Z_INDEX.dropdown),
    Z_INDEX.dropdown
  );
  assert.equal(stack.isTopModal(normalId), true);
});

test('stacked modals keep body scroll locked until the final modal closes', () => {
  const styles = new Map<string, { value: string; priority: string }>();
  const fakeBody = {
    style: {
      getPropertyValue: (prop: string) => styles.get(prop)?.value ?? '',
      getPropertyPriority: (prop: string) => styles.get(prop)?.priority ?? '',
      setProperty: (prop: string, value: string, priority = '') => {
        styles.set(prop, { value, priority });
      },
      removeProperty: (prop: string) => {
        styles.delete(prop);
      }
    }
  } as unknown as HTMLElement;

  const releaseWordBattle = lockBodyScroll(fakeBody);
  assert.equal(fakeBody.style.getPropertyValue('overflow-y'), 'hidden');

  const releaseSatchel = lockBodyScroll(fakeBody);
  assert.equal(fakeBody.style.getPropertyValue('overflow-y'), 'hidden');

  // Closing the top modal must NOT unlock body scroll while WordBattle is open.
  releaseSatchel();
  assert.equal(fakeBody.style.getPropertyValue('overflow-y'), 'hidden');

  // Closing the final modal restores body scroll.
  releaseWordBattle();
  assert.equal(fakeBody.style.getPropertyValue('overflow-y'), '');
});

test('capture-phase popover Escape closes the popover without closing an already-open parent modal', () => {
  interface ListenerEntry {
    handler: (event: {
      key: string;
      defaultPrevented: boolean;
      propagationStopped: boolean;
      preventDefault: () => void;
      stopPropagation: () => void;
    }) => void;
    capture: boolean;
  }
  const listeners: ListenerEntry[] = [];
  const doc = {
    addEventListener(
      _type: 'keydown',
      handler: ListenerEntry['handler'],
      capture = false
    ) {
      listeners.push({ handler, capture });
    },
    removeEventListener(
      _type: 'keydown',
      handler: ListenerEntry['handler'],
      capture = false
    ) {
      const idx = listeners.findIndex(
        (entry) => entry.handler === handler && entry.capture === capture
      );
      if (idx !== -1) listeners.splice(idx, 1);
    },
    dispatchEscape() {
      const event = {
        key: 'Escape',
        defaultPrevented: false,
        propagationStopped: false,
        preventDefault() {
          this.defaultPrevented = true;
        },
        stopPropagation() {
          this.propagationStopped = true;
        }
      };
      // Browser dispatches capture listeners on document before bubble listeners.
      for (const entry of listeners.filter((l) => l.capture)) {
        entry.handler(event);
      }
      if (event.propagationStopped) return event;
      for (const entry of listeners.filter((l) => !l.capture)) {
        entry.handler(event);
      }
      return event;
    }
  };

  const stack = createModalStack();
  const modalId = stack.allocateId();
  stack.register(modalId, { openOrder: stack.allocateOpenOrder() });

  let modalOpen = true;
  let popoverOpen = true;

  // Parent modal registers first in bubble phase (as Modal/index.tsx does).
  const onModalKeyDown: ListenerEntry['handler'] = (event) => {
    if (event.defaultPrevented || event.key !== 'Escape') return;
    if (!stack.isTopModal(modalId)) return;
    event.preventDefault();
    event.stopPropagation();
    modalOpen = false;
    stack.unregister(modalId);
  };
  doc.addEventListener('keydown', onModalKeyDown, false);

  // Popover opens AFTER the modal and registers in capture phase.
  const onPopoverKeyDown: ListenerEntry['handler'] = (event) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    popoverOpen = false;
    doc.removeEventListener('keydown', onPopoverKeyDown, true);
  };
  doc.addEventListener('keydown', onPopoverKeyDown, true);

  // First Escape closes only the popover; parent modal stays open.
  const firstEvent = doc.dispatchEscape();
  assert.equal(firstEvent.defaultPrevented, true);
  assert.equal(popoverOpen, false);
  assert.equal(modalOpen, true);
  assert.equal(stack.isTopModal(modalId), true);

  // Second Escape now reaches the bubble-phase modal listener and closes it.
  doc.dispatchEscape();
  assert.equal(modalOpen, false);
  assert.equal(stack.getOpenCount(), 0);
  doc.removeEventListener('keydown', onModalKeyDown, false);
});

test('popovers use capture-phase Escape listeners and Grammarbles modals portal cleanly into #modal', () => {
  const repoRoot = path.resolve(import.meta.dirname, '..');

  for (const relPath of [
    'src/components/AiEnergyRefillInfoButton.tsx',
    'src/components/DateCalendar.tsx',
    'src/components/ProfilePic/ActivityBadge.tsx',
    'src/containers/Home/GrammarGameModal/Quest/GoalsChip.tsx'
  ]) {
    const src = fs.readFileSync(path.join(repoRoot, relPath), 'utf8');
    assert.match(
      src,
      /document\.addEventListener\(\s*'keydown'\s*,\s*\w+\s*,\s*true\s*\)/,
      `${relPath} must register keydown listener in capture phase`
    );
    assert.match(
      src,
      /document\.removeEventListener\(\s*'keydown'\s*,\s*\w+\s*,\s*true\s*\)/,
      `${relPath} must remove keydown listener in capture phase`
    );
  }

  for (const relPath of [
    'src/containers/Home/GrammarGameModal/index.tsx',
    'src/containers/Home/GrammarGameModal/Quest/MarbleRunScreen.tsx',
    'src/containers/Home/GrammarGameModal/Quest/Run.tsx',
    'src/containers/Home/GrammarGameModal/Review/ChallengeModal.tsx',
    'src/containers/Home/GrammarGameModal/Review/ReportQuestionButton.tsx'
  ]) {
    const src = fs.readFileSync(path.join(repoRoot, relPath), 'utf8');
    assert.doesNotMatch(
      src,
      /\bportalTarget\b/,
      `${relPath} must not pass portalTarget into a lower stacking context`
    );
  }
});

test('shouldUseModalBodyBottomBorder only enables transparent bottom border for single non-zero lengths', () => {
  assert.equal(shouldUseModalBodyBottomBorder('0'), false);
  assert.equal(shouldUseModalBodyBottomBorder('0px'), false);
  assert.equal(shouldUseModalBodyBottomBorder('0.0rem'), false);
  assert.equal(shouldUseModalBodyBottomBorder('  '), false);
  assert.equal(shouldUseModalBodyBottomBorder('1rem 1.5rem'), false);
  assert.equal(shouldUseModalBodyBottomBorder('0.75rem'), true);
  assert.equal(shouldUseModalBodyBottomBorder('12px'), true);
});

test('Modal scrolling body avoids clamping tall children while preserving LegacyModalLayout, WordleModal, fullscreen centering, and Satchel mobile polish', () => {
  const repoRoot = path.resolve(import.meta.dirname, '..');

  const modalSrc = fs.readFileSync(
    path.join(repoRoot, 'src/components/Modal/index.tsx'),
    'utf8'
  );
  // Scope strictly to the Modal body scroll container's cx(css`...`, bodyClassName) call
  const bodyBlockStart = modalSrc.indexOf("overflow-y: ${allowOverflow ? 'visible' : 'auto'};");
  const bodyBlockEnd =
    bodyBlockStart >= 0 ? modalSrc.indexOf('bodyClassName', bodyBlockStart) : -1;
  assert.ok(
    bodyBlockStart >= 0 && bodyBlockEnd > bodyBlockStart && bodyBlockEnd - bodyBlockStart < 1200,
    'Modal body scroll container must merge its scroll styles with bodyClassName'
  );
  const modalBodyBlock = modalSrc.slice(bodyBlockStart, bodyBlockEnd);
  assert.match(
    modalBodyBlock,
    /align-items:\s*flex-start;/,
    'Modal body scroll container must use align-items: flex-start so tall children keep full scrollHeight'
  );
  assert.match(
    modalBodyBlock,
    /overscroll-behavior:\s*contain;/,
    'Modal body scroll container must contain overscroll'
  );

  // LegacyModalLayout must preserve pinned header/footer + internal <main> scrolling
  const legacySrc = fs.readFileSync(
    path.join(repoRoot, 'src/components/Modal/LegacyModalLayout.tsx'),
    'utf8'
  );
  const legacyBaseMatch = legacySrc.match(/const baseClassName = css`([^`]*)`/);
  assert.ok(legacyBaseMatch, 'LegacyModalLayout must define baseClassName');
  assert.match(
    legacyBaseMatch[1],
    /align-self:\s*stretch;\s*max-height:\s*100%;/,
    'LegacyModalLayout must stretch inside Modal body when not wrapped so <main> scrolls internally'
  );

  // WordleModal must measure/observe the Modal scrollport boundary and stretch on the game tab
  const wordleSrc = fs.readFileSync(
    path.join(repoRoot, 'src/containers/Chat/Modals/WordleModal/index.tsx'),
    'utf8'
  );
  assert.match(
    wordleSrc,
    /const boundaryEl = bodyEl\.parentElement \|\| bodyEl;/,
    'WordleModal must measure the Modal scrollport boundary for uiScale'
  );
  assert.match(
    wordleSrc,
    /alignSelf:\s*activeTab === 'game' \? 'stretch' : undefined/,
    'WordleModal must opt into alignSelf: stretch on the game tab'
  );

  // AttachmentDialog must preserve fullscreen vertical centering under align-items: flex-start
  const attachmentSrc = fs.readFileSync(
    path.join(repoRoot, 'src/containers/Chat/SharedMedia/AttachmentDialog.tsx'),
    'utf8'
  );
  assert.match(
    attachmentSrc,
    /min-height:\s*100%;/,
    'AttachmentDialog must set min-height: 100% for fullscreen vertical centering'
  );

  // Satchel window: its own body background, readable Retry, mobile 16px inputs, and stale recipe cleanup.
  // Everything inside the window lives in the workspace it shares with the /trade page.
  const satchelSrc = fs.readFileSync(
    path.join(repoRoot, 'src/components/Satchel/SatchelModal.tsx'),
    'utf8'
  );
  assert.match(
    satchelSrc,
    /bodyClassName=\{modalBodyCls\}/,
    'SatchelModal must pass its bodyClassName to Modal'
  );
  const workspaceSrc = fs.readFileSync(
    path.join(repoRoot, 'src/components/Satchel/TwinkleTradeWorkspace.tsx'),
    'utf8'
  );
  const shellMatch = workspaceSrc.match(/const modalShellCls = css`([^`]*)`/);
  assert.ok(shellMatch, 'The Satchel workspace must define modalShellCls');
  assert.match(
    shellMatch[1],
    /min-height:\s*100%;/,
    'The Satchel workspace shell must set min-height: 100%'
  );
  const searchMatch = workspaceSrc.match(/const searchInputCls = css`([^`]*)`/);
  assert.ok(searchMatch, 'The Satchel workspace must define searchInputCls');
  assert.match(
    searchMatch[1],
    /font-size:\s*16px;/,
    'The Satchel workspace search input must use 16px on mobile to prevent iOS Safari auto-zoom'
  );
  const switchSectionMatch = workspaceSrc.match(
    /function switchSection\([\s\S]*?\n  \}/
  );
  assert.ok(switchSectionMatch, 'The Satchel workspace must define switchSection');
  assert.match(
    switchSectionMatch[0],
    /setForgeRecipeSlug\(null\);/,
    'The Satchel workspace switchSection must clear stale forgeRecipeSlug when resetting scroll'
  );
  const retryBlockMatch = workspaceSrc.match(
    /<span>\{loadError\}<\/span>[\s\S]{0,400}<\/Button>/
  );
  assert.ok(retryBlockMatch, 'The Satchel workspace must render loadError Retry button');
  assert.match(
    retryBlockMatch[0],
    /variant="outline"/,
    'The Satchel workspace error Retry button must be dark text on white, readable on the pale red notice'
  );

  const forgeSrc = fs.readFileSync(
    path.join(repoRoot, 'src/components/Satchel/ForgeBench.tsx'),
    'utf8'
  );
  const forgeSelectMatch = forgeSrc.match(/select\s*\{([\s\S]*?\n    \})/);
  assert.ok(forgeSelectMatch, 'ForgeBench must style select element');
  assert.match(
    forgeSelectMatch[1],
    /font-size:\s*16px;/,
    'ForgeBench select must use 16px on mobile to prevent iOS Safari auto-zoom'
  );
});
