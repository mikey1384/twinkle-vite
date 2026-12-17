import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import PrivateEntry, {
  NotCollectibleBadge
} from '../src/containers/Chat/Body/Collect/Vocabulary/Definition/PrivateEntry';

test('a private lookup shows the Not collectible badge, ordered entry, and reason even with stale game state', () => {
  const entry = {
    dictionaryOnly: true,
    content: 'aspermia',
    nonCollectibleReason: 'Dictionary only — medical terms stay out of the public game.',
    definitions: { noun: [
      { id: 1, definition: 'A second sense.' },
      { id: 2, definition: '(medicine) Absence of semen during ejaculation.' }
    ] },
    partOfSpeechOrder: ['noun'], definitionOrder: { noun: [2, 1] },
    isNew: true, action: 'register', canHit: true, bonusRouletteOpen: true,
    battle: { locked: true }
  };
  const html = renderToStaticMarkup(createElement(PrivateEntry, { entry }));
  assert.match(html, /role="status"/);
  assert.match(html, /data-not-collectible-badge="true"/);
  assert.match(html, /Not collectible/);
  assert.match(html, /Private dictionary lookup/);
  assert.ok(html.includes(entry.nonCollectibleReason));
  assert.match(html, /noun.*1\. \(medicine\) Absence.*2\. A second sense/);
  assert.doesNotMatch(html, /discover|battle|roulette|bonus chance|<button/i);
});

test('PrivateEntry can suppress duplicate badge when header renders NotCollectibleBadge', () => {
  const badgeHtml = renderToStaticMarkup(createElement(NotCollectibleBadge));
  assert.match(badgeHtml, /data-not-collectible-badge="true"/);
  assert.match(badgeHtml, /Not collectible/);

  const entryHtml = renderToStaticMarkup(
    createElement(PrivateEntry, {
      showBadge: false,
      entry: {
        dictionaryOnly: true,
        content: 'aspermia',
        nonCollectibleReason: 'Dictionary only — medical terms stay out of the public game.',
        definitions: { noun: [{ id: 1, definition: 'Test sense.' }] },
        partOfSpeechOrder: ['noun'],
        definitionOrder: { noun: [1] }
      }
    })
  );
  assert.doesNotMatch(entryHtml, /data-not-collectible-badge="true"/);
  assert.match(entryHtml, /role="status"/);
  assert.match(entryHtml, /Private dictionary lookup/);
});
