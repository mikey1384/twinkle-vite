import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TWINKLE_GUIDE_TARGET_IDS,
  collectSafeScreenContext,
  friendlyTwinklePageName,
  isTwinkleGuideTarget,
  parseArenaQuery,
  sanitizeSafeScreenContextPath,
  sanitizeSafeTwinkleRoute
} from '../src/helpers/guideSpotlight';
import {
  sponsoredHelpConfirmCtaLabel,
  sponsoredHelpEnergyChipLabel,
  sponsoredHelpStepLabel
} from '../src/helpers/sponsoredHelp';

test('guide target allowlist accepts only canonical anchor IDs and rejects selectors/XSS', () => {
  assert.equal(TWINKLE_GUIDE_TARGET_IDS.length, 21);
  for (const id of [
    'arena-train-card',
    'arena-battles-card',
    'arena-today-card',
    'ai-story-row',
    'ai-story-level-picker',
    'ai-story-read-btn',
    'ai-story-listen-btn',
    'ai-story-start-btn',
    'wand-button',
    'wordle-button',
    'ai-cards-entry',
    'ai-cards-saved',
    'lumine-build-entry',
    'daily-reflection-entry',
    'missions-entry',
    'earn-entry'
  ]) {
    assert.equal(isTwinkleGuideTarget(id), true, `expected ${id} to be allowed`);
  }
  for (const bad of [
    '',
    'button.primary',
    '[data-twinkle-guide="ai-story-row"]',
    '#root > div',
    'ai-story-row" onmouseover="alert(1)',
    '<script>alert(1)</script>',
    'unknown-target'
  ]) {
    assert.equal(isTwinkleGuideTarget(bad), false, `expected ${bad} to be rejected`);
  }
});

test('sanitizeSafeTwinkleRoute allows verified deep-links and blocks open redirects or arbitrary routes', () => {
  assert.equal(sanitizeSafeTwinkleRoute('/'), '/');
  assert.equal(sanitizeSafeTwinkleRoute('/arena'), '/arena');
  assert.equal(sanitizeSafeTwinkleRoute('/arena?mode=train'), '/arena?mode=train');
  assert.equal(
    sanitizeSafeTwinkleRoute('/arena?mode=train&tool=ai-story'),
    '/arena?mode=train&tool=ai-story'
  );
  assert.equal(sanitizeSafeTwinkleRoute('/arena?mode=battles'), '/arena?mode=battles');
  assert.equal(sanitizeSafeTwinkleRoute('/arena?mode=today'), '/arena?mode=today');
  assert.equal(
    sanitizeSafeTwinkleRoute('/daily-reflection?mode=training'),
    '/daily-reflection?mode=training'
  );
  assert.equal(sanitizeSafeTwinkleRoute('/missions/ai-stories'), '/missions/ai-stories');
  assert.equal(sanitizeSafeTwinkleRoute('/build'), '/build');
  assert.equal(sanitizeSafeTwinkleRoute('/ai-cards'), '/ai-cards');
  assert.equal(sanitizeSafeTwinkleRoute('/grammarbles'), '/grammarbles');
  assert.equal(sanitizeSafeTwinkleRoute('/earn'), '/earn');
  assert.equal(sanitizeSafeTwinkleRoute('/explore'), '/explore');

  assert.equal(
    sanitizeSafeTwinkleRoute('/app/42?appAddress=find&domain=lilysgame.com'),
    '/app/42?appAddress=find&domain=lilysgame.com'
  );
  assert.equal(
    sanitizeSafeTwinkleRoute('/app/42?appAddress=find&domain=redsquare'),
    '/app/42?appAddress=find&domain=redsquare'
  );
  assert.equal(
    sanitizeSafeTwinkleRoute('/app/42?domain=redsquare&appAddress=find'),
    '/app/42?appAddress=find&domain=redsquare'
  );
  assert.equal(
    sanitizeSafeTwinkleRoute('/app/42?appAddress=buy&domain=redsquare'),
    null
  );
  assert.equal(
    sanitizeSafeTwinkleRoute('/app/42?appAddress=buy&domain=javascript:alert(1)'),
    null
  );

  // Unknown query params are strictly rejected rather than passed through blindly
  assert.equal(
    sanitizeSafeTwinkleRoute('/arena?mode=train&tool=ai-story&evil=1'),
    null
  );
  assert.equal(sanitizeSafeTwinkleRoute('/arena?mode=hacked'), null);
  assert.equal(sanitizeSafeTwinkleRoute('/arena?mode=train&tool=shell'), null);
  assert.equal(sanitizeSafeTwinkleRoute('//evil.com/phish'), null);
  assert.equal(sanitizeSafeTwinkleRoute('https://evil.com/arena'), null);
  assert.equal(sanitizeSafeTwinkleRoute('javascript:alert(1)'), null);
  assert.equal(sanitizeSafeTwinkleRoute('/../admin'), null);
  assert.equal(sanitizeSafeTwinkleRoute('/admin/users'), null);
});

test('parseArenaQuery maps verified deep-links into Arena sections', () => {
  assert.deepEqual(parseArenaQuery('?mode=train&tool=ai-story'), {
    view: 'train',
    activity: 'ai-story'
  });
  assert.deepEqual(parseArenaQuery('?mode=train'), {
    view: 'train',
    activity: null
  });
  assert.deepEqual(parseArenaQuery('?mode=battles'), {
    view: 'arena',
    activity: null
  });
  assert.deepEqual(parseArenaQuery('?mode=today'), {
    view: 'today',
    activity: null
  });
  assert.deepEqual(parseArenaQuery('?mode=unknown&tool=ai-story'), {
    view: 'choose',
    activity: null
  });
});

test('sanitizeSafeScreenContextPath strips private IDs and query strings while preserving allowlisted routes', () => {
  assert.equal(
    sanitizeSafeScreenContextPath('/arena', '?mode=train&tool=ai-story&secret=token'),
    '/arena?mode=train&tool=ai-story'
  );
  assert.equal(sanitizeSafeScreenContextPath('/chat/998877', '?topic=5'), '/chat');
  assert.equal(sanitizeSafeScreenContextPath('/users/secretkid', '?tab=all'), '/users');
  assert.equal(sanitizeSafeScreenContextPath('/build/42', '?draft=1'), '/build');
  assert.equal(sanitizeSafeScreenContextPath('/app/12345', ''), '/app');
  assert.equal(sanitizeSafeScreenContextPath('/ai-stories/77', ''), '/ai-stories');
  assert.equal(sanitizeSafeScreenContextPath('/management/logs', ''), null);
  // Non-allowlisted routes must return null even when global nav targets exist
  const fakeDoc = {
    querySelectorAll: () => [
      {
        getAttribute: () => 'missions-entry',
        closest: () => null,
        getClientRects: () => ({ length: 1 }),
        getBoundingClientRect: () => ({ width: 80, height: 32 })
      }
    ]
  };
  assert.equal(
    collectSafeScreenContext({ pathname: '/management', search: '' }, fakeDoc),
    null
  );
});

test('Wand Action Card helpers produce friendly page names and kid-friendly CTAs without Confirm or raw paths', () => {
  assert.equal(friendlyTwinklePageName('/arena?mode=train&tool=ai-story'), 'AI Story in Arena');
  assert.equal(friendlyTwinklePageName('/arena?mode=train'), 'Arena · Train');
  assert.equal(friendlyTwinklePageName('/arena?mode=battles'), 'Arena Battles');
  assert.equal(friendlyTwinklePageName('/build'), 'Lumine Build');

  assert.equal(
    sponsoredHelpStepLabel({ action: 'open_page', path: '/arena?mode=train&tool=ai-story' }),
    'Open AI Story in Arena'
  );
  assert.equal(
    sponsoredHelpStepLabel({ action: 'start_chat_session', opening_message: 'INTERNAL PROMPT TEXT' }),
    'Guide you right here'
  );
  assert.doesNotMatch(
    sponsoredHelpStepLabel({ action: 'start_chat_session', opening_message: 'INTERNAL PROMPT TEXT' }),
    /INTERNAL PROMPT TEXT/
  );

  assert.equal(
    sponsoredHelpConfirmCtaLabel({
      steps: [{ action: 'open_page', path: '/arena?mode=train&tool=ai-story' }],
      summary: 'I will show you how to start an AI Story!'
    }),
    'Show me! →'
  );
  assert.equal(
    sponsoredHelpConfirmCtaLabel({
      steps: [{ action: 'create_lumine_project', title: 'Space Cat', idea: 'Make a game' }],
      summary: 'I will create your Space Cat project in Lumine Build.'
    }),
    'Let’s go! →'
  );
  assert.equal(
    sponsoredHelpEnergyChipLabel({
      isWelcome: false,
      ownOpenCard: false,
      paidBy: 'sponsor',
      senderUsername: 'mikey'
    }),
    'Sponsored by @mikey'
  );
  assert.equal(
    sponsoredHelpEnergyChipLabel({
      isWelcome: false,
      ownOpenCard: true,
      paidBy: 'self',
      senderUsername: 'mikey'
    }),
    'Uses your AI Energy'
  );
  assert.equal(
    sponsoredHelpEnergyChipLabel({
      isWelcome: true,
      ownOpenCard: false,
      paidBy: 'sponsor',
      senderUsername: 'Twinkle'
    }),
    'Free from Twinkle'
  );
});
