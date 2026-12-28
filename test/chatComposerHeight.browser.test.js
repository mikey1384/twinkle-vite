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
  // A draft too long for a short window scrolls inside its box.
  {
    width: 1280,
    height: 500,
    cases: ['dm', 'team', 'team chess', 'longDraft', 'team reply longDraft']
  },
  { width: 932, height: 430, cases: ['longDraft', 'team reply longDraft'] },
  { width: 901, height: 745, cases: ['longDraft', 'team reply longDraft'] },
  // Just above the height where the box stops being capped.
  { width: 901, height: 801, cases: ['team longDraft', 'team reply longDraft'] },
  { width: 1512, height: 900, cases: ['channel', 'team', 'topic', 'draft'] },
  { width: 1920, height: 1080, cases: ['channel', 'team', 'chess', 'draft'] },
  { width: 390, height: 700, cases: ['channel', 'dm', 'team reply'] }
];

// The tallest things to reply to, over a draft with more lines than fit.
const tallReplies = ['chess', 'team chess', 'longReply', 'team longReply'];
const withCall = tallReplies.map((reply) => `call ${reply}`);
const tightSizes = [
  { width: 1180, height: 760, cases: ['call team', ...tallReplies, ...withCall] },
  { width: 1180, height: 801, cases: ['team chess', 'call team chess'] },
  { width: 1280, height: 600, cases: [...tallReplies, ...withCall] },
  { width: 1512, height: 900, cases: ['call team chess'] },
  // The page is drawn 1.5 times larger here.
  { width: 2268, height: 900, cases: withCall },
  // Lower than this, a call and a tall reply do not fit with any draft.
  { width: 1280, height: 500, cases: tallReplies }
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
                const scrollBars = await page
                  .locator('textarea')
                  .evaluateAll((areas) =>
                    areas.map((area) => [
                      getComputedStyle(area).overflowY === 'auto',
                      area.scrollHeight > area.offsetHeight
                    ])
                  );
                for (const [shown, needed] of scrollBars) {
                  assert.equal(shown, needed, 'a scroll bar only when needed');
                }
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
            let start = await readingAt();
            const target = (kind) => () =>
              page.evaluate((name) => window.chat.target(name), kind);
            const changes = {
              'a longer draft': () => page.fill('textarea', 'a\nb\nc\nd\ne'),
              'a shorter draft': () => page.fill('textarea', 'a'),
              'a reply': target('reply'),
              'no reply': target(''),
              'a topic reply': target('topic'),
              'a chess position': target('chess'),
              'no chess position': target('')
            };
            let height = (await page.evaluate(measureChat)).composer;
            const check = async (change) => {
              await settle();
              const box = await page.evaluate(measureChat);
              if (up) {
                const moved = Math.abs((await readingAt()) - start);
                assert.ok(moved <= 1.5, `${chatCase}, ${change}: moved the reader ${moved}px`);
              } else {
                assert.equal(box.fromBottom, 0, `${chatCase}, ${change}: newest line in view`);
              }
              assert.ok(Math.abs(box.past) <= 1, `${chatCase}, ${change}: ${box.past}px past`);
              return box.composer;
            };
            for (const [change, act] of Object.entries(changes)) {
              await act();
              const next = await check(change);
              assert.ok(
                Math.abs(next - height) > 20,
                `${chatCase}, ${change}: composer stayed ${next}px`
              );
              height = next;
            }
            // The box measures itself on every key, at the same height. Close
            // to the newest line, a box that collapses meanwhile pulls the
            // reader down to it.
            await page.fill('textarea', 'a\nb\nc\nd\ne');
            height = await check('five lines');
            if (up) {
              await page.evaluate(() => {
                window.chat.list().scrollTop = -50;
              });
              await settle();
              start = await readingAt();
            }
            await page.focus('textarea');
            await page.keyboard.press('End');
            for (const key of ['x', 'y', 'Backspace']) {
              await page.keyboard.press(key);
              assert.equal(await check(`typing ${key}`), height);
            }
            await page.close();
          }
          await context.close();
        });
        await suite.test('a reader scrolling while the composer changes height keeps their place', async () => {
          const context = await browser.newContext();
          const page = await openChat(context, bundle, {
            chatCase: 'channel',
            width: 1512,
            height: 900,
            errors
          });
          const moved = await page.evaluate(async () => {
            const list = window.chat.list();
            const wait = () => new Promise((done) => setTimeout(done, 300));
            const row = () =>
              document
                .querySelector('[data-chat-message-id="110"]')
                .getBoundingClientRect().top;
            list.scrollTop = -300;
            await wait();
            const start = row();
            const result = [];
            for (const kind of ['reply', '']) {
              list.dispatchEvent(new WheelEvent('wheel', { deltaY: -4 }));
              list.scrollTop -= 4;
              window.chat.target(kind);
              await wait();
              result.push(row() - start);
            }
            return result;
          });
          // The scroll of that one frame may be lost, 4px each time.
          assert.ok(
            moved.every((px) => px > -1.5 && px < 9.5),
            `moved ${moved}`
          );
          await context.close();
        });

        await suite.test('a chess board that closes near the top of the chat keeps the reader in place', async () => {
          const context = await browser.newContext();
          const page = await openChat(context, bundle, {
            chatCase: 'chess',
            width: 1180,
            height: 760,
            errors
          });
          for (const fromTop of [160, 90]) {
            const moved = await page.evaluate(async (away) => {
              const list = window.chat.list();
              const wait = () => new Promise((done) => setTimeout(done, 300));
              window.chat.target('chess');
              await wait();
              list.scrollTop = list.clientHeight - list.scrollHeight + away;
              await wait();
              const { top } = list.getBoundingClientRect();
              const row = [...list.querySelectorAll('[data-chat-message-id]')]
                .find((item) => item.getBoundingClientRect().top > top);
              const start = row.getBoundingClientRect().top;
              window.chat.target('');
              await wait();
              return row.getBoundingClientRect().top - start;
            }, fromTop);
            assert.ok(Math.abs(moved) <= 1.5, `${fromTop}px: moved ${moved}`);
          }
          await context.close();
        });
        assert.deepEqual(errors, []);
      } finally {
        await browser.close();
      }
    }
  );

  test(
    `a long draft leaves room for a tall reply and a call (${name})`,
    { timeout: 200000 },
    async (suite) => {
      bundle ||= await compileChat();
      const browser = await engine.launch({
        headless: true,
        args: name === 'chromium' ? ['--mute-audio'] : []
      });
      const errors = [];
      const checkDraft = async (page) => {
        const { past } = await page.evaluate(measureChat);
        assert.ok(Math.abs(past) <= 1, `${past}px past the panel`);
        const draft = await page.locator('textarea').evaluate((area) => {
          const style = getComputedStyle(area);
          const padding =
            parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
          return {
            lines:
              ((area.clientHeight - padding) * 30) /
              (area.scrollHeight - padding),
            scrolls: style.overflowY === 'auto'
          };
        });
        assert.ok(draft.lines >= 2.9, `${draft.lines} lines of the draft`);
        assert.ok(draft.scrolls, 'the rest of the draft can be scrolled to');
      };
      try {
        for (const { width, height, cases } of tightSizes) {
          const context = await browser.newContext();
          for (const reply of cases) {
            await suite.test(`${reply}, ${width}x${height}`, async () => {
              const chatCase = `${reply} longDraft`;
              const page = await openChat(context, bundle, {
                chatCase,
                width,
                height,
                errors
              });
              await checkDraft(page);
              await page.close();
            });
          }
          await context.close();
        }
        await suite.test('opening a reply over a draft already typed', async () => {
          const context = await browser.newContext();
          const page = await openChat(context, bundle, {
            chatCase: 'team longDraft',
            width: 1180,
            height: 801,
            errors
          });
          const height = () =>
            page.locator('textarea').evaluate((area) => area.clientHeight);
          const before = await height();
          await page.evaluate(() => window.chat.target('chess'));
          await page.waitForFunction(
            (tall) => document.querySelector('textarea').clientHeight < tall,
            before,
            { timeout: 5000 }
          );
          await checkDraft(page);
          await context.close();
        });
        assert.deepEqual(errors, []);
      } finally {
        await browser.close();
      }
    }
  );
}
