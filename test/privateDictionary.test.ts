import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import PrivateEntry from '../src/containers/Chat/Body/Collect/Vocabulary/Definition/PrivateEntry';

test('a private lookup shows the ordered entry and reason even with stale game state', () => {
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
  assert.ok(html.includes(entry.nonCollectibleReason));
  assert.match(html, /noun.*1\. \(medicine\) Absence.*2\. A second sense/);
  assert.doesNotMatch(html, /discover|collect|battle|roulette|bonus chance|<button/i);
});
