import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildSandboxedConceptLabSrcDoc,
  clampConceptLabHeight,
  readWebsiteAgentConceptLab,
  readWebsiteAgentLabCommand
} from '../src/helpers/conceptLab';
import {
  attachConceptLabToComposer,
  clearAttachedConceptLab,
  dispatchConceptLabCommand,
  getAttachedConceptLab,
  resetConceptLabStoreForTest,
  setLiveConceptLabState,
  subscribeConceptLabCommands
} from '../src/helpers/conceptLabStore';

test('readWebsiteAgentConceptLab parses valid lab settings and rejects malformed payloads', () => {
  const lab = readWebsiteAgentConceptLab(
    JSON.stringify({
      websiteAgentConceptLab: {
        id: 42,
        presentation: 'workspace',
        previousLabId: 40,
        sourceKind: 'zero_chat',
        persona: 'zero',
        title: 'Bead Swap Invariant Lab',
        subject: 'Combinatorics',
        summary: 'Swap neighboring beads.',
        actions: [{ id: 'show_hint', label: 'Show hint' }]
      }
    })
  );
  assert.ok(lab);
  assert.equal(lab!.id, 42);
  assert.equal(lab!.presentation, 'workspace');
  assert.equal(lab!.previousLabId, 40);
  const malformed = readWebsiteAgentConceptLab({
    websiteAgentConceptLab: { ...lab, previousLabId: 42, presentation: 'other' }
  });
  assert.equal(malformed?.previousLabId, undefined);
  assert.equal(malformed?.presentation, undefined);
  assert.equal(lab!.title, 'Bead Swap Invariant Lab');
  assert.equal(lab!.actions.length, 1);

  assert.equal(readWebsiteAgentConceptLab({ websiteAgentConceptLab: { id: 0, title: 'x' } }), null);
  assert.equal(readWebsiteAgentConceptLab({ websiteAgentConceptLab: { id: 5, title: '' } }), null);
  assert.equal(readWebsiteAgentConceptLab('not-json'), null);
});

test('readWebsiteAgentLabCommand validates action ids and payloads', () => {
  const cmd = readWebsiteAgentLabCommand({
    websiteAgentLabCommand: {
      labId: 42,
      action: 'show_hint',
      payload: { highlight: 'arcs' },
      issuedAt: 1765000000
    }
  });
  assert.ok(cmd);
  assert.equal(cmd!.labId, 42);
  assert.equal(cmd!.action, 'show_hint');
  assert.equal(
    readWebsiteAgentLabCommand({
      websiteAgentLabCommand: { action: 'bad action!!' }
    }),
    null
  );
});

test('buildSandboxedConceptLabSrcDoc injects strict nonce CSP and locked TwinkleLab bridge without mutating HTML attributes', () => {
  const srcDoc = buildSandboxedConceptLabSrcDoc({
    html: '<div id="toy" data-a="<body" data-b=">safe"></div><script>const x = 1;</script>',
    outToken: 'tok-out-123',
    inToken: 'tok-in-456',
    scriptNonce: 'nonce-xyz-789'
  });
  assert.ok(
    srcDoc.startsWith(
      '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; base-uri \'none\'; form-action \'none\'; script-src \'nonce-nonce-xyz-789\'; style-src \'unsafe-inline\'; img-src data:;">'
    )
  );
  assert.ok(!srcDoc.includes("script-src 'unsafe-inline'"));
  assert.ok(srcDoc.includes('<script nonce="nonce-xyz-789">const x = 1;</script>'));
  assert.ok(srcDoc.includes('Object.freeze(Math)'));
  assert.ok(srcDoc.includes("Object.defineProperty(window, 'clientInformation'"));
  assert.ok(srcDoc.includes('History.prototype'));
  assert.ok(srcDoc.includes("Object.defineProperty(Object, 'entries'"));
  assert.ok(srcDoc.includes('Event.prototype'));
  assert.ok(srcDoc.includes("'Number', 'Math', 'parseInt', 'parseFloat'"));
  assert.ok(srcDoc.includes('data-a="<body" data-b=">safe"'));
  assert.match(srcDoc, /"tok-out-123"/);
  assert.match(srcDoc, /"tok-in-456"/);
  assert.match(srcDoc, /document\.currentScript/);
  assert.match(srcDoc, /event\.source !== window\.parent/);
  assert.match(srcDoc, /Object\.defineProperty\(window, 'TwinkleLab'/);
  assert.doesNotMatch(srcDoc, /Object\.assign/);
  assert.equal(clampConceptLabHeight(100), 220);
  assert.equal(clampConceptLabHeight(9999), 760);
  assert.equal(clampConceptLabHeight(412.2), 413);
});

test('conceptLabStore attaches live state to composer, refreshes automatically, and deduplicates commands', () => {
  resetConceptLabStoreForTest();

  attachConceptLabToComposer(99, {
    labId: 42,
    sourceKind: 'zero_chat',
    title: 'Bead Swap',
    summary: 'Bead Swap: 2 moves, 4 crossings left',
    state: { moves: 2, inversions: 4 }
  });
  assert.equal(getAttachedConceptLab(99)?.summary, 'Bead Swap: 2 moves, 4 crossings left');

  // Playing further automatically refreshes the attached pill!
  setLiveConceptLabState('lab:42', {
    labId: 42,
    sourceKind: 'zero_chat',
    title: 'Bead Swap',
    summary: 'Bead Swap: 3 moves, 3 crossings left',
    state: { moves: 3, inversions: 3 }
  });
  assert.equal(getAttachedConceptLab(99)?.summary, 'Bead Swap: 3 moves, 3 crossings left');

  clearAttachedConceptLab(99);
  assert.equal(getAttachedConceptLab(99), null);

  let received = 0;
  const unsub = subscribeConceptLabCommands(() => {
    received += 1;
  });
  dispatchConceptLabCommand({ labId: 42, action: 'show_hint', payload: {}, issuedAt: 1 }, 'msg-1:show_hint');
  dispatchConceptLabCommand({ labId: 42, action: 'show_hint', payload: {}, issuedAt: 1 }, 'msg-1:show_hint');
  assert.equal(received, 1);
  unsub();
});
