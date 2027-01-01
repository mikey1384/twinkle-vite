const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { transformSync } = require('esbuild');

const inputRoot = path.resolve(
  __dirname,
  '../src/containers/Chat/Body/MessagesContainer/MessageInput'
);

function load(filename, dependencies = {}) {
  const { code } = transformSync(
    readFileSync(path.join(inputRoot, filename), 'utf8'),
    { loader: 'tsx', format: 'cjs', jsx: 'transform' }
  );
  const mod = { exports: {} };
  new Function('require', 'module', 'exports', code)((name) => {
    assert.ok(Object.hasOwn(dependencies, name), `Unexpected dependency: ${name}`);
    return dependencies[name];
  }, mod, mod.exports);
  return mod.exports;
}

let menuItems = [];
let menuHeading = null;
const {
  applyAskSendPostFailure,
  applyAskSendServerAck,
  beginArmedSendSubmit,
  createInitialTeamChatAskSendState,
  isAskRunnerLocked,
  resolveTeamChatArmedRunner
} = load('teamChatAskSendState.ts');
const { default: AskRunnerPicker } = load('AskRunnerPicker.tsx', {
  react: React,
  '~/components/Icon': () => null,
  '~/components/Build/HeaderChip': {
    HeaderMenu: ({ heading, items, renderTrigger }) => {
      menuItems = items;
      menuHeading = heading;
      return renderTrigger({
        onToggle: () => {},
        triggerProps: { 'aria-haspopup': 'menu', 'aria-expanded': false }
      });
    }
  },
  './composerStyles': {}
});

const claude = { id: 7, agentName: 'Claude', isEnabled: true, isOnline: true };
const codex = { id: 8, agentName: 'Codex', isEnabled: true, isOnline: false };

function render({
  agents = [claude],
  armed = true,
  busy = false,
  disabled = false,
  askQueue = null,
  locked = false,
  roomLabel = 'Main',
  onSelect = () => {}
} = {}) {
  const runner = resolveTeamChatArmedRunner({
    cliDuty: { defaultCliAgentId: 7, agents },
    askQueue,
    roomLabel
  });
  return renderToStaticMarkup(
    React.createElement(AskRunnerPicker, {
      agents, armed, busy, disabled, hintId: 'hint', locked, onSelect, roomLabel, runner
    })
  );
}

test('the runner shows only while Ask Lumine is on, with who answers and where', () => {
  const off = render({ armed: false });
  assert.match(off, /role="status"/);
  assert.doesNotMatch(off, /Claude|<button/);

  const on = render();
  assert.match(on, /Claude answers each message you send · Replies visible in Main/);
  assert.match(on, />Replies in Main</);
  assert.match(on, /aria-expanded="false"/);
  assert.match(on, /aria-label="Claude, Replies in Main\. Change who answers"/);
});

test('waiting, queued and branch replies keep their own wording', () => {
  assert.match(
    render({ agents: [{ ...claude, isOnline: false }], roomLabel: '반딧불이' }),
    />Waits · replies in 반딧불이</
  );
  const queued = render({ askQueue: { agent: claude, sourceIds: new Set() } });
  assert.match(queued, />Queued · replies in Main</);
  assert.doesNotMatch(queued, /aria-hidden/);
  assert.doesNotMatch(queued, /<button/);
});

test('the menu names the room, marks the current runner and passes the pick on', () => {
  const picks = [];
  render({
    agents: [claude, codex],
    roomLabel: 'Fireflies',
    onSelect: (pick) => picks.push(pick)
  });
  const labels = menuItems.map((item) => renderToStaticMarkup(item.label));
  assert.match(renderToStaticMarkup(menuHeading), /Replies show in Fireflies\./);
  assert.equal(labels.length, 3);
  assert.match(labels[1], /Claude.*, selected/);
  assert.match(labels[2], /Codex.*Offline/);
  assert.deepEqual(menuItems.map((item) => item.current), [false, true, false]);
  menuItems[0].onClick();
  menuItems[2].onClick();
  assert.deepEqual(picks, [
    { runnerKind: 'builtin', targetAgentId: null },
    { runnerKind: 'cli', targetAgentId: 8 }
  ]);
});

test('there is no menu without a choice or while a failed send awaits retry', () => {
  const builtinOnly = render({ agents: [] });
  assert.match(builtinOnly, /Built-in Lumine/);
  assert.doesNotMatch(builtinOnly, /<button/);
  const locked = render({ locked: true });
  assert.match(locked, /Claude/);
  assert.doesNotMatch(locked, /<button/);
});

test('while Lumine is answering it says messages just post, and waits to change who answers', () => {
  const html = render({ busy: true });
  assert.match(html, />Busy · just posts</);
  assert.match(html, /What you send now just posts/);
  assert.match(html, /disabled=""/);
});

test('the picker is disabled with the switch, and the switch reads its hint', () => {
  const off = render({ disabled: true });
  assert.match(off, /<button type="button" disabled=""/);
  assert.doesNotMatch(off, /aria-haspopup/);
  assert.match(off, /<span id="hint" role="status"/);
  const buttons = readFileSync(
    path.join(inputRoot, 'RightButtons/AddButtons.tsx'),
    'utf8'
  );
  assert.match(buttons, /disabled: disabled \|\| askLumineDisabled,\s*hintId/);
  assert.match(buttons, /disabled=\{disabled \|\| askLumineDisabled\}/);
  assert.match(buttons, /aria-describedby=\{askLumineArmed \? askLumineHintId/);
});

test('the runner cannot change while a send is pending or its draft can be retried', () => {
  const runner = resolveTeamChatArmedRunner({});
  const start = { ...createInitialTeamChatAskSendState(), armed: true };
  assert.equal(isAskRunnerLocked(start, 'hello'), false);

  const sending = beginArmedSendSubmit({
    state: start, text: 'hello', channelId: 9, subchannelId: 0, runner,
    makeNonce: () => 'n1'
  }).nextState;
  assert.equal(isAskRunnerLocked(sending, ''), true);
  assert.equal(isAskRunnerLocked(sending, 'next message'), true);

  const failed = applyAskSendPostFailure({ state: sending, clientNonce: 'n1' });
  assert.equal(isAskRunnerLocked(failed, 'hello'), true);
  // The notice is gone after switching off and on again
  const reopened = { ...failed, postFailureNotice: '' };
  assert.equal(isAskRunnerLocked(reopened, 'hello '), true);
  assert.equal(isAskRunnerLocked(reopened, 'another message'), false);

  const saved = applyAskSendServerAck({
    state: sending, clientNonce: 'n1', messageId: 5
  }).nextState;
  assert.equal(isAskRunnerLocked(saved, ''), false);
});

test('the Ask Lumine control takes its colors from the profile theme', () => {
  const styles = readFileSync(path.join(inputRoot, 'composerStyles.ts'), 'utf8');
  const ask = styles.slice(styles.indexOf('composerAskLumineGroupClass'));
  assert.match(ask, /&\[data-checked='true'\] \{\s*background: var\(--tw-accent,/);
  assert.doesNotMatch(
    ask,
    /#(7650d4|5d34b1|5b3da8|595078|dad9e9|f0ebff|f0ecff|f5f3ff|e7ddff|bba5f2|c4b5fd|ddd6fe)/i
  );
});
