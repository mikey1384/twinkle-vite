import test from 'node:test';
import { analyticsRoute } from '../src/helpers/analyticsRoutes';
import assert from 'node:assert/strict';
import { createBuildChatDraftStore } from '../src/containers/Build/Editor/helpers/chatDrafts';
import {
  introducesBuildSecret,
  scanBuildSecret,
  assertNoBuildSecret
} from '../src/helpers/buildSecretScan';

test('an accidental key never survives a draft round trip or a split edit', () => {
  const store = createBuildChatDraftStore();
  const draft = store.forWorkspace(1, 2);
  draft.setField('message', 'ask Lumine about sk-proj-');
  draft.setField('message', (text) => text + 'a1B2c3D4e5F6g7H8i9');
  assert.equal(store.forWorkspace(1, 2).getSnapshot().message, '');
  const clean = 'Use Twinkle.secrets.fetch with DEEPSEEK_API_KEY';
  draft.setField('message', clean);
  assert.equal(draft.getSnapshot().message, clean);
});

test('scanner reports a location only and ignores placeholder names and hashes', () => {
  const credential = 'ghp_' + 'abc123'.repeat(6);
  assert.deepEqual(scanBuildSecret('ok\n' + credential, 'index.js'), {
    code: 'build_secret_detected',
    detected: true,
    file: 'index.js',
    line: 2
  });
  assert.equal(
    scanBuildSecret('apiKey = "YOUR_API_KEY"; // ' + 'a1'.repeat(32)),
    null
  );
});

test('parent links are quiet even before the app mounts', () => {
  assert.equal(
    analyticsRoute(
      '/app-secrets/parent#token=opaque',
      'https://www.twin-kle.com'
    ).quiet,
    true
  );
});

test('legacy keys allow edits and incremental cleanup but new keys and unsafe saves are blocked', () => {
  const key = 'sk-proj-' + 'a1B2c3D4e5F6g7H8i9';
  const other = 'ghp_' + 'aBcDe89'.repeat(4);
  const before = key + '\n' + other;
  assert.equal(introducesBuildSecret(before, '// TODO\n' + before), false);
  assert.equal(introducesBuildSecret(before, other), false);
  assert.equal(introducesBuildSecret(before, before + '\n' + key), true);
  assert.equal(introducesBuildSecret(key, other), true);
  assert.equal(introducesBuildSecret('', key), true);
  assert.throws(
    () => assertNoBuildSecret('// legacy\n' + other, '/app.js'),
    /\/app\.js on line 2/
  );
  assert.doesNotThrow(() => assertNoBuildSecret('// clean', '/app.js'));
});

test('examples and CSS are allowed next to real-looking credentials', () => {
  const example = 'sk-card-primary-container-wrapper sk-' + 'x'.repeat(24);
  assert.equal(scanBuildSecret(example), null);
  assert.ok(scanBuildSecret(example + ' sk-ant-' + 'Xa34vB71'.repeat(6)));
});
