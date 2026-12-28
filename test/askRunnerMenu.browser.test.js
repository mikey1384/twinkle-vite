import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const {
  chromium
} = require('/Users/mikey/.npm-packages/lib/node_modules/playwright');
const repo = fileURLToPath(new URL('..', import.meta.url));
const PICKER = '[data-testid=composer-ask-runner-picker]';

// The real picker, HeaderMenu and DropdownList beside a message box that
// sends on Enter, plus an ordinary HeaderMenu that must behave as before.
const fixture = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import AskRunnerPicker from '~/containers/Chat/Body/MessagesContainer/MessageInput/AskRunnerPicker';
import { HeaderMenu } from '~/components/Build/HeaderChip';
window.sent = [];
window.picks = [];
const agents = [
  { id: 7, agentName: 'Claude', isEnabled: true, isOnline: true },
  { id: 8, agentName: 'Codex', isEnabled: true, isOnline: true }
];
function Fixture() {
  const [text, setText] = useState('my draft');
  const [picked, setPicked] = useState({ runnerKind: 'cli', targetAgentId: 7 });
  const [mode, setMode] = useState({});
  window.setMode = setMode;
  return <div style={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column' }}>
    <div>
      <HeaderMenu label="Settings" items={[{ label: 'First', onClick: () => window.picks.push('first') }, { label: 'Second', onClick: () => window.picks.push('second') }]}
        renderTrigger={({ onToggle, triggerProps }) => <button {...triggerProps} data-testid="settings" onClick={onToggle}>Settings</button>} />
    </div>
    <div id="chat" style={{ flex: 1, overflow: 'auto' }}><div style={{ height: 3000 }}>chat</div></div>
    <div style={{ display: 'flex' }}>
      <textarea value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => {
        if (e.key === 'Enter') { e.preventDefault(); window.sent.push(text); }
      }} />
      <AskRunnerPicker agents={agents} armed disabled={!!mode.disabled} hintId="hint" locked={!!mode.locked} roomLabel="Main"
        onSelect={(pick) => { window.picks.push(pick); setPicked(pick); }}
        runner={{ ...picked, queueDraft: false, label: picked.targetAgentId === 7 ? 'Claude' : picked.targetAgentId ? 'Codex' : 'Built-in Lumine', statusHint: 'hint', replyNote: 'One reply in Main', canChooseRunner: true }} />
    </div>
  </div>;
}
createRoot(document.getElementById('root')).render(<Fixture />);
`;

const stubs = {
  '~/helpers':
    'export const isMobile = (n) => /iPhone|Android/.test(n.userAgent); export const throttle = (f) => f;',
  '~/components/Texts/UsernameText': 'export default () => null;',
  '~/components/Icon': 'export default () => null;',
  '~/components/ErrorBoundary':
    'import React from "react"; export default ({ children, style }) => <div style={style}>{children}</div>;',
  'unused-hook':
    'const none = () => {}; export default none; export { none as useViewerHierarchyLevel };',
  '~/contexts':
    'const none = () => undefined; export { none as useAppContext, none as useChatContext, none as useContentContext, none as useHomeContext, none as useInputContext, none as useKeyContext, none as useManagementContext, none as useNotiContext, none as useProfileContext, none as useViewContext, none as useMissionContext, none as useInteractiveContext, none as useExploreContext };'
};

async function bundle() {
  const result = await build({
    stdin: { contents: fixture, loader: 'tsx', resolveDir: repo },
    bundle: true,
    write: false,
    format: 'iife',
    jsx: 'automatic',
    logLevel: 'error',
    define: { 'import.meta.env': '{}', 'process.env.NODE_ENV': '"production"' },
    plugins: [
      {
        name: 'fixture',
        setup(b) {
          // useOutsideClick is real; the other hooks re-exported beside it
          // would pull in most of the app
          b.onResolve({ filter: /^\.\/use[A-Z]/ }, (args) =>
            args.importer.endsWith('/helpers/hooks/index.tsx')
              ? { path: 'unused-hook', namespace: 'stub' }
              : undefined
          );
          b.onResolve({ filter: /^~\// }, (args) =>
            stubs[args.path]
              ? { path: args.path, namespace: 'stub' }
              : b.resolve('./' + args.path.slice(2), {
                  resolveDir: path.join(repo, 'src'),
                  kind: args.kind
                })
          );
          b.onLoad({ filter: /.*/, namespace: 'stub' }, (args) => ({
            contents: stubs[args.path],
            loader: 'tsx',
            resolveDir: repo
          }));
        }
      }
    ]
  });
  return result.outputFiles[0].text;
}

test('the Ask Lumine menu over a message box', async (t) => {
  const script = await bundle();
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--mute-audio']
  });
  t.after(() => browser.close());

  async function open(options = {}) {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    await page.setContent(
      '<meta name="viewport" content="width=device-width"><div id="root"></div>'
    );
    await page.addScriptTag({ content: script });
    await page.locator('textarea').waitFor();
    return page;
  }
  const menu = (page) => page.locator('[role=menu]').count();
  const focus = (page) =>
    page.evaluate(() => {
      const el = document.activeElement;
      return el.tagName === 'TEXTAREA'
        ? 'textarea'
        : `${el.getAttribute('role') || el.tagName}:${el.textContent}`;
    });
  const settle = (page) => page.waitForTimeout(120);
  const autoScroll = (page) =>
    page.evaluate(() => {
      const chat = document.getElementById('chat');
      chat.scrollTop = chat.scrollHeight;
    });
  const phone = {
    viewport: { width: 390, height: 664 },
    hasTouch: true,
    isMobile: true,
    userAgent: 'iPhone'
  };

  await t.test('a message scrolling the chat leaves it open, a member’s touch closes it', async () => {
    const page = await open(phone);
    await page.tap(PICKER);
    await autoScroll(page);
    await settle(page);
    assert.equal(await menu(page), 1);
    await page.touchscreen.tap(150, 100);
    await settle(page);
    assert.equal(await menu(page), 0);

    await page.tap('[data-testid=settings]');
    await settle(page);
    assert.equal(await menu(page), 1);
    await page.evaluate(() => {
      document.getElementById('chat').scrollTop = 0;
    });
    await settle(page);
    assert.equal(await menu(page), 0, 'other menus still close on any scroll');
    await page.context().close();
  });

  await t.test('on a phone the message box keeps focus while choosing', async () => {
    const page = await open(phone);
    await page.locator('textarea').focus();
    await page.tap(PICKER);
    await settle(page);
    assert.equal(await focus(page), 'textarea');
    await page.locator('[role=menuitem]', { hasText: 'Codex' }).tap();
    await settle(page);
    assert.equal(await focus(page), 'textarea');
    assert.equal(await menu(page), 0);
    assert.deepEqual(await page.evaluate(() => window.picks), [
      { runnerKind: 'cli', targetAgentId: 8 }
    ]);
    await page.context().close();
  });

  await t.test('arrows and Enter choose a runner and never send the draft', async () => {
    const page = await open();
    await page.locator('textarea').focus();
    await page.click(PICKER);
    // before focus has had time to move
    await page.keyboard.press('Enter');
    await settle(page);
    assert.deepEqual(await page.evaluate(() => window.sent), []);
    if (!(await menu(page))) await page.click(PICKER);
    await settle(page);
    assert.match(await focus(page), /^menuitem:Claude/);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await settle(page);
    assert.equal(await menu(page), 0);
    assert.equal(await focus(page), 'textarea');
    assert.deepEqual(await page.evaluate(() => window.sent), []);
    assert.equal(
      await page.evaluate(() => window.picks.at(-1).targetAgentId),
      8
    );
    assert.equal(await page.locator('textarea').inputValue(), 'my draft');
    await page.keyboard.press('Enter');
    assert.deepEqual(await page.evaluate(() => window.sent), ['my draft']);
    await page.context().close();
  });

  await t.test('keys typed in the box go to the menu when touch left focus there', async () => {
    const page = await open({ ...phone, userAgent: 'iPad' });
    await page.locator('textarea').focus();
    await page.tap(PICKER);
    await page.keyboard.press('Enter');
    assert.deepEqual(await page.evaluate(() => window.sent), []);
    assert.match(await focus(page), /^menuitem:Claude/);
    await page.keyboard.press('Escape');
    assert.equal(await focus(page), 'textarea');
    assert.equal(await menu(page), 0);
    await page.context().close();
  });

  await t.test('a send or a disabled switch closes the menu and gives focus back', async () => {
    for (const mode of [{ locked: true }, { disabled: true }]) {
      const page = await open();
      await page.locator('textarea').focus();
      await page.click(PICKER);
      await settle(page);
      assert.match(await focus(page), /^menuitem/);
      await page.evaluate((next) => window.setMode(next), mode);
      await settle(page);
      assert.equal(await menu(page), 0);
      assert.equal(await focus(page), 'textarea');
      if (mode.disabled) assert.ok(await page.locator(PICKER).isDisabled());
      await page.context().close();
    }
  });

  await t.test('it stays inside the area above the on-screen keyboard', async () => {
    const page = await open(phone);
    await page.evaluate(() => {
      const area = new EventTarget();
      Object.assign(area, { offsetTop: 200, height: 330 });
      Object.defineProperty(window, 'visualViewport', { value: area });
      window.keyboard = (next) => {
        Object.assign(area, next);
        area.dispatchEvent(new Event('resize'));
      };
    });
    const box = () =>
      page.locator('[role=menu]').evaluate((el) => {
        const { top, bottom } = el.getBoundingClientRect();
        return { top, bottom };
      });
    await page.tap(PICKER);
    let at = await box();
    assert.ok(at.top >= 200 && at.bottom <= 530, JSON.stringify(at));
    await page.evaluate(() => window.keyboard({ offsetTop: 300, height: 120 }));
    await settle(page);
    at = await box();
    assert.ok(at.top >= 300 && at.bottom <= 420, JSON.stringify(at));
    await page.context().close();
  });

  await t.test('an ordinary header menu keeps its place, focus and keys', async () => {
    const page = await open();
    await page.click('[data-testid=settings]');
    await settle(page);
    const { menuTop, triggerBottom } = await page.evaluate(() => ({
      menuTop: document.querySelector('[role=menu]').getBoundingClientRect().top,
      triggerBottom: document
        .querySelector('[data-testid=settings]')
        .getBoundingClientRect().bottom
    }));
    assert.ok(menuTop >= triggerBottom, 'opens downward from the top');
    assert.equal(await focus(page), 'BUTTON:Settings');
    await page.keyboard.press('ArrowDown');
    assert.equal(await focus(page), 'menuitem:First');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    assert.equal(await focus(page), 'BUTTON:Settings');
    assert.deepEqual(await page.evaluate(() => window.picks), ['second']);
    await page.context().close();
  });
});
