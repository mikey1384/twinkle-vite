import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyticsEventSchemas,
  GA4_RESERVED_ATTRIBUTION_KEYS,
  type AnalyticsEventName,
  passOffer,
  validateEvent,
  recommendationResult
} from '../src/helpers/analyticsEvents';
import {
  shouldEmitSpotlightLeave,
  spotlightVisit
} from '../src/helpers/spotlightAnalytics';
import {
  campaignFields,
  normalizeUtmMedium,
  readCampaign
} from '../src/helpers/analyticsCampaign';

test('checkout accepts one complete catalog item and reconstructs every nested field', () => {
  const offer = passOffer('founding_50', 19);
  const payload = { ...offer, flow: 'guardian', audience: 'public' };
  const dirty = {
    ...payload,
    email: 'family',
    items: [{ ...offer.items[0], title: 'private' }]
  };
  assert.deepEqual(validateEvent('begin_checkout', dirty), payload);
  assert.equal(
    validateEvent('begin_checkout', { ...payload, value: 29 }),
    null
  );
  assert.equal(
    validateEvent('begin_checkout', { ...payload, items: [] }),
    null
  );
  assert.equal(
    validateEvent('begin_checkout', { ...payload, flow: 'private' }),
    null
  );
  assert.deepEqual(
    readCampaign(
      new URLSearchParams(
        'utm_source=kakao&utm_medium=social&utm_campaign=private&lang=ko&ref=badge&token=secret'
      )
    ),
    {
      utm_source: 'kakao',
      utm_medium: 'social',
      lang: 'ko',
      entry_source: 'badge'
    }
  );
});

test('Spotlight clicks retain the public moment type and discard free text', () => {
  assert.deepEqual(validateEvent('featured_click', {
    content_type: 'moment', title: 'private title', path: '/app/12?book=17'
  }), { content_type: 'moment' });
});

test('Spotlight measures unique manually reached positions and sends one summary', () => {
  const visit = spotlightVisit();
  assert.equal(visit.finish('leave'), null);
  assert.equal(visit.expose(0), true);
  assert.equal(visit.expose(1), false);
  visit.move('auto', 1);
  assert.equal(visit.selection(), 'auto');
  visit.move('next', 2);
  visit.move('previous', 1);
  visit.move('next', 2);
  assert.equal(visit.selection(), 'manual');
  assert.deepEqual(visit.finish('open'), {
    exit_kind: 'open',
    manual_next_band: '2',
    max_manual_depth_band: '3_plus'
  });
  assert.equal(visit.finish('leave'), null);
  const passive = spotlightVisit();
  passive.expose(0);
  passive.move('auto', 1);
  assert.deepEqual(passive.finish('leave'), {
    exit_kind: 'leave',
    manual_next_band: '0',
    max_manual_depth_band: '1'
  });
});

test('note result follows canonical reward fields', () => {
  assert.equal(recommendationResult({ status: 'awarded' }), 'awarded');
  assert.equal(
    recommendationResult({ status: 'awarded', alreadyAwarded: true }),
    'already_awarded'
  );
  assert.equal(recommendationResult({ status: 'own' }), 'saved');
  assert.equal(
    recommendationResult({ status: 'skipped', rejectCode: 'too_short' }),
    'denied'
  );
  assert.equal(recommendationResult(), undefined);
});

test('Showcase requires a foreground engagement signal from the selected frame and origin', async () => {
  const { acceptsShowcaseInput, SHOWCASE_ENGAGED } =
    await import('../src/helpers/showcaseEngagement');
  const frame = {} as Window;
  const origin = 'https://game.example';
  const event = {
    source: frame,
    origin,
    data: SHOWCASE_ENGAGED
  } as MessageEvent;
  assert.equal(acceptsShowcaseInput(event, frame, origin, true), true);
  assert.equal(acceptsShowcaseInput(event, frame, origin, false), false);
  assert.equal(acceptsShowcaseInput(event, {} as Window, origin, true), false);
  assert.equal(
    acceptsShowcaseInput(event, frame, 'https://other.example', true),
    false
  );
  for (const data of ['load', '30s', 'idle'])
    assert.equal(
      acceptsShowcaseInput({ ...event, data }, frame, origin, true),
      false
    );
});

test('every event rejects free text and unknown fields including page overrides', () => {
  const text = 'private-free-text';
  for (const name of Object.keys(
    analyticsEventSchemas
  ) as AnalyticsEventName[]) {
    const fields = Object.fromEntries(
      Object.keys(analyticsEventSchemas[name]).map((k) => [k, text])
    );
    const raw = {
      ...fields,
      page_location: text,
      page_title: text,
      owner_username: text,
      word: text,
      search_term: text,
      build_title: text,
      video_title: text
    };
    assert.doesNotMatch(
      JSON.stringify(validateEvent(name, raw)),
      /private-free-text/,
      name
    );
  }
});

test('no analytics event schema declares a reserved GA4 attribution key and social_walkup uses entry_surface', () => {
  for (const [eventName, schema] of Object.entries(analyticsEventSchemas)) {
    for (const paramName of Object.keys(schema)) {
      assert.equal(
        GA4_RESERVED_ATTRIBUTION_KEYS.has(paramName),
        false,
        `${eventName}.${paramName} collides with a reserved GA4 attribution key`
      );
    }
  }

  assert.deepEqual(
    validateEvent('social_walkup', {
      app_id: 42,
      intent: 'play',
      outcome: 'drop-in',
      entry_surface: 'live_now',
      source: 'live_now',
      medium: 'organic',
      campaign: 'override',
      campaign_source: 'spoofed'
    } as Record<string, unknown>),
    {
      app_id: 42,
      intent: 'play',
      outcome: 'drop-in',
      entry_surface: 'live_now'
    }
  );
});

test('analyticsCampaign normalizes non-standard mediums to GA4 standards and eliminates partial-drop', () => {
  assert.equal(normalizeUtmMedium('share'), 'referral');
  assert.equal(normalizeUtmMedium('stage5'), 'referral');
  assert.equal(normalizeUtmMedium('paid'), 'cpc');
  for (const standard of [
    'referral',
    'organic',
    'social',
    'email',
    'cpc',
    'display',
    'affiliate',
    'sms',
    'audio',
    'video',
    'push',
    'paid_social',
    'paid_video'
  ]) {
    assert.equal(normalizeUtmMedium(standard), standard);
  }

  assert.deepEqual(
    readCampaign(
      new URLSearchParams(
        'utm_source=youtube&utm_medium=stage5&utm_campaign=lumine_launch'
      )
    ),
    {
      utm_source: 'youtube',
      utm_medium: 'referral',
      utm_campaign: 'lumine_launch'
    }
  );
  assert.deepEqual(
    readCampaign(new URLSearchParams('utm_source=kakao_share&utm_medium=share')),
    {
      utm_source: 'kakao_share',
      utm_medium: 'referral'
    }
  );
  // Missing or dropped medium must never produce <source> / (not set).
  assert.deepEqual(
    readCampaign(new URLSearchParams('utm_source=kakao&utm_medium=unknown')),
    {
      utm_source: 'kakao',
      utm_medium: 'social'
    }
  );
  assert.deepEqual(
    readCampaign(new URLSearchParams('utm_source=newsletter')),
    {
      utm_source: 'newsletter',
      utm_medium: 'email'
    }
  );
  assert.deepEqual(readCampaign(new URLSearchParams('utm_source=naver')), {
    utm_source: 'naver',
    utm_medium: 'referral'
  });
  assert.deepEqual(
    campaignFields({ utm_source: 'youtube' }),
    {
      campaign_source: 'youtube',
      campaign_medium: 'social'
    }
  );
  // Unrecognized utm_source drops dangling medium/campaign while keeping lang/ref.
  assert.deepEqual(
    readCampaign(
      new URLSearchParams(
        'utm_source=unknown_blog&utm_medium=social&utm_campaign=lumine_launch&lang=ko&ref=badge'
      )
    ),
    {
      lang: 'ko',
      entry_source: 'badge'
    }
  );
});

test('Spotlight leave telemetry skips idle and hidden tabs on pagehide and unmount', () => {
  assert.equal(
    shouldEmitSpotlightLeave({
      isRecentlyActive: true,
      isVisible: true,
      isPageHide: false
    }),
    true
  );
  assert.equal(
    shouldEmitSpotlightLeave({
      isRecentlyActive: true,
      isVisible: false,
      isPageHide: true,
      hiddenForMs: 50
    }),
    true
  );
  assert.equal(
    shouldEmitSpotlightLeave({
      isRecentlyActive: false,
      isVisible: true,
      isPageHide: true,
      hiddenForMs: 0
    }),
    false
  );
  assert.equal(
    shouldEmitSpotlightLeave({
      isRecentlyActive: false,
      isVisible: false,
      isPageHide: true,
      hiddenForMs: 60_000
    }),
    false
  );
  assert.equal(
    shouldEmitSpotlightLeave({
      isRecentlyActive: true,
      isVisible: false,
      isPageHide: true,
      hiddenForMs: 5000
    }),
    false
  );
  assert.equal(
    shouldEmitSpotlightLeave({
      isRecentlyActive: true,
      isVisible: false,
      isPageHide: false
    }),
    false
  );
});
