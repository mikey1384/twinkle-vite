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
const { resolveTeamChatArmedRunner } = load('teamChatAskSendState.ts');
const { default: AskRunnerPicker } = load('AskRunnerPicker.tsx', {
  react: React,
  '~/components/Icon': () => null,
  '~/components/Build/HeaderChip': {
    HeaderMenu: ({ items, renderTrigger }) => {
      menuItems = items;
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
      agents, armed, locked, onSelect, roomLabel, runner
    })
  );
}

test('the runner shows only while Ask Lumine is on, with who answers and where', () => {
  const off = render({ armed: false });
  assert.match(off, /role="status"/);
  assert.doesNotMatch(off, /Claude|<button/);

  const on = render();
  assert.match(on, /Ask Claude once · Reply visible in Main/);
  assert.match(on, />One reply in Main</);
  assert.match(on, /aria-expanded="false"/);
  assert.match(on, /aria-label="Claude, One reply in Main\. Change who answers"/);
});

test('waiting, queued and branch replies keep their own wording', () => {
  assert.match(
    render({ agents: [{ ...claude, isOnline: false }], roomLabel: '반딧불이' }),
    />Waits · one reply in 반딧불이</
  );
  const queued = render({ askQueue: { agent: claude, sourceIds: new Set() } });
  assert.match(queued, />Queued · one reply in Main</);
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
  assert.match(labels[0], /The reply shows in Fireflies\./);
  assert.match(labels[2], /Claude.*, selected/);
  assert.match(labels[3], /Codex.*Offline/);
  assert.equal(menuItems[0].onClick, undefined);
  menuItems[1].onClick();
  menuItems[3].onClick();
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

test('the Ask Lumine control takes its colors from the profile theme', () => {
  const styles = readFileSync(path.join(inputRoot, 'composerStyles.ts'), 'utf8');
  const ask = styles.slice(styles.indexOf('composerAskLumineGroupClass'));
  assert.match(ask, /&\[data-checked='true'\] \{\s*background: var\(--tw-accent,/);
  assert.doesNotMatch(
    ask,
    /#(7650d4|5d34b1|5b3da8|595078|dad9e9|f0ebff|f0ecff|f5f3ff|e7ddff|bba5f2|c4b5fd|ddd6fe)/i
  );
});
