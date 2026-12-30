import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  ArtifactWorkspaceShell,
  SourceCodeView,
  SourceDiffView,
  clampConversationWidth,
  computeSourceDiff,
  formatUnifiedDiff,
  resolveConversationVisibility,
  resolvePrismLanguage,
  shouldRenderWorkspaceTabs,
  sliceTokens,
  tokenizeLines
} from '../src/components/ArtifactWorkspace';
import * as legacyLiveDiff from '../src/containers/Build/PreviewPanel/LiveCode/liveDiff';
import * as legacyHighlight from '../src/containers/Build/PreviewPanel/LiveCode/highlight';
import LegacyLiveCodeEditor from '../src/containers/Build/PreviewPanel/LiveCode';
import { LiveCodeEditor } from '../src/components/ArtifactWorkspace/LiveCodeDiffView';
import {
  buildConceptLabWorkspaceTabs,
  formatConceptLabFilename
} from '../src/components/ConceptLab/workspaceHelpers';

const ROOT = path.resolve(import.meta.dirname, '..');

test('ArtifactWorkspaceShell pure helpers enforce width clamping, tab gating, and mobile sheet visibility', () => {
  assert.equal(clampConversationWidth(120, 1280), 288);
  assert.equal(clampConversationWidth(900, 1280), 640);
  assert.equal(clampConversationWidth(400, 1280), 400);

  const oneTab = [{ id: 'preview', label: 'Preview' }];
  const twoTabs = [
    { id: 'preview', label: 'Preview' },
    { id: 'code', label: 'Code' }
  ];
  assert.equal(shouldRenderWorkspaceTabs(undefined, 'page', true), false);
  assert.equal(shouldRenderWorkspaceTabs(oneTab, 'page', true), false);
  assert.equal(
    shouldRenderWorkspaceTabs(twoTabs, 'inline-expandable', false),
    false
  );
  assert.equal(
    shouldRenderWorkspaceTabs(twoTabs, 'inline-expandable', true),
    true
  );
  assert.equal(shouldRenderWorkspaceTabs(twoTabs, 'page', false), true);

  // Desktop: conversation visible when expanded & not fullscreen
  assert.equal(
    resolveConversationVisibility({
      isExpanded: true,
      hasConversation: true,
      narrow: false,
      sheetOpen: false,
      fullscreen: false
    }),
    true
  );
  assert.equal(
    resolveConversationVisibility({
      isExpanded: true,
      hasConversation: true,
      narrow: false,
      sheetOpen: false,
      fullscreen: true
    }),
    false
  );
  // Mobile (< 800px): conversation only visible when slide-up sheet is open
  assert.equal(
    resolveConversationVisibility({
      isExpanded: true,
      hasConversation: true,
      narrow: true,
      sheetOpen: false,
      fullscreen: false
    }),
    false
  );
  assert.equal(
    resolveConversationVisibility({
      isExpanded: true,
      hasConversation: true,
      narrow: true,
      sheetOpen: true,
      fullscreen: false
    }),
    true
  );
});

test('ArtifactWorkspaceShell renders inline-expandable <dialog> with zero reparenting, progressive tabs, and dialog-local portalContainer', () => {
  const tabs = [
    { id: 'preview', label: 'Preview', icon: 'eye' },
    { id: 'code', label: 'Code', icon: 'code' },
    { id: 'changes', label: 'Changes', icon: 'exchange-alt' }
  ];

  const collapsedHtml = renderToStaticMarkup(
    React.createElement(ArtifactWorkspaceShell, {
      mode: 'inline-expandable',
      title: 'Gravity Toy',
      expanded: false,
      tabs,
      activeTabId: 'preview',
      inlineFooterSlot: React.createElement(
        'button',
        { type: 'button' },
        'Ask about this'
      ),
      stageSlot: React.createElement(
        'div',
        { 'data-testid': 'stage-frame' },
        'Preview Frame'
      )
    })
  );

  assert.match(
    collapsedHtml,
    /<dialog[^>]+data-workspace-mode="inline-expandable"/
  );
  assert.match(collapsedHtml, /role="region"/);
  assert.doesNotMatch(collapsedHtml, /aria-modal="true"/);
  assert.match(collapsedHtml, /aria-label="Open workspace"/);
  assert.match(collapsedHtml, /Ask about this/);
  assert.match(collapsedHtml, /data-testid="stage-frame"/);
  assert.match(collapsedHtml, /data-artifact-workspace-portal="true"/);
  // Progressive tabs stay hidden while collapsed
  assert.doesNotMatch(collapsedHtml, /role="tablist"/);

  const expandedHtml = renderToStaticMarkup(
    React.createElement(ArtifactWorkspaceShell, {
      mode: 'inline-expandable',
      title: 'Gravity Toy',
      badge: 'v2',
      expanded: true,
      tabs,
      activeTabId: 'code',
      versionNav: {
        onPrev: () => {},
        onNext: () => {},
        versionLabel: 'v2'
      },
      onReload: () => {},
      headerActions: React.createElement(
        'button',
        { type: 'button' },
        'Continue in Lumine'
      ),
      conversationSlot: React.createElement('div', null, 'Zero Chat Rail'),
      stageSlot: React.createElement(
        'div',
        { 'data-testid': 'stage-frame' },
        'Preview Frame'
      )
    })
  );

  assert.match(expandedHtml, /<dialog[^>]+aria-modal="true"/);
  assert.match(expandedHtml, /role="dialog"/);
  assert.match(expandedHtml, /Zero Chat Rail/);
  assert.match(expandedHtml, /role="separator"/);
  assert.match(expandedHtml, /role="tablist"/);
  assert.match(expandedHtml, /aria-selected="true"[^>]*>.*Code/);
  assert.match(expandedHtml, /aria-label="Previous version"/);
  assert.match(expandedHtml, /aria-label="Next version"/);
  assert.match(expandedHtml, /aria-label="Reload preview"/);
  assert.match(expandedHtml, /aria-label="Fullscreen"/);
  assert.match(expandedHtml, /aria-label="Close workspace"/);
  assert.match(expandedHtml, /Continue in Lumine/);
  assert.match(expandedHtml, /data-artifact-workspace-portal="true"/);
});

test('ArtifactWorkspaceShell mode="page" renders full split shell WITHOUT <dialog> so document.body portals remain unobstructed', () => {
  const html = renderToStaticMarkup(
    React.createElement(ArtifactWorkspaceShell, {
      mode: 'page',
      title: 'Sky Drift Arena',
      subtitle: 'Main v4',
      versionNav: {
        onHistory: () => {},
        historyLabel: 'Version history'
      },
      onReload: () => {},
      tabs: [
        { id: 'preview', label: 'Preview' },
        { id: 'code', label: 'Code' },
        { id: 'changes', label: 'Changes' },
        { id: 'manual', label: 'Manual' }
      ],
      activeTabId: 'preview',
      headerActions: React.createElement(
        'button',
        { type: 'button' },
        'Publish'
      ),
      conversationSlot: React.createElement('div', null, 'ProjectChannel'),
      stageSlot: React.createElement('div', null, 'Build PreviewPanel')
    })
  );

  assert.doesNotMatch(html, /<dialog\b/);
  assert.match(html, /data-workspace-mode="page"/);
  assert.match(html, /ProjectChannel/);
  assert.match(html, /Build PreviewPanel/);
  assert.match(html, /role="separator"/);
  assert.match(
    html,
    /aria-label="Version history" title="Version history"[^>]*><span>History<\/span>/
  );
  assert.doesNotMatch(html, /Previous version/);
  assert.match(html, /Publish/);
  assert.match(html, /Manual/);
  assert.match(html, /data-artifact-workspace-portal="true"/);

  // Single-tab page omits tablist chrome
  const singleTabHtml = renderToStaticMarkup(
    React.createElement(ArtifactWorkspaceShell, {
      mode: 'page',
      title: 'Solo Preview',
      tabs: [{ id: 'preview', label: 'Preview' }],
      activeTabId: 'preview',
      stageSlot: React.createElement('div', null, 'Only Preview')
    })
  );
  assert.doesNotMatch(singleTabHtml, /role="tablist"/);
});

test('LiveCodeDiffView computes diffs, highlights HTML/JS, renders SourceCodeView & SourceDiffView, and keeps legacy Build re-exports intact', () => {
  // Re-export identity check for zero breaking Build Studio imports
  assert.equal(legacyLiveDiff.computeSourceDiff, computeSourceDiff);
  assert.equal(legacyHighlight.tokenizeLines, tokenizeLines);
  assert.equal(LegacyLiveCodeEditor, LiveCodeEditor);

  assert.equal(resolvePrismLanguage('html'), 'markup');
  assert.equal(resolvePrismLanguage('js'), 'javascript');
  assert.equal(resolvePrismLanguage('ts'), 'typescript');

  const prevHtml = '<main>\n  <h1>Hello</h1>\n  <p>Count: 0</p>\n</main>';
  const nextHtml =
    '<main>\n  <h1>Hello World</h1>\n  <p>Count: 0</p>\n  <button>+1</button>\n</main>';

  const diff = computeSourceDiff(prevHtml, nextHtml);
  assert.equal(diff.hasChanges, true);
  assert.equal(diff.isInitial, false);
  assert.deepEqual(diff.stats, { added: 2, removed: 1 });
  assert.equal(
    diff.rows.some((row) => row.kind === 'added' && row.modified),
    true
  );

  const unchanged = computeSourceDiff(nextHtml, nextHtml);
  assert.equal(unchanged.hasChanges, false);
  assert.deepEqual(unchanged.stats, { added: 0, removed: 0 });
  assert.equal(formatUnifiedDiff(nextHtml, nextHtml), '');

  const unified = formatUnifiedDiff(prevHtml, nextHtml, 'counter.html');
  assert.match(unified, /^--- a\/counter\.html\n\+\+\+ b\/counter\.html/m);
  assert.match(unified, /^-  <h1>Hello<\/h1>$/m);
  assert.match(unified, /^\+  <h1>Hello World<\/h1>$/m);
  assert.match(unified, /^\+  <button>\+1<\/button>$/m);

  const tokens = tokenizeLines(nextHtml, 'html');
  assert.equal(tokens.length, 5);
  const sliced = sliceTokens(tokens[1], 6);
  assert.equal(
    sliced.map((t) => t.text).join(''),
    '  <h1>'
  );

  const codeMarkup = renderToStaticMarkup(
    React.createElement(SourceCodeView, {
      code: nextHtml,
      filePath: 'counter.html',
      language: 'html'
    })
  );
  assert.match(codeMarkup, /data-testid="artifact-source-code-view"/);
  assert.match(codeMarkup, /counter\.html/);
  assert.match(codeMarkup, /5 lines/);
  assert.match(codeMarkup, /Copy/);

  const diffMarkup = renderToStaticMarkup(
    React.createElement(SourceDiffView, {
      previousCode: prevHtml,
      currentCode: nextHtml,
      filePath: 'counter.html',
      language: 'html'
    })
  );
  assert.match(diffMarkup, /data-testid="artifact-source-diff-view"/);
  assert.match(diffMarkup, /\+2/);
  assert.match(diffMarkup, /−1/);
  assert.match(diffMarkup, /data-kind="removed"/);
  assert.match(diffMarkup, /data-kind="added"/);

  const emptyDiffMarkup = renderToStaticMarkup(
    React.createElement(SourceDiffView, {
      previousCode: nextHtml,
      currentCode: nextHtml,
      filePath: 'counter.html'
    })
  );
  assert.match(emptyDiffMarkup, /No code changes between these versions\./);
});

test('ConceptLabModal delegates to ArtifactWorkspaceShell inline-expandable mode with zero-reparenting Preview and progressive Code/Changes tabs', () => {
  assert.deepEqual(buildConceptLabWorkspaceTabs({ html: null }), []);
  assert.deepEqual(
    buildConceptLabWorkspaceTabs({ html: '<main>v1</main>' }).map((t) => t.id),
    ['preview', 'code']
  );
  assert.deepEqual(
    buildConceptLabWorkspaceTabs({
      html: '<main>v2</main>',
      previousHtml: '<main>v1</main>'
    }).map((t) => t.id),
    ['preview', 'code', 'changes']
  );
  assert.equal(
    formatConceptLabFilename('Bead Swap Invariant Lab!'),
    'bead-swap-invariant-lab.html'
  );
  assert.equal(formatConceptLabFilename('   '), 'artifact.html');

  // Verify shell rendering with ConceptLab's progressive tab builder
  const tabsWithChanges = buildConceptLabWorkspaceTabs({
    html: '<main>v2</main>',
    previousHtml: '<main>v1</main>'
  });
  const markupWithChanges = renderToStaticMarkup(
    React.createElement(ArtifactWorkspaceShell, {
      mode: 'inline-expandable',
      title: 'Bead Swap Lab',
      expanded: true,
      tabs: tabsWithChanges,
      activeTabId: 'changes',
      stageSlot: React.createElement(
        React.Fragment,
        null,
        React.createElement(
          'div',
          { style: { display: 'none' }, 'data-testid': 'lab-frame' },
          'Live Sandbox'
        ),
        React.createElement(SourceDiffView, {
          previousCode: '<main>v1</main>',
          currentCode: '<main>v2</main>',
          filePath: formatConceptLabFilename('Bead Swap Lab'),
          language: 'markup'
        })
      )
    })
  );
  assert.match(markupWithChanges, /<dialog[^>]+aria-modal="true"/);
  assert.match(markupWithChanges, /data-testid="lab-frame"/);
  assert.match(markupWithChanges, /data-testid="artifact-source-diff-view"/);
  assert.match(markupWithChanges, />Preview</);
  assert.match(markupWithChanges, />Code</);
  assert.match(markupWithChanges, />Changes</);

  // Source-level contract checks on ConceptLabModal & ConceptLabCard
  const modalSource = fs.readFileSync(
    path.join(ROOT, 'src/components/ConceptLab/ConceptLabModal.tsx'),
    'utf8'
  );
  assert.match(modalSource, /<ArtifactWorkspaceShell/);
  assert.match(modalSource, /mode="inline-expandable"/);
  assert.match(
    modalSource,
    /display:\s*effectiveTab === 'preview' \? 'block' : 'none'/
  );
  assert.match(modalSource, /<SourceCodeView/);
  assert.match(modalSource, /<SourceDiffView/);
  assert.match(modalSource, /closeSheet\(\)/);

  const cardSource = fs.readFileSync(
    path.join(ROOT, 'src/components/ConceptLab/ConceptLabCard.tsx'),
    'utf8'
  );
  assert.match(cardSource, /previousHtml={previousHtml}/);
  assert.match(cardSource, /html={html}/);
  assert.match(cardSource, /<ConceptLabFrame/);

  const frameSource = fs.readFileSync(
    path.join(ROOT, 'src/components/ConceptLab/ConceptLabFrame.tsx'),
    'utf8'
  );
  assert.match(frameSource, /sandbox="allow-scripts"/);
});

test('ArtifactWorkspaceShell stability, nested portal Escape guard, and Opus mobile sheet polish', () => {
  const shellSource = fs.readFileSync(
    path.join(ROOT, 'src/components/ArtifactWorkspace/ArtifactWorkspaceShell.tsx'),
    'utf8'
  );
  const stylesSource = fs.readFileSync(
    path.join(ROOT, 'src/components/ArtifactWorkspace/styles.ts'),
    'utf8'
  );
  const diffSource = fs.readFileSync(
    path.join(
      ROOT,
      'src/components/ArtifactWorkspace/LiveCodeDiffView/SourceDiffView.tsx'
    ),
    'utf8'
  );

  // <dialog> useLayoutEffect only depends on [isPage, isExpanded]
  assert.match(shellSource, /\}, \[isPage, isExpanded\]\);/);
  // Nested modal Escape guard inside <dialog>
  assert.match(
    shellSource,
    /if \(portalContainer && portalContainer\.childElementCount > 0\)/
  );
  // Reset dragging on narrow transition + page-mode unmount fullscreen cleanup
  assert.match(shellSource, /if \(narrow\) \{\s*setDragging\(false\);\s*\}/);
  // Visible mobile sheet grabber handle + .shade scoped inside .stage + min(60%, 520px) height cap
  assert.match(shellSource, /className="aw-sheet-handle"/);
  assert.match(shellSource, /className="aw-sheet-pill"/);
  assert.match(
    shellSource,
    /className="stage"[\s\S]*className="shade"/
  );
  assert.match(stylesSource, /height: min\(60%, 520px\);/);
  assert.match(stylesSource, /isolation: isolate;/);
  assert.match(stylesSource, /z-index: 10;/);
  assert.match(diffSource, /padding-bottom: 8px;/);
  // ConceptLab Changes tab uses code-branch matching Build Studio
  const labTabs = buildConceptLabWorkspaceTabs({
    html: '<main>v2</main>',
    previousHtml: '<main>v1</main>'
  });
  const changesTab = labTabs.find((t) => t.id === 'changes');
  assert.equal(changesTab?.icon, 'code-branch');
});
