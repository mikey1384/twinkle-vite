import assert from 'node:assert/strict';
import test from 'node:test';
import {
  WAND_SPOTLIGHT_PARAM,
  pickRealWandTrigger,
  readWandSpotlightParam,
  wandSpotlightPath,
  withoutWandSpotlightParam
} from '../src/components/SponsoredHelp/wandSpotlight';
import {
  nextWandDemoSpots,
  wandDemoBanner,
  wandDemoSpotsLine
} from '../src/components/SponsoredHelp/wandDemoModel';
import { readWebsiteAgentDemo } from '../src/helpers/websiteAgentDemo';

// Show, don't tell (Mikey 12-05): Zero/Ciel's Wand demo card and its
// "Show me the real Wand button" spotlight.

test('the real-button link carries the persona and leaves the address clean', () => {
  const path = wandSpotlightPath('lily kim', 'ciel');
  assert.equal(path, `/users/lily%20kim?${WAND_SPOTLIGHT_PARAM}=ciel`);
  const search = path.slice(path.indexOf('?'));
  assert.equal(readWandSpotlightParam(search), 'ciel');
  assert.equal(readWandSpotlightParam('?highlightWand=1'), 'zero');
  assert.equal(readWandSpotlightParam('?tab=all'), null);
  assert.equal(readWandSpotlightParam(''), null);
  assert.equal(withoutWandSpotlightParam(search), '');
  assert.equal(withoutWandSpotlightParam('?tab=all&highlightWand=zero'), '?tab=all');
});

function candidate({
  inDemo = false,
  onBoard = false,
  rendered = true
}: { inDemo?: boolean; onBoard?: boolean; rendered?: boolean }) {
  return {
    closest(selector: string) {
      if (selector.includes('data-wand-demo')) return inDemo ? {} : null;
      if (selector.includes('profile-home:message-board')) return onBoard ? {} : null;
      return null;
    },
    getClientRects() {
      return { length: rendered ? 1 : 0 };
    }
  };
}

test('the spotlight points at a real, visible Wand button, the message board’s first', () => {
  const demo = candidate({ inDemo: true, onBoard: true });
  const hidden = candidate({ rendered: false, onBoard: true });
  const feed = candidate({});
  const board = candidate({ onBoard: true });
  assert.equal(pickRealWandTrigger([demo, hidden, feed, board]), board);
  assert.equal(pickRealWandTrigger([demo, hidden, feed]), feed);
  assert.equal(pickRealWandTrigger([demo, hidden]), null);
});

test('the demo says who sponsored the chat and counts the pretend spots', () => {
  assert.equal(wandDemoBanner('mia'), 'You’re using one right now · mia sponsored this chat');
  assert.equal(wandDemoBanner('  '), 'The Wand button · try it right here');
  assert.equal(nextWandDemoSpots(5, false), 5);
  assert.equal(nextWandDemoSpots(5, true), 4);
  assert.equal(nextWandDemoSpots(0, true), 0);
  assert.equal(wandDemoSpotsLine(5, 4), '4 of 5 sponsored spots left');
  assert.equal(wandDemoSpotsLine(1, 0), '0 of 1 sponsored spot left');
  assert.equal(wandDemoSpotsLine(0, 0), 'Friends use their own AI Energy');
});

test('a reply’s demo is read from its own field, apart from any card', () => {
  const settings = JSON.stringify({
    websiteAgentCard: { type: 'choice', id: 'x', question: 'Try it?', options: ['Yes', 'Later'] },
    websiteAgentDemo: { kind: 'wand_button', persona: 'ciel', sponsoredByUsername: ' mia ' }
  });
  assert.deepEqual(readWebsiteAgentDemo(settings), {
    kind: 'wand_button',
    persona: 'ciel',
    sponsoredByUsername: 'mia'
  });
  // the replying persona fills in a missing one; unknown demos are left out
  assert.equal(readWebsiteAgentDemo({ websiteAgentDemo: { kind: 'wand_button' } }, 'ciel')?.persona, 'ciel');
  assert.equal(readWebsiteAgentDemo({ websiteAgentDemo: { kind: 'lumine_tour' } }), null);
  assert.equal(readWebsiteAgentDemo({ websiteAgentCard: { type: 'download' } }), null);
  assert.equal(readWebsiteAgentDemo('not json'), null);
});
