import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import {
  compileChat,
  measureChat,
  openChat
} from './fixtures/chatComposerHeight.mjs';

const require = createRequire(import.meta.url);
const {
  chromium,
  webkit
} = require('/Users/mikey/.npm-packages/lib/node_modules/playwright');

const everyCase = [
  'channel',
  'dm',
  'team',
  'topic',
  'team topic',
  'reply',
  'team reply',
  'chess',
  'team chess',
  'draft',
  'team draft',
  'energy',
  'catchingUp',
  'team catchingUp',
  'alert',
  'team alert',
  'call',
  'team call reply',
  'aiCall',
  'blocked'
];
const sizes = [
  // Two side menus leave the conversation its narrowest here.
  { width: 1180, height: 760, cases: everyCase },
  { width: 901, height: 700, cases: ['channel', 'dm', 'team', 'team reply'] },
  { width: 1280, height: 500, cases: ['dm', 'team', 'team chess', 'draft'] },
  { width: 1512, height: 900, cases: ['channel', 'team', 'topic', 'draft'] },
  { width: 1920, height: 1080, cases: ['channel', 'team', 'chess', 'draft'] },
  { width: 390, height: 700, cases: ['channel', 'dm', 'team reply'] }
];

let bundle;
for (const [name, engine] of Object.entries({ chromium, webkit })) {
  test(
    `the message bar ends exactly at the bottom of the chat (${name})`,
    { timeout: 400000 },
    async (suite) => {
      bundle ||= await compileChat();
      const browser = await engine.launch({
        headless: true,
        args: name === 'chromium' ? ['--mute-audio'] : []
      });
      const errors = [];
      try {
        for (const { width, height, cases } of sizes) {
          const context = await browser.newContext();
          for (const chatCase of cases) {
            await suite.test(`${chatCase}, ${width}x${height}`, async () => {
              const page = await openChat(context, bundle, {
                chatCase,
                width,
                height,
                errors
              });
              try {
                const box = await page.evaluate(measureChat);
                assert.ok(
                  Math.abs(box.past) <= 1,
                  `${box.past}px past the panel`
                );
                assert.ok(
                  Math.abs(box.areaToComposer) <= 1,
                  `${box.areaToComposer}px between messages and composer`
                );
                assert.ok(box.list > 20, `message list ${box.list}px`);
              } finally {
                await page.close();
              }
            });
          }
          await context.close();
        }

        await suite.test('a composer that changes height keeps each reader in place', async () => {
          const context = await browser.newContext();
          for (const [chatCase, up] of [
            ['team', 0],
            ['team', 90],
            ['channel', 90]
          ]) {
            const page = await openChat(context, bundle, {
              chatCase,
              width: 1180,
              height: 760,
              errors
            });
            const settle = () => page.waitForTimeout(250);
            await page.evaluate((top) => {
              window.chat.list().scrollTop = -top;
            }, up);
            await settle();
            const readingAt = () =>
              page.evaluate(
                () =>
                  document
                    .querySelector('[data-chat-message-id="119"]')
                    .getBoundingClientRect().top
              );
            const start = await readingAt();
            const changes = {
              'a longer draft': () => page.fill('textarea', 'a\nb\nc\nd\ne'),
              'a shorter draft': () => page.fill('textarea', 'a'),
              'a reply': () => page.evaluate(() => window.chat.target('reply')),
              'no reply': () => page.evaluate(() => window.chat.target('')),
              'a topic reply': () =>
                page.evaluate(() => window.chat.target('topic')),
              'a chess position': () =>
                page.evaluate(() => window.chat.target('chess'))
            };
            for (const [change, act] of Object.entries(changes)) {
              await act();
              await settle();
              const box = await page.evaluate(measureChat);
              if (up) {
                const moved = Math.abs((await readingAt()) - start);
                assert.ok(moved <= 1.5, `${chatCase}, ${change}: moved the reader ${moved}px`);
              } else {
                assert.equal(box.fromBottom, 0, `${chatCase}, ${change}: newest line in view`);
              }
              assert.ok(Math.abs(box.past) <= 1, `${chatCase}, ${change}: ${box.past}px past`);
            }
            await page.close();
          }
          await context.close();
        });
        assert.deepEqual(errors, []);
      } finally {
        await browser.close();
      }
    }
  );
}
