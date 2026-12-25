const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { MemoryRouter } = require('react-router-dom');
const { buildSync } = require('esbuild');

// The real card and the real Ask Lumine button, bundled as the app has them.
const root = path.resolve(__dirname, '..');
const { outputFiles } = buildSync({
  absWorkingDir: root,
  entryPoints: ['src/components/Build/ProjectChannel/TeamBranchSuggestion.tsx'],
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

const card = {
  rootBuildId: 1,
  branchBuildId: 2,
  ownerUserId: 3,
  contributorUserId: 4,
  status: 'open'
};

function render(suggestion, props = {}) {
  const buttons = [];
  const create = React.createElement;
  React.createElement = (type, given, ...children) => {
    if (type === 'button') buttons.push(given);
    return create(type, given, ...children);
  };
  try {
    const html = renderToStaticMarkup(
      create(
        MemoryRouter,
        null,
        create(mod.exports.default, {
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
      ask: buttons.find((button) => button['data-testid'] === 'ask-8')
    };
  } finally {
    React.createElement = create;
  }
}

test('pressing Ask Lumine on a suggestion always asks built-in Lumine', () => {
  const batteryOffers = {
    offers: [
      { id: 5, ownerUserId: 3, donorUserId: 4, donorUsername: 'maker', status: 'active', availableEnergyUnits: 9 }
    ]
  };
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
