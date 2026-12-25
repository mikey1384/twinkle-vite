const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { MemoryRouter } = require('react-router-dom');
const { buildSync } = require('esbuild');

const root = path.resolve(__dirname, '..');
function load(file) {
  const { outputFiles } = buildSync({
    absWorkingDir: root,
    entryPoints: [`src/components/Build/ProjectChannel/${file}`],
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'node',
    packages: 'external',
    jsx: 'transform',
    define: { 'import.meta.env': '{}' }
  });
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', outputFiles[0].text)(
    require,
    mod,
    mod.exports
  );
  return mod.exports;
}
// The real card and the real Ask Lumine button, bundled as the app has them.
const { default: Card } = load('TeamBranchSuggestion.tsx');
const queue = load('askQueue.ts');

const card = {
  rootBuildId: 1,
  branchBuildId: 2,
  ownerUserId: 3,
  contributorUserId: 4,
  status: 'open'
};

const batteryOffers = {
  offers: [
    { id: 5, ownerUserId: 3, donorUserId: 4, donorUsername: 'maker', status: 'active', availableEnergyUnits: 9 }
  ]
};

// menuOpen starts the button's only on/off state, its menu, as open.
function render(suggestion, props = {}, menuOpen = false) {
  const buttons = [];
  const menuChanges = [];
  const create = React.createElement;
  const useState = React.useState;
  if (menuOpen)
    React.useState = (initial) => {
      const [value, set] = useState(initial === false ? true : initial);
      if (initial !== false) return [value, set];
      return [value, (next) => { menuChanges.push(next); set(next); }];
    };
  React.createElement = (type, given, ...children) => {
    if (type === 'button') buttons.push(given);
    return create(type, given, ...children);
  };
  try {
    const html = renderToStaticMarkup(
      create(
        MemoryRouter,
        null,
        create(Card, {
          suggestion,
          messageId: 8,
          isFounder: true,
          viewerUserId: 3,
          testIdPrefix: 'ask',
          onAskLumine() {},
          ...props
        })
      )
    );
    return {
      html,
      menuChanges,
      pick: (id) => buttons.find((button) => button['data-testid'] === id),
      ask: buttons.find((button) => button['data-testid'] === 'ask-8')
    };
  } finally {
    React.createElement = create;
    React.useState = useState;
  }
}

test('pressing Ask Lumine on a suggestion always asks built-in Lumine', () => {
  for (const props of [{}, { batteryOffers }]) {
    const sent = [];
    const shown = render(card, { ...props, onAskLumine: (...args) => sent.push(args) });
    assert.equal(shown.html.includes('ask-chevron-8'), Boolean(props.batteryOffers));
    shown.ask.onClick();
    assert.equal(sent.length, 1);
    assert.equal(sent[0][0], 8);
    assert.equal(sent[0][1].targetRunner, 'builtin');
    assert.equal(sent[0][1].targetAgentId, undefined);
  }
});

test('the card follows the reply: asked, answered, then free again', () => {
  const working = render({ ...card, lumineReply: 'working' });
  assert.equal(working.ask.disabled, true);
  assert.match(working.html, /Lumine is replying in this chat/);
  const answered = render({ ...card, lumineReply: 'answered' });
  assert.equal(answered.ask.disabled, true);
  assert.match(answered.html, /Lumine replied in this chat/);
  // Failed, stopped or deleted: the server sends the card without a reply.
  const freed = render(card);
  assert.ok(!freed.ask.disabled);
  assert.doesNotMatch(freed.html, /Already requested/);
  assert.ok(render(card, { asking: true }).ask.disabled);
  for (const status of ['declined', 'closed'])
    assert.equal(render({ ...card, status }).ask, undefined);
  assert.equal(render(card, { isFounder: false, viewerUserId: 4 }).ask, undefined);
});

test("choosing a teammate's battery sends that offer with the press", () => {
  const sent = [];
  const shown = render(
    card,
    { batteryOffers, onAskLumine: (...args) => sent.push(args) },
    true
  );
  assert.match(shown.html, /ask-menu-8/);
  shown.pick('ask-pick-battery-5-8').onClick();
  assert.equal(sent.length, 1);
  assert.equal(sent[0][0], 8);
  assert.equal(sent[0][1].targetRunner, 'builtin');
  assert.equal(sent[0][1].batteryOfferId, 5);
});

test('the battery menu closes once Lumine is asked', () => {
  const asked = render({ ...card, lumineReply: 'working' }, { batteryOffers }, true);
  assert.deepEqual(asked.menuChanges, [false]);
  assert.doesNotMatch(asked.html, /ask-menu-8/);
});

test('coming back online updates a card above the newest page', () => {
  const message = (id, branchSuggestion) => ({ id, branchSuggestion });
  const newest = { messages: [message(90), message(91)] };
  const working = message(40, { ...card, lumineReply: 'working' });
  const answered = message(40, { ...card, lumineReply: 'answered' });
  const loaded = {
    40: { id: 40, settings: { buildTeamBranchSuggestion: card } },
    41: { id: 41 },
    90: { id: 90, settings: { buildTeamBranchSuggestion: card } }
  };
  assert.equal(queue.olderSuggestionCursor(newest.messages, loaded), 41);
  assert.equal(queue.olderSuggestionCursor(newest.messages, { 41: loaded[41] }), 0);
  const known = new Map([[40, working], [41, message(41)]]);
  // Without the older page the card keeps what it showed.
  assert.equal(queue.reloadMessages(known, newest).get(40), working);
  const page = queue.withOlderSuggestions(newest, [message(39), answered]);
  const after = queue.reloadMessages(known, page);
  assert.equal(after.get(40), answered);
  assert.deepEqual([...after.keys()], [40, 90, 91]);
});
