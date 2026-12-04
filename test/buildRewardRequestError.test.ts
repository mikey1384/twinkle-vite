import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AxiosError, AxiosHeaders } from 'axios';
import {
  extractRewardRetryAfterSeconds,
  isBuildRewardRateLimitError,
  toBuildRewardRequestError
} from '../src/helpers/buildRewardRequestError';
import { createRewardRateLimitCooldown } from '../src/helpers/buildRewardRateLimitCooldown';

function serverError(status: number, data: unknown) {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError(
    `Request failed with status code ${status}`,
    'ERR_BAD_REQUEST',
    config,
    null,
    { status, statusText: '', headers: {}, config, data }
  );
}

test('a reward refusal keeps the server message, code and status', () => {
  const error = toBuildRewardRequestError(
    serverError(409, {
      error: 'You have earned all you can from this app today. Come back tomorrow.',
      code: 'build_reward_budget_reached'
    })
  );
  assert.equal(
    error.message,
    'You have earned all you can from this app today. Come back tomorrow.'
  );
  assert.equal(error.code, 'build_reward_budget_reached');
  assert.equal(error.status, 409);
});

test('a server error without a code keeps its status and no code', () => {
  const error = toBuildRewardRequestError(
    serverError(500, { error: 'Could not complete the reward request.' })
  );
  assert.equal(error.message, 'Could not complete the reward request.');
  assert.equal(error.code, undefined);
  assert.equal(error.status, 500);
});

test('a network failure keeps the axios message; other errors get the generic one', () => {
  const network = toBuildRewardRequestError(
    new AxiosError('Network Error', 'ERR_NETWORK')
  );
  assert.equal(network.message, 'Network Error');
  assert.equal(network.code, undefined);
  assert.equal(network.status, undefined);
  const other = toBuildRewardRequestError(new TypeError('boom'));
  assert.equal(other.message, 'Could not complete reward request.');
  assert.equal(other.code, undefined);
});

test('requestBuildRewards throws the coded error, and the host bridge forwards code and status to the app', () => {
  const helpers = readFileSync(
    new URL('../src/contexts/requestHelpers/build.ts', import.meta.url),
    'utf8'
  );
  const start = helpers.indexOf('async requestBuildRewards(');
  const end = helpers.indexOf('async requestBuildCardCraft(', start);
  assert.ok(start > 0 && end > start);
  assert.match(
    helpers.slice(start, end),
    /throw toBuildRewardRequestError\(error\)/
  );
  const bridge = readFileSync(
    new URL(
      '../src/containers/Build/PreviewPanel/hooks/useHostBridge.ts',
      import.meta.url
    ),
    'utf8'
  );
  const bridgeErrors = readFileSync(
    new URL(
      '../src/containers/Build/PreviewPanel/helpers/previewBridgeErrors.ts',
      import.meta.url
    ),
    'utf8'
  );
  // The reply to the app iframe: errorCode from error.code, and errorDetails
  // carrying status and retryAfterSeconds, which the in-app SDK copies onto
  // error.code / error.status / error.retryAfterSeconds.
  assert.match(bridge, /errorCode: getPreviewBridgeErrorCode\(error\)/);
  assert.match(bridge, /buildPreviewBridgeErrorDetails\(type, error\)/);
  assert.match(
    bridgeErrors,
    /typeof error\.status === 'number'\s*\?\s*\{ status: error\.status \}/
  );
  assert.match(
    bridgeErrors,
    /error\.retryAfterSeconds != null\s*\?\s*\{ retryAfterSeconds: error\.retryAfterSeconds \}/
  );
  // A request that never got an HTTP response keeps its transport flag, so
  // the app can tell it apart from a real server 500.
  assert.match(
    bridgeErrors,
    /error\.isTransportError === true\s*\?\s*\{ isTransportError: true \}/
  );
});

test('429 rate-limit errors preserve Retry-After seconds and distinguish real rate limits from ai_energy_depleted', () => {
  const config = { headers: new AxiosHeaders() };
  const rateLimitHeaderErr = new AxiosError(
    'Request failed with status code 429',
    'ERR_BAD_REQUEST',
    config,
    null,
    {
      status: 429,
      statusText: 'Too Many Requests',
      headers: { 'retry-after': '17' },
      config,
      data: {
        error: 'Build app API rate limit exceeded',
        code: 'build_api_rate_limited',
        retryAfter: 17,
        bucket: 'build-api:write'
      }
    }
  );
  assert.equal(isBuildRewardRateLimitError(rateLimitHeaderErr), true);
  assert.equal(extractRewardRetryAfterSeconds(rateLimitHeaderErr), 17);
  const converted = toBuildRewardRequestError(rateLimitHeaderErr);
  assert.equal(converted.status, 429);
  assert.equal(converted.code, 'build_api_rate_limited');
  assert.equal(converted.retryAfterSeconds, 17);
  // Idempotent on already-normalized reward errors
  assert.equal(toBuildRewardRequestError(converted), converted);

  // HTTP-date Retry-After header parsing
  const fixedNow = Date.UTC(2026, 11, 4, 3, 0, 0);
  const dateErr = new AxiosError(
    'Request failed with status code 429',
    'ERR_BAD_REQUEST',
    config,
    null,
    {
      status: 429,
      statusText: 'Too Many Requests',
      headers: { 'Retry-After': new Date(fixedNow + 25_000).toUTCString() },
      config,
      data: { code: 'build_api_rate_limited' }
    }
  );
  assert.equal(extractRewardRetryAfterSeconds(dateErr, () => fixedNow), 25);

  // Business 429 (ai_energy_depleted) is NOT classified as a retryable API rate limit
  const energyErr = serverError(429, {
    error: 'Not enough AI Energy.',
    code: 'ai_energy_depleted'
  });
  assert.equal(isBuildRewardRateLimitError(energyErr), false);

  // Bare Axios HTTP 429 (gateway/proxy without response.data.code) has err.code === 'ERR_BAD_REQUEST'
  // and MUST still be classified as a rate-limit error.
  const bareAxios429 = serverError(429, { error: 'Too Many Requests' });
  assert.equal(bareAxios429.code, 'ERR_BAD_REQUEST');
  assert.equal(isBuildRewardRateLimitError(bareAxios429), true);
});

test('client-side rate-limit cooldown short-circuits rapid retries during Retry-After and clears after expiry', () => {
  let nowMs = 100_000;
  const cooldown = createRewardRateLimitCooldown({ now: () => nowMs });
  const config = { headers: new AxiosHeaders() };
  const err429 = new AxiosError(
    'Request failed with status code 429',
    'ERR_BAD_REQUEST',
    config,
    null,
    {
      status: 429,
      statusText: 'Too Many Requests',
      headers: { 'retry-after': '15' },
      config,
      data: {
        error: 'Build app API rate limit exceeded',
        code: 'build_api_rate_limited',
        bucket: 'build-api:write',
        retryAfter: 15
      }
    }
  );

  // Non-rate-limit errors (409, ai_energy_depleted) never trigger cooldown
  cooldown.record('sess-1', 2655, 'bank-claim', serverError(409, { code: 'build_rewards_unavailable' }));
  assert.equal(cooldown.toActiveError('sess-1', 2655, 'bank-claim'), null);

  // Record 429 on bank-generate (write bucket)
  cooldown.record('sess-1', 2655, 'bank-generate', err429);
  const blocked = cooldown.toActiveError('sess-1', 2655, 'bank-generate');
  assert.ok(blocked);
  assert.equal(blocked.status, 429);
  assert.equal(blocked.code, 'build_api_rate_limited');
  assert.equal(blocked.retryAfterSeconds, 15);

  // Read-only bank-progress stays unblocked by write bucket cooldown, and other builds stay unblocked
  assert.equal(cooldown.toActiveError('sess-1', 2655, 'bank-progress'), null);
  assert.equal(cooldown.toActiveError('sess-1', 2460, 'bank-generate'), null);

  // Advance halfway: remaining retryAfterSeconds shrinks cleanly
  nowMs += 6_000;
  const blockedLater = cooldown.toActiveError('sess-1', 2655, 'bank-generate');
  assert.equal(blockedLater?.retryAfterSeconds, 9);

  // Advance past expiry: requests allowed again
  nowMs += 9_000;
  assert.equal(cooldown.toActiveError('sess-1', 2655, 'bank-generate'), null);

  // Global bucket blocks both read and write operations for that session + build
  const globalErr429 = new AxiosError(
    'Request failed with status code 429',
    'ERR_BAD_REQUEST',
    config,
    null,
    {
      status: 429,
      statusText: 'Too Many Requests',
      headers: { 'retry-after': '10' },
      config,
      data: {
        error: 'Build app API rate limit exceeded',
        code: 'build_api_rate_limited',
        bucket: 'build-api:global',
        retryAfter: 10
      }
    }
  );
  cooldown.record('sess-1', 2655, 'bank-progress', globalErr429);
  assert.equal(cooldown.toActiveError('sess-1', 2655, 'bank-generate')?.status, 429);
  assert.equal(cooldown.toActiveError('sess-1', 2655, 'bank-progress')?.status, 429);
});
