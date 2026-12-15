import assert from 'node:assert/strict';
import test from 'node:test';
import {
  appSecretRequest,
  latestSecretRequest,
  resolveSecretCard
} from '../src/containers/Build/Editor/ChatPanel/helpers/appSecretRequest';
import type { ChatMessage } from '../src/containers/Build/Editor/ChatPanel/types';

const request: ChatMessage = {
  id: 32,
  role: 'assistant',
  content: 'Connect the weather service.\n🔒 Settings → App Secrets → OpenWeather',
  createdAt: 10,
  codeGenerated: null
};

test('structured service request leaves server status visible', () => {
  const message = { ...request, content: request.content + '\r\n\r\nSaved.' };
  const parsed = appSecretRequest(message);
  assert.equal(parsed?.provider, 'openweather');
  assert.match(parsed!.content, /OpenWeather/);
  assert.match(parsed!.content, /Saved\.$/);
  assert.doesNotMatch(parsed!.content, /🔒 Settings → App Secrets → /);
  for (const provider of ['openai', 'deepseek']) {
    assert.equal(
      appSecretRequest({
        ...request,
        content: '🔒 Settings → App Secrets → ' + (provider === 'deepseek' ? 'DeepSeek' : 'OpenAI')
      })?.provider,
      provider
    );
  }
});

test('prose, code examples, user text, unsupported services and notices never trigger a form', () => {
  for (const content of [
    'Use 🔒 Settings → App Secrets → DeepSeek',
    '🔒 Settings → App Secrets → Unknown',
    '🔒 Settings → App Secrets → OpenAI extra',
    '    🔒 Settings → App Secrets → DeepSeek',
    '~~~txt\n🔒 Settings → App Secrets → OpenAI',
    '```\n🔒 Settings → App Secrets → OpenAI\n```',
    '`sample\n🔒 Settings → App Secrets → OpenAI\nexample`',
    '> 🔒 Settings → App Secrets → DeepSeek'
  ])
    assert.equal(appSecretRequest({ ...request, content }), null);
  assert.equal(appSecretRequest({ ...request, role: 'user' }), null);
  assert.equal(
    appSecretRequest({ ...request, source: 'runtime_observation' }),
    null
  );
  assert.equal(appSecretRequest({ ...request, kind: 'notice' }), null);
});

test('only a settled latest turn opens a form, even with trailing server notices', () => {
  assert.equal(latestSecretRequest([request], true), undefined);
  assert.equal(
    latestSecretRequest([request, { ...request, id: 33, role: 'user' }], false),
    undefined
  );
  assert.equal(
    latestSecretRequest(
      [request, { ...request, id: 34, content: 'Done.' }],
      false
    ),
    undefined
  );
  assert.deepEqual(
    latestSecretRequest(
      [request, { ...request, id: 35, kind: 'notice' }],
      false
    ),
    { id: 32, provider: 'openweather' }
  );
});

test('explicit setup survives Continue and never inherits a dismissed service', () => {
  const options = {
    buildId: 9,
    request: latestSecretRequest([request], false),
    dismissed: '',
    explicit: false
  };
  const suggested = resolveSecretCard(options)!;
  assert.equal(suggested.provider, 'openweather');
  const dismissed = { ...options, dismissed: suggested.key };
  assert.equal(resolveSecretCard(dismissed), null);
  const opened = resolveSecretCard({ ...dismissed, explicit: true })!;
  assert.equal(opened.provider, undefined);
  assert.deepEqual(resolveSecretCard({ ...options, explicit: true }), opened);
  assert.deepEqual(
    resolveSecretCard({ ...options, explicit: true, request: undefined }),
    opened
  );
});
