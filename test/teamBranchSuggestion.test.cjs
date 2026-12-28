const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { MemoryRouter } = require('react-router-dom');
const { buildSync, transformSync } = require('esbuild');

const root = path.resolve(__dirname, '..');
function load(file) {
  const { outputFiles } = buildSync({
    absWorkingDir: root,
    entryPoints: [`src/${file}`],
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
const { default: Card } = load('components/Build/ProjectChannel/TeamBranchSuggestion.tsx');
const messages = load('components/Build/ProjectChannel/channelMessages.ts');
// The real chat reducer with its real settings merge. Its other imports would
// open the site's socket, and these actions use none of them.
const chatReducer = (() => {
  const mod = { exports: {} };
  const real = {
    '~/helpers/chatReplyTargetSettings': load('helpers/chatReplyTargetSettings.ts'),
    '.': { initialChatState: {} }
  };
  new Function(
    'require',
    'module',
    'exports',
    transformSync(
      readFileSync(path.join(root, 'src/contexts/Chat/reducer.ts'), 'utf8'),
      { loader: 'ts', format: 'cjs' }
    ).code
  )((name) => real[name] || {}, mod, mod.exports);
  return mod.exports.default;
})();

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

test('the battery menu closes when the main half is pressed or the last offer goes', () => {
  const sent = [];
  const pressed = render(
    card,
    { batteryOffers, onAskLumine: (...args) => sent.push(args) },
    true
  );
  assert.deepEqual(pressed.menuChanges, []);
  pressed.ask.onClick();
  assert.equal(sent.length, 1);
  assert.deepEqual(pressed.menuChanges, [false]);
  assert.deepEqual(render(card, { batteryOffers: { offers: [] } }, true).menuChanges, [false]);
  // Another Lumine run turned the button off.
  assert.deepEqual(render(card, { batteryOffers, running: true }, true).menuChanges, [false]);
});

test('an older card keeps its latest state after switching chats and coming back', () => {
  const row = (id) => ({
    id,
    // It arrived live, so it still carries the card as it was then.
    branchSuggestion: card,
    rootType: 'buildTeamBranchSuggestion',
    // Some paths leave settings as text.
    settings: JSON.stringify({ buildTeamBranchSuggestion: card })
  });
  let state = {
    selectedChannelId: 51,
    channelsObj: {
      51: { id: 51, loaded: true, messageIds: [90, 40], messagesObj: { 40: row(40), 90: { id: 90 } } },
      52: { id: 52, loaded: true, messageIds: [], messagesObj: {} }
    }
  };
  const visit = (channelId) => {
    state = chatReducer(state, { type: 'UPDATE_SELECTED_CHANNEL_ID', channelId });
    assert.equal(state.selectedChannelId, channelId);
  };
  // What the socket and every loaded page do with a card.
  const update = (lumineReply) => {
    for (const change of messages.suggestionCardUpdates(51, [
      { id: 40, branchSuggestion: { ...card, ...(lumineReply ? { lumineReply } : {}) } },
      { id: 90 }
    ]))
      state = chatReducer(state, { type: 'UPDATE_MESSAGE_SETTINGS', ...change });
  };
  const shown = () =>
    render(messages.readTeamSuggestion(state.channelsObj[51].messagesObj[40]));

  assert.ok(!shown().ask.disabled);
  update('working');
  visit(52);
  visit(51);
  assert.match(shown().html, /Lumine is replying in this chat/);
  visit(52);
  // The answer arrives while the other chat is open.
  update('answered');
  visit(51);
  assert.match(shown().html, /Lumine replied in this chat/);
  assert.equal(shown().ask.disabled, true);
  update();
  assert.ok(!shown().ask.disabled);
});

test('coming back online asks for the page with the newest older card', () => {
  const row = (id, status = 'open') => ({
    id,
    rootType: 'buildTeamBranchSuggestion',
    settings: JSON.stringify({ buildTeamBranchSuggestion: { ...card, status } })
  });
  const page = [{ id: 90 }, { id: 91 }];
  assert.equal(
    messages.olderSuggestionCursor(page, {
      20: row(20), 40: row(40), 41: { id: 41 },
      50: row(50, 'closed'), 60: row(60, 'declined'), 90: row(90)
    }),
    41
  );
  assert.equal(messages.olderSuggestionCursor(page, { 41: { id: 41 } }), 0);
});

test('a slower page load never replaces a newer live update', () => {
  const live = new Map();
  const newer = (turn) => messages.isNewerLive(live, 40, turn);
  // Load 1 starts, the answer lands, then load 1 comes back.
  assert.equal(newer(1), false);
  messages.noteLiveUpdate(live, { message: { id: 40 } }, 1);
  assert.equal(newer(1), true);
  // Load 2 started after the answer, so its copy is current.
  assert.equal(newer(2), false);
  assert.equal(messages.isNewerLive(live, 41, 1), false);
});
