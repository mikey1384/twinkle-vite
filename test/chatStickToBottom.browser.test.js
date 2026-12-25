import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const {
  chromium
} = require('/Users/mikey/.npm-packages/lib/node_modules/playwright');
const repo = fileURLToPath(new URL('..', import.meta.url));
const src = path.join(repo, 'src');

const stubs = {
  requests:
    'const never = () => new Promise(() => {}); export default () => new Proxy({}, { get: () => never });',
  socket: `
    const handlers = {};
    const none = () => {};
    const socket = {
      connected: true,
      on(name, fn) { (handlers[name] ||= new Set()).add(fn); return socket; },
      off(name, fn) { handlers[name]?.delete(fn); return socket; },
      emit: none, connect: none, disconnect: none, io: { on: none, off: none },
      fire(name, payload) { [...(handlers[name] || [])].forEach((fn) => fn(payload)); }
    };
    window.socket = socket;
    module.exports = { socket, socketKeepalive: { connected: none, disconnected: none, ping: none, subscribe: () => none, visibilityChanged: none } };
  `,
  url: 'export default "";'
};

function mainScroll() {
  const body = readFileSync(
    path.join(src, 'containers/Chat/Main.tsx'),
    'utf8'
  ).match(/ {2}async function handleScrollToBottom\(\) \{[\s\S]*?\n {2}\}\n/)[0];
  return `
    import { followChatBottom } from '~/containers/Chat/Body/MessagesContainer/helpers/followChatBottom';
    const deviceIsMobile = true;
    const deviceIsTablet = false;
    export default function (MessagesRef) { ${body} return handleScrollToBottom; }`;
}

async function compileFixture() {
  const result = await build({
    entryPoints: [path.join(repo, 'test/fixtures/teamChatFollow.tsx')],
    bundle: true,
    write: false,
    outdir: path.join(repo, 'out'),
    jsx: 'automatic',
    logLevel: 'error',
    loader: Object.fromEntries(
      'png svg jpg jpeg webp avif gif woff woff2 ttf mp3 wav ogg mp4 webm wasm bin md txt'
        .split(' ')
        .map((type) => [`.${type}`, 'empty'])
    ),
    define: {
      'import.meta.env':
        '{"MODE":"test","VITE_ZERO_TWINKLE_ID":"13","VITE_CIEL_TWINKLE_ID":"14"}',
      'process.env.NODE_ENV': '"production"',
      global: 'window'
    },
    plugins: [
      {
        name: 'team-chat',
        setup(b) {
          const stub = (filter, name) =>
            b.onResolve({ filter }, () => ({ path: name, namespace: 'stub' }));
          stub(/requestHelpers$/, 'requests');
          stub(/^~\/constants\/sockets\/api$/, 'socket');
          stub(/\?url$/, 'url');
          stub(/^main-scroll$/, 'main-scroll');
          b.onLoad({ filter: /.*/, namespace: 'stub' }, ({ path: name }) => ({
            contents: name === 'main-scroll' ? mainScroll() : stubs[name],
            loader: name === 'main-scroll' ? 'ts' : 'js',
            resolveDir: repo
          }));
          b.onResolve({ filter: /^react-sanitized-html$/ }, () => ({
            path: path.join(src, 'shims/react-sanitized-html.tsx')
          }));
          b.onResolve({ filter: /^(buffer|util)$/ }, (args) =>
            b.resolve(`${args.path}/`, { resolveDir: repo, kind: args.kind })
          );
          b.onResolve({ filter: /^~\// }, (args) =>
            b.resolve(`./${args.path.slice(2)}`, {
              resolveDir: src,
              kind: args.kind
            })
          );
        }
      }
    ]
  });
  return result.outputFiles.find(({ path: name }) => name.endsWith('.js')).text;
}

// Runs in the page.
function installTools() {
  const pause = (ms) => new Promise((done) => setTimeout(done, ms));
  const list = () => window.chat.list();
  window.t = {
    pause,
    async scrollTo(top) {
      list().scrollTop = top;
      await pause(200);
    },
    // Down by hand: the wheel event a reader's scroll comes with.
    async wheelTo(top) {
      list().dispatchEvent(new WheelEvent('wheel', { deltaY: 100 }));
      await window.t.scrollTo(top);
    },
    // A reader further up, with a new message below, whose list then shrinks
    // until the bottom is all there is to see.
    async clampToBottom(remove = (id) => window.chat.remove(id)) {
      const tall = window.receive({ content: Array(8).fill('Tall').join('\n\n') });
      await pause(100);
      await window.t.scrollTo(-40);
      window.receive({ content: 'Next' });
      await pause(100);
      await remove(tall);
      await pause(300);
    },
    row: (id) => document.querySelector(`[data-chat-message-id="${id}"]`),
    async lumine() {
      const id = window.lumine('Let me look.');
      await pause(50);
      for (const lines of [4, 12, 30]) {
        window.chat.edit(id, Array(lines).fill('A line of the reply').join('\n\n'));
        await pause(50);
      }
      return id;
    },
    // Where a row the reader can see sits now, to compare later.
    mark: () => window.t.row(110).getBoundingClientRect().top,
    result: (mark = 0) => ({
      hidden: Math.abs(Math.round(list().scrollTop)),
      moved: Math.abs(Math.round(window.t.mark() - mark)),
      pill:
        [...document.querySelectorAll('button')]
          .map((button) => button.textContent)
          .find((text) => /New Message/i.test(text)) || ''
    })
  };
}

test('the chat list follows the newest line until the reader leaves it', { timeout: 120000 }, async (suite) => {
  const js = await compileFixture();
  const browser = await chromium.launch({ headless: true, channel: 'chrome' });
  const errors = [];
  const open = async () => {
    const page = await browser.newPage({
      viewport: { width: 390, height: 700 },
      hasTouch: true
    });
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/*', (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><style>html,body,#App{height:100%!important;margin:0;overflow:hidden!important}</style><div id="App"></div>'
      })
    );
    await page.goto('http://team-chat.test/');
    await page.addScriptTag({ content: js });
    await page.waitForFunction(() => window.chat?.list()?.scrollHeight > 1200);
    await page.evaluate(installTools);
    await page.waitForTimeout(100);
    return page;
  };
  const check = (name, act, verify) =>
    suite.test(name, async () => {
      const page = await open();
      try {
        verify(await page.evaluate(act));
      } finally {
        await page.close();
      }
    });

  try {
    await check(
      'at the bottom, Lumine’s reply stays in view for the owner',
      async () => {
        await t.lumine();
        return t.result();
      },
      ({ hidden, pill }) => assert.deepEqual([hidden, pill], [0, ''])
    );
    await check(
      'coming back near the bottom follows again, with nothing clipped',
      async () => {
        await t.scrollTo(-300);
        await t.wheelTo(-60);
        await t.lumine();
        return t.result();
      },
      ({ hidden, pill }) => assert.deepEqual([hidden, pill], [0, ''])
    );
    await check(
      'a few pixels up is already leaving: nothing moves and the button shows',
      async () => {
        await t.scrollTo(-5);
        const mark = t.mark();
        await t.lumine();
        return t.result(mark);
      },
      ({ hidden, moved, pill }) => {
        assert.ok(hidden > 100);
        assert.ok(moved <= 1, `moved ${moved}`);
        assert.match(pill, /^New Message$/);
      }
    );
    await check(
      'sending from further up goes back to the bottom and follows',
      async () => {
        await t.scrollTo(-300);
        window.chat.send('mission 6?');
        await t.pause(50);
        await t.lumine();
        return t.result();
      },
      ({ hidden, pill }) => assert.deepEqual([hidden, pill], [0, ''])
    );
    await check(
      'content shrinking below a reader does not take them back',
      async () => {
        const tall = window.receive({ content: Array(8).fill('Tall').join('\n\n') });
        await t.pause(100);
        const height = t.row(tall).offsetHeight;
        await t.scrollTo(-(height - 20));
        window.receive({ content: 'Next' });
        await t.pause(100);
        const before = t.result().pill;
        const mark = t.mark();
        window.chat.remove(tall);
        await t.pause(300);
        const near = Math.abs(Math.round(window.chat.list().scrollTop));
        const kept = t.result().pill;
        await t.lumine();
        return { before, near, kept, ...t.result(mark) };
      },
      ({ before, near, kept, moved, pill }) => {
        assert.match(before, /^New Message$/);
        assert.ok(near > 1 && near < 120, `left ${near}px from the bottom`);
        assert.equal(kept, before);
        assert.ok(moved <= 1, `moved ${moved}`);
        assert.match(pill, /^New Messages \(2\)$/);
      }
    );
    await check(
      'the input bar growing and shrinking keeps each reader where they are',
      async () => {
        for (const height of [90, 150, 50, 150]) {
          window.chat.bar(height);
          await t.pause(40);
        }
        await t.lumine();
        const atBottom = t.result();
        await t.scrollTo(-90);
        window.chat.bar(90);
        await t.pause(300);
        const mark = t.mark();
        await t.lumine();
        return { atBottom, reading: t.result(mark) };
      },
      ({ atBottom, reading }) => {
        assert.deepEqual([atBottom.hidden, atBottom.pill], [0, '']);
        assert.ok(reading.moved <= 1, `moved ${reading.moved}`);
        assert.match(reading.pill, /^New Message$/);
      }
    );

    await check(
      'a message the reader jumped to near the bottom stays where it is',
      async () => {
        await t.scrollTo(-800);
        window.receive({ content: 'Hello' });
        await t.pause(100);
        const list = window.chat.list();
        const view = list.getBoundingClientRect();
        // The lowest row that can still be centered above the bottom.
        const row = [...list.querySelectorAll('[data-chat-message-id]')].find(
          (element) => {
            const box = element.getBoundingClientRect();
            const middle = (box.top + box.bottom - view.top - view.bottom) / 2;
            return list.scrollTop + middle < -5;
          }
        );
        row.scrollIntoView({ block: 'center' });
        await t.pause(300);
        const near = -Math.round(list.scrollTop);
        const kept = t.result().pill;
        const top = row.getBoundingClientRect().top;
        await t.lumine();
        return {
          near,
          kept,
          moved: Math.abs(Math.round(row.getBoundingClientRect().top - top)),
          pill: t.result().pill
        };
      },
      ({ near, kept, moved, pill }) => {
        assert.ok(near > 1 && near <= 120, `landed ${near}px up`);
        assert.equal(kept, 'New Message');
        assert.ok(moved <= 1, `moved ${moved}`);
        assert.equal(pill, 'New Messages (2)');
      }
    );

    const withFinger = (name, act) =>
      suite.test(name, async () => {
        const page = await open();
        try {
          const cdp = await page.context().newCDPSession(page);
          const touch = (type, x, y) =>
            cdp.send('Input.dispatchTouchEvent', {
              type,
              touchPoints: type === 'touchEnd' ? [] : [{ x, y }]
            });
          const drag = async (dx, dy) => {
            await touch('touchStart', 190, 300);
            for (let step = 1; step <= 10; step++) {
              await touch(
                'touchMove',
                190 + (dx * step) / 10,
                300 + (dy * step) / 10
              );
              await page.waitForTimeout(16);
            }
            await touch('touchEnd');
            await page.waitForTimeout(400);
          };
          await act({ page, touch, drag });
        } finally {
          await page.close();
        }
      });
    const result = (page) => page.evaluate(() => t.result());

    await withFinger(
      'at the bottom, only a finger pulling newer messages in follows again',
      async ({ page, drag }) => {
        await page.evaluate(() => t.clampToBottom());
        const start = await result(page);
        assert.ok(start.hidden <= 1, `${start.hidden}px up`);
        assert.equal(start.pill, 'New Message');
        await drag(60, 0);
        assert.equal((await result(page)).pill, 'New Message', 'sideways');
        await drag(0, 60);
        const up = await result(page);
        assert.ok(up.hidden > 20, `scrolled ${up.hidden}px up`);
        assert.equal(up.pill, 'New Message', 'scrolling up');
        await drag(0, -120);
        const down = await result(page);
        assert.ok(down.hidden <= 1, `back down, ${down.hidden}px up`);
        assert.equal(down.pill, '', 'back down');
      }
    );
    await withFinger(
      'a finger dragging up from the bottom leaves, and the reply stays put',
      async ({ page, drag }) => {
        await drag(0, 50);
        const { hidden, moved, pill } = await page.evaluate(async () => {
          const mark = t.mark();
          await t.lumine();
          return t.result(mark);
        });
        assert.ok(hidden > 100);
        assert.ok(moved <= 1, `moved ${moved}`);
        assert.equal(pill, 'New Message');
      }
    );
    await withFinger(
      'a tap that makes the list shorter is not scrolling back',
      async ({ page }) => {
        await page.evaluate(() => {
          window.shrunk = t.clampToBottom(
            (id) =>
              new Promise((done) =>
                window.chat.list().addEventListener(
                  'click',
                  () => {
                    window.chat.remove(id);
                    done();
                  },
                  { once: true }
                )
              )
          );
        });
        await page.waitForTimeout(700);
        await page.touchscreen.tap(380, 200);
        await page.evaluate(() => window.shrunk);
        const { hidden, pill } = await result(page);
        assert.ok(hidden <= 1, `${hidden}px up`);
        assert.equal(pill, 'New Message');
      }
    );
    await withFinger(
      'a finger lifted from a row that is gone does not stop the following',
      async ({ page, touch }) => {
        await page.evaluate(async () => {
          await t.scrollTo(-300);
          await t.wheelTo(-60);
        });
        await touch('touchStart', 190, 300);
        await page.evaluate(() => {
          const row = document
            .elementFromPoint(190, 300)
            .closest('[data-chat-message-id]');
          window.chat.remove(Number(row.dataset.chatMessageId));
        });
        await page.waitForTimeout(200);
        await touch('touchEnd');
        const { hidden } = await page.evaluate(async () => {
          await t.lumine();
          await t.pause(400);
          return t.result();
        });
        assert.equal(hidden, 0);
      }
    );

    await suite.test('a finger or wheel moving up mid-reply is never pulled back', async () => {
      for (const how of ['touch', 'wheel']) {
        const page = await open();
        try {
          await page.evaluate(() => {
            const id = window.lumine('Let me look.');
            let lines = 1;
            window.streaming = setInterval(
              () => window.chat.edit(id, Array(++lines).fill('Line').join('\n\n')),
              40
            );
          });
          if (how === 'touch') {
            const cdp = await page.context().newCDPSession(page);
            await cdp.send('Input.synthesizeScrollGesture', {
              x: 190,
              y: 300,
              yDistance: 35,
              speed: 100,
              gestureSourceType: 'touch',
              preventFling: true
            });
          } else {
            await page.mouse.move(190, 300);
            await page.mouse.wheel(0, -12);
          }
          const result = await page.evaluate(async (stop) => {
            await t.pause(200);
            const mark = t.mark();
            await t.pause(500);
            if (stop) clearInterval(window.streaming);
            return t.result(mark);
          }, how === 'touch');
          assert.ok(result.moved <= 1, `${how} moved ${result.moved}`);
          assert.ok(result.hidden > 40, `${how}: ${result.hidden}`);
          if (how === 'wheel') {
            await page.mouse.wheel(0, 2000);
            await page.waitForTimeout(300);
            const back = await page.evaluate(async () => {
              await t.lumine();
              return t.result();
            });
            assert.deepEqual([back.hidden, back.pill], [0, ''], 'back down');
          }
        } finally {
          await page.close();
        }
      }
    });
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
