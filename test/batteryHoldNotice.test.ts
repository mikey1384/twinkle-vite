import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  BATTERY_HOLD_REASSURANCE,
  DEFAULT_BATTERY_HOLD_REASON,
  computeBatteryHoldClockOffsetMs,
  extractBatteryHoldFromError,
  formatBatteryHoldCountdown,
  formatBatteryHoldUnlockDateTime,
  getBatteryHoldRemainingMs,
  getBatteryHoldTickDelayMs,
  isBatteryHoldActive,
  normalizeBatteryHold
} from '../src/helpers/batteryHold';
import { normalizeHttpRequestError } from '../src/helpers/errorMessageHelpers';
import BatteryHoldNotice from '../src/components/BatteryHoldNotice';

test('batteryHold helpers format live countdown, final-minute seconds, and exact local unlock date/time', () => {
  const untilSec = Math.floor(Date.UTC(2026, 11, 25, 17, 35, 0) / 1000); // Dec 25, 2026 12:35 PM EST
  const hold = normalizeBatteryHold({
    until: untilSec,
    durationDays: 7,
    remainingSeconds: 6 * 86_400 + 23 * 3_600 + 41 * 60,
    reason: 'Battery sharing is paused for 7 days after unusual transfer activity.'
  });
  assert.ok(hold);

  // 6d 23h 41m left
  const nowMs = (untilSec - (6 * 86_400 + 23 * 3_600 + 41 * 60)) * 1000;
  assert.equal(isBatteryHoldActive(hold, nowMs), true);
  assert.equal(
    formatBatteryHoldCountdown(getBatteryHoldRemainingMs(hold, nowMs)!),
    '6d 23h 41m'
  );
  assert.equal(
    formatBatteryHoldUnlockDateTime(untilSec, 'America/New_York'),
    'Dec 25, 2026 · 12:35 PM'
  );

  // Hours + minutes
  assert.equal(formatBatteryHoldCountdown((3 * 3_600 + 12 * 60) * 1000), '3h 12m');
  // Minutes only
  assert.equal(formatBatteryHoldCountdown(14 * 60 * 1000), '14m');
  // Final minute switches to seconds
  assert.equal(formatBatteryHoldCountdown(42_000), '42s');
  assert.equal(formatBatteryHoldCountdown(1_000), '1s');
  assert.equal(formatBatteryHoldCountdown(0), '0s');

  // Tick cadence: minute-level above 60s, transitions right into 60s, then every second
  assert.equal(getBatteryHoldTickDelayMs(125_000), 5_000);
  assert.equal(getBatteryHoldTickDelayMs(120_000), 60_000);
  assert.equal(getBatteryHoldTickDelayMs(75_000), 15_000);
  assert.equal(getBatteryHoldTickDelayMs(60_000), 1_000);
  assert.equal(getBatteryHoldTickDelayMs(42_000), 1_000);
  assert.equal(getBatteryHoldTickDelayMs(0), null);

  // Auto-release at and after until
  assert.equal(isBatteryHoldActive(hold, untilSec * 1000), false);
  assert.equal(isBatteryHoldActive(hold, untilSec * 1000 + 5_000), false);

  // Indefinite hold stays active
  const indefinite = normalizeBatteryHold({ until: null, durationDays: null, reason: null });
  assert.equal(isBatteryHoldActive(indefinite, untilSec * 1000 + 99_999_000), true);
  assert.equal(getBatteryHoldRemainingMs(indefinite), null);
});

test('extractBatteryHoldFromError only matches structured 403 BATTERY_HELD payloads', () => {
  const held = extractBatteryHoldFromError({
    response: {
      status: 403,
      data: {
        code: 'BATTERY_HELD',
        batteryHold: {
          until: 1_798_220_100,
          durationDays: 7,
          remainingSeconds: 604_800,
          reason: 'Paused for 7 days.'
        }
      }
    }
  });
  assert.deepEqual(held, {
    until: 1_798_220_100,
    durationDays: 7,
    remainingSeconds: 604_800,
    reason: 'Paused for 7 days.'
  });

  // Third-party neutral refusal must NOT produce a batteryHold card
  assert.equal(
    extractBatteryHoldFromError({
      response: {
        status: 409,
        data: {
          code: 'BATTERY_HOLD',
          error: "Battery trading isn't available for one of these accounts right now."
        }
      }
    }),
    null
  );

  // P0 regression: normalizeHttpRequestError preserves data.batteryHold end-to-end
  const normalized = normalizeHttpRequestError({
    response: {
      status: 403,
      data: {
        error: 'Battery trading is paused on your account right now.',
        code: 'BATTERY_HELD',
        reason: 'hold',
        batteryHold: {
          until: 1_798_220_100,
          durationDays: 7,
          remainingSeconds: 604_800,
          reason: 'Paused for 7 days.'
        }
      }
    }
  });
  assert.equal(normalized.status, 403);
  assert.equal(normalized.code, 'BATTERY_HELD');
  assert.deepEqual(extractBatteryHoldFromError(normalized), {
    until: 1_798_220_100,
    durationDays: 7,
    remainingSeconds: 604_800,
    reason: 'Paused for 7 days.'
  });
});

test('computeBatteryHoldClockOffsetMs anchors client clock skew to server remainingSeconds', () => {
  const untilSec = 1_800_000_010;
  // Client clock is 5s ahead of server when response arrives (server has 10s left,
  // client local clock already reads untilSec - 5).
  const receivedAtMs = (untilSec - 5) * 1000;
  const offset = computeBatteryHoldClockOffsetMs({
    untilSec,
    serverRemainingSeconds: 10,
    receivedAtMs
  });
  assert.equal(offset, -5_000);
  // At receipt, anchored server time has exact 10s remaining (not 5s)
  assert.equal(untilSec * 1000 - (receivedAtMs + offset), 10_000);
  // Missing remainingSeconds falls back cleanly to 0 offset
  assert.equal(
    computeBatteryHoldClockOffsetMs({
      untilSec,
      serverRemainingSeconds: null,
      receivedAtMs
    }),
    0
  );
});

test('BatteryHoldNotice renders duration pill, live countdown, exact unlock time, reason, reassurance, and clears on expiry', () => {
  const untilSec = Math.floor(Date.UTC(2026, 11, 25, 17, 35, 0) / 1000);
  const hold = {
    until: untilSec,
    durationDays: 7,
    remainingSeconds: 6 * 86_400 + 23 * 3_600 + 41 * 60,
    reason: 'Battery sharing is paused while we review recent transfer activity.'
  };
  const nowMs = (untilSec - (6 * 86_400 + 23 * 3_600 + 41 * 60)) * 1000;

  const html = renderToStaticMarkup(
    React.createElement(BatteryHoldNotice, {
      hold,
      nowMs,
      timeZone: 'America/New_York'
    })
  );
  assert.match(html, /Battery sharing is paused/);
  assert.match(html, /7-day pause/);
  assert.match(html, /Unlocks in 6d 23h 41m/);
  assert.match(html, /Dec 25, 2026 · 12:35 PM/);
  assert.match(html, /Battery sharing is paused while we review recent transfer activity\./);
  assert.match(html, new RegExp(BATTERY_HOLD_REASSURANCE.replace(/\./g, '\\.')));

  // Fallback reason when none was set + final-minute seconds countdown
  const finalMinuteHtml = renderToStaticMarkup(
    React.createElement(BatteryHoldNotice, {
      hold: { until: untilSec, durationDays: 7, reason: null },
      nowMs: (untilSec - 42) * 1000,
      timeZone: 'America/New_York'
    })
  );
  assert.match(finalMinuteHtml, /Unlocks in 42s/);
  assert.match(finalMinuteHtml, new RegExp(DEFAULT_BATTERY_HOLD_REASON.replace(/\./g, '\\.')));

  // Expired hold renders nothing (auto-clears immediately)
  const expiredHtml = renderToStaticMarkup(
    React.createElement(BatteryHoldNotice, {
      hold,
      nowMs: untilSec * 1000,
      timeZone: 'America/New_York'
    })
  );
  assert.equal(expiredHtml, '');
});
