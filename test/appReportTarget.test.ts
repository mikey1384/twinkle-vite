import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parseAppChatReportTarget } from '../src/containers/Build/PreviewPanel/helpers/appChatReport';
import {
  isForegroundOnlyPreviewRequestType,
  isMutatingPreviewRequestType
} from '../src/containers/Build/PreviewPanel/helpers/previewRequestPolicy';

test('entry reports have their own bridge message, so an older tab asks for a reload', () => {
  const entry = { entryId: 900, kind: 'picture', titleField: 'title' };
  const target = parseAppChatReportTarget(entry, true);
  assert.deepEqual([target.source, (target as any).entryId], ['entry', 900]);
  assert.throws(() => parseAppChatReportTarget({ entryId: 0 }, true), /Choose a post/);
  assert.throws(() => parseAppChatReportTarget(undefined, true), /Choose a post/);
  // never through the chat message, which older tabs know and would refuse
  assert.throws(() => parseAppChatReportTarget({ source: 'entry', ...entry }), /Choose a message/);
  assert.deepEqual(parseAppChatReportTarget({ roomKey: 'ocean', messageId: 7 }), { source: 'app', roomKey: 'ocean', messageId: 7 });

  assert.ok(isMutatingPreviewRequestType('shared-db:report-entry'));
  assert.ok(isForegroundOnlyPreviewRequestType('shared-db:report-entry'));
  const bridge = readFileSync(new URL('../src/containers/Build/PreviewPanel/hooks/useHostBridge.ts', import.meta.url), 'utf8');
  assert.match(bridge, /case 'chat:report-message':\s+case 'shared-db:report-entry': \{/);
});
