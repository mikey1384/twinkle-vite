import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { compileChat } from './fixtures/chatComposerHeight.mjs';

const require = createRequire(import.meta.url);
const {
  chromium
} = require('/Users/mikey/.npm-packages/lib/node_modules/playwright');

// Team Chat by default and its owner controls, with the real chat, project
// panel and settings. The fixture answers as the server would.
const socket = `
  const handlers = (window.socketHandlers = {});
  const none = () => {};
  const socket = {
    connected: true, emit: none, connect: none, disconnect: none, io: { on: none, off: none },
    on: (event, fn) => { (handlers[event] ||= new Set()).add(fn); return socket; },
    off: (event, fn) => { handlers[event]?.delete(fn); return socket; }
  };
  module.exports = { socket, socketKeepalive: { connected: none, disconnected: none, ping: none, subscribe: () => none, visibilityChanged: none } };
`;

test('Team Chat by default and who can post', { timeout: 240000 }, async (t) => {
  const { js, css } = await compileChat({ entry: 'teamPosting.tsx', socket });
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--mute-audio']
  });
  t.after(() => browser.close());

  async function open(chatCase, { width = 1180, height = 800 } = {}) {
    const page = await browser.newPage({ viewport: { width, height } });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/*', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><meta name="viewport" content="width=device-width"><body><div id="App"></div><div id="modal"></div></body>'
      })
    );
    await page.goto('http://chat.test/');
    await page.addStyleTag({ content: css });
    await page.evaluate((name) => (window.chatCase = name), chatCase);
    await page.addScriptTag({ content: js });
    page.errors = errors;
    return page;
  }
  const calls = (page, name) =>
    page.evaluate((n) => window.calls.filter(([key]) => key === n).map(([, args]) => args), name);
  const changed = (page, patch) =>
    page.evaluate((next) => {
      const { viewer, ...rest } = next;
      Object.assign(window.posting, rest);
      Object.assign(window.posting.viewer, viewer);
      for (const fn of window.socketHandlers.team_chat_posting_changed) fn({ channelId: 900 });
    }, patch);

  await t.test('a new project shows an empty chat, and its first message makes it', async () => {
    const page = await open('solo');
    await page.getByTestId('empty-team-chat').waitFor();
    assert.equal(await page.getByText('Start Team Channel').count(), 0);
    await page.getByText('New teammates can read earlier messages.').waitFor();
    await page.getByPlaceholder('Write in Team Chat...').fill('My plan');
    await page.getByRole('button', { name: 'Send' }).click();
    await page.getByTestId('empty-team-chat').waitFor({ state: 'detached' });
    assert.equal((await calls(page, 'postProjectChannelMessage'))[0].content, 'My plan');
    assert.deepEqual(page.errors, []);
    await page.close();
  });

  await t.test('without it, a project still has its Start card', async () => {
    const page = await open('solo before');
    await page.getByRole('button', { name: 'Start Team Channel' }).waitFor();
    await page.close();
  });

  await t.test('the note goes once a teammate is there', async () => {
    const alone = await open('chat alone owner');
    await alone.getByText('New teammates can read earlier messages.').waitFor();
    await alone.close();
    // with both switches off, nothing new shows
    const off = await open('chat alone owner controlsOff');
    await off.locator('textarea').waitFor();
    assert.equal(await off.getByText('New teammates can read earlier messages.').count(), 0);
    await off.close();
    const inProject = await open('project alone');
    await inProject.getByText('New teammates can read earlier messages.').waitFor();
    await inProject.close();
    const project = await open('project alone controlsOff');
    await project.getByPlaceholder('Message your team...').waitFor();
    assert.equal(await project.getByText('New teammates can read earlier messages.').count(), 0);
    await project.close();
    const joined = await open('chat joined owner');
    await joined.locator('textarea').waitFor();
    assert.equal(await joined.getByText('New teammates can read earlier messages.').count(), 0);
    await joined.close();
  });

  await t.test('a mute closes the box at once, says until when, and opens it again', async () => {
    const page = await open('chat');
    await page.locator('textarea').fill('half a thought');
    await changed(page, {
      viewer: { canPost: false, reason: 'muted', mutedUntil: Math.floor(Date.now() / 1000) + 3600 }
    });
    await page.getByText(/You’re muted in this chat until \d/).waitFor();
    assert.equal(await page.locator('textarea').isVisible(), false);
    await changed(page, { viewer: { canPost: true, reason: null, mutedUntil: 0 } });
    await page.locator('textarea').waitFor({ state: 'visible' });
    await page.close();
  });

  for (const [scene, text] of [
    ['chat mutedForever', 'You’re muted in this chat until the owner undoes it.'],
    ['chat onlyMe', 'Only the project owner can post here.'],
    ['chat notChosen', 'Only chosen people can post here.']
  ]) {
    await t.test(scene, async () => {
      const page = await open(scene);
      await page.getByText(text).waitFor();
      await page.close();
    });
  }

  await t.test('slow mode counts down and keeps what is typed', async () => {
    const page = await open('chat slow');
    await page.locator('textarea').fill('one');
    await page.keyboard.press('Enter');
    await page.getByText(/You can write again in (29|30) seconds\./).waitFor();
    await page.getByText(/You can write again in 2[5-8] seconds\./).waitFor();
    await page.close();
    const typing = await open('chat');
    await typing.locator('textarea').fill('still here');
    await changed(typing, {
      viewer: { slowSeconds: 30, nextPostAt: Math.floor(Date.now() / 1000) + 3 }
    });
    await typing.getByText(/Slow mode is on/).waitFor();
    await typing.locator('textarea').waitFor({ state: 'visible', timeout: 8000 });
    assert.equal(await typing.locator('textarea').inputValue(), 'still here');
    await typing.close();
  });

  await t.test('a refused message stays in the chat and the rules are read again', async () => {
    const page = await open('chat');
    await page.locator('textarea').waitFor();
    await page.evaluate(() => (window.refuse = 'muted'));
    const before = (await calls(page, 'loadTeamPosting')).length;
    await page.locator('textarea').fill('keep me');
    await page.keyboard.press('Enter');
    await page.getByText('Not sent: you’re muted in this chat. Copy it if you want to keep it.').waitFor();
    assert.equal(await page.locator('[data-rich-text-body]', { hasText: 'keep me' }).filter({ visible: true }).count(), 1);
    await page.waitForTimeout(200);
    assert.ok((await calls(page, 'loadTeamPosting')).length > before);
    await page.close();
  });

  await t.test('the owner chooses who can post, and saves it with the window', async () => {
    const page = await open('settings');
    await page.getByRole('radio', { name: 'People I choose' }).check();
    await page.getByRole('checkbox', { name: 'jun can post' }).check();
    await page.getByRole('button', { name: 'Done' }).click();
    await page.getByRole('switch', { name: 'Slow mode' }).check();
    await page.getByRole('button', { name: 'Save channel settings' }).click();
    await page.waitForFunction(() => window.calls.some(([name]) => name === 'onDone'));
    const [saved] = await calls(page, 'saveTeamPosting');
    assert.deepEqual(saved, {
      channelId: 900, subchannelId: 0, mode: 'chosen', posterIds: [61], slowMode: true
    });
    assert.equal((await calls(page, 'onDone'))[0].editedOnlyOwnerCanPost, false);
    assert.deepEqual(page.errors, []);
    await page.close();
  });

  await t.test('muting happens at once and can be undone', async () => {
    const page = await open('settings');
    await page.getByRole('button', { name: 'Mute someone' }).click();
    assert.equal(await page.getByRole('radio', { name: 'mina' }).count(), 0); // not the owner
    await page.getByRole('radio', { name: 'leo' }).check();
    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByRole('button', { name: 'An hour' }).click();
    await page.getByRole('button', { name: 'Unmute leo' }).click();
    await page.getByRole('button', { name: 'Unmute leo' }).waitFor({ state: 'detached' });
    assert.deepEqual(
      (await calls(page, 'muteTeamChatMember')).map(({ length }) => length),
      ['hour', null]
    );
    await page.close();
  });

  await t.test('with the controls off, the old switch stays', async () => {
    const page = await open('settings controlsOff onlyMe');
    await page.getByRole('switch', { name: 'Only the owner can post on Main' }).waitFor();
    assert.equal(await page.getByRole('radio').count(), 0);
    await page.close();
    const chat = await open('chat controlsOff onlyMe');
    await chat.getByPlaceholder(/Only the owner can post/).waitFor();
    await chat.close();
  });

  await t.test('everything fits a 320 px phone, with long names and 44 px controls', async () => {
    for (const scene of ['settings chosen mutes slow long', 'branch chosen mutes long', 'chat muted long', 'solo long groups']) {
      const page = await open(scene, { width: 320, height: 640 });
      await page.waitForTimeout(600);
      const { wide, small } = await page.evaluate(() => ({
        wide: document.documentElement.scrollWidth,
        small: [...document.querySelectorAll('fieldset label, .people button, .muting button, section[aria-label="Muted people"] > button')]
          .filter((el) => el.getBoundingClientRect().height < 43.5)
          .map((el) => el.textContent)
      }));
      assert.ok(wide <= 320, `${scene}: ${wide} wide`);
      assert.deepEqual(small, [], scene);
      assert.deepEqual(page.errors, [], scene);
      await page.close();
    }
  });
});
