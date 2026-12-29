import assert from 'node:assert/strict';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { v1 as uuidv1 } from 'uuid';

const repo = fileURLToPath(new URL('..', import.meta.url));
const NOW = Date.parse('2026-12-27T10:00:00Z');
const MINUTE = 60_000;
const NONE = { status: 'none' };
const LIMIT = { status: 'none', step: 'daily_limit' };
const HOUR = 60 * MINUTE;
const COPYING = { status: 'converting', step: 'copying' };
const addressFrom = (madeAt: number) =>
  `https://files.cloudfront.net/attachments/feed/${uuidv1({ msecs: madeAt })}/trip.avi`;

const loading = build({
  entryPoints: [path.join(repo, 'src/helpers/convertedVideoPoll.ts')],
  bundle: true,
  write: false,
  format: 'esm',
  alias: { '~': path.join(repo, 'src') },
  define: { 'import.meta.env': '{"VITE_CLOUDFRONT_KEY":"files"}' }
}).then(({ outputFiles }) => {
  return import(
    `data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`
  );
});

// A page with one box of a video, and a server that gives `answers` in order
// and then goes on with the last. A number is a failure with that status.
async function onPage(
  t: TestContext,
  {
    madeAt = NOW - MINUTE,
    isAuthor = true,
    isNear = true,
    answers = [NONE] as any[]
  } = {}
) {
  const { startPoll } = await loading;
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: NOW });
  const page = new EventTarget();
  const tab = Object.assign(new EventTarget(), { hidden: false });
  const connection = { onLine: true };
  const asked: number[] = [];
  const told: string[] = [];
  const settle = () => new Promise((resolve) => setImmediate(resolve));
  let poll: any;
  // Before what it uses is taken away.
  t.after(() => poll?.stop());
  const globals: Record<string, unknown> = {
    window: Object.assign(page, {
      setTimeout: (run: () => void, ms: number) => setTimeout(run, ms),
      clearTimeout: (timer: any) => clearTimeout(timer)
    }),
    document: tab,
    navigator: connection,
    fetch: async () => {
      const answer = answers[Math.min(asked.length, answers.length - 1)];
      asked.push((Date.now() - NOW) / 1000);
      if (typeof answer === 'number') return { ok: false, status: answer };
      return { ok: true, json: async () => answer };
    }
  };
  for (const [name, value] of Object.entries(globals)) {
    const before = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, {
      configurable: true,
      writable: true,
      value
    });
    t.after(() => {
      if (before) Object.defineProperty(globalThis, name, before);
      else delete (globalThis as any)[name];
    });
  }
  poll = startPoll(addressFrom(madeAt), isAuthor);
  const box = {
    isNear,
    hear: ({ answer }: any) => told.push(answer.step || answer.status)
  };
  poll.listeners.add(box);
  poll.wake();
  await settle();
  return {
    asked,
    told,
    box,
    poll,
    tab,
    page,
    connection,
    async wait(seconds: number) {
      await settle();
      for (let i = 0; i < seconds; i += 1) {
        t.mock.timers.tick(1000);
        await settle();
      }
    },
    async waitHours(hours: number) {
      for (let i = 0; i < hours * 60; i += 1) {
        t.mock.timers.tick(MINUTE);
        await settle();
      }
    }
  };
}

test('just posted: "none" twice, then the copy is on its way', async (t) => {
  const { asked, told, wait } = await onPage(t, {
    answers: [NONE, NONE, COPYING]
  });
  await wait(9);
  assert.deepEqual(asked, [0, 3, 8]);
  assert.deepEqual(told, ['copying'], 'its author never hears "none"');
});

test('just posted: "none" for most of a minute is final', async (t) => {
  const { asked, told, wait } = await onPage(t);
  await wait(44);
  assert.deepEqual(told, []);
  await wait(300);
  assert.deepEqual(asked, [0, 3, 8, 20, 45]);
  assert.deepEqual(told, ['none']);
});

test('just posted: others are told "none" and still see the copy coming', async (t) => {
  const { told, asked, wait } = await onPage(t, {
    isAuthor: false,
    answers: [NONE, NONE, COPYING]
  });
  await wait(9);
  assert.deepEqual(asked, [0, 3, 8]);
  assert.deepEqual(told, ['none', 'none', 'copying']);
});

test('an old video is asked about once', async (t) => {
  for (const isAuthor of [true, false]) {
    await t.test(isAuthor ? 'its author' : 'others', async (t) => {
      const { asked, told, wait } = await onPage(t, {
        isAuthor,
        madeAt: NOW - 61 * MINUTE
      });
      await wait(300);
      assert.deepEqual(asked, [0]);
      assert.deepEqual(told, ['none']);
    });
  }
});

test('off the screen, in a hidden tab or offline nothing is asked, and then it goes on', async (t) => {
  const ways: Record<string, (page: any, isAway: boolean) => void> = {
    'off the screen': ({ box, poll }, isAway) => {
      box.isNear = !isAway;
      poll.wake();
    },
    'hidden tab': ({ tab }, isAway) => {
      tab.hidden = isAway;
      tab.dispatchEvent(new Event('visibilitychange'));
    },
    offline: ({ connection, page }, isAway) => {
      connection.onLine = !isAway;
      page.dispatchEvent(new Event(isAway ? 'offline' : 'online'));
    }
  };
  for (const [name, go] of Object.entries(ways)) {
    await t.test(name, async (t) => {
      const page = await onPage(t, { answers: [NONE, NONE, COPYING] });
      await page.wait(1);
      go(page, true);
      await page.wait(100);
      assert.deepEqual(page.asked, [0]);
      go(page, false);
      await page.wait(6);
      assert.deepEqual(page.asked, [0, 101, 106]);
      assert.deepEqual(page.told, ['copying']);
      go(page, true);
      await page.wait(100);
      assert.equal(page.asked.length, 3, 'nor while the copy is made');
    });
  }
  await t.test('never seen', async (t) => {
    const { asked, wait } = await onPage(t, { isNear: false });
    await wait(100);
    assert.deepEqual(asked, []);
  });
});

test('held by the daily limit, others are not kept waiting', async (t) => {
  for (const madeAt of [NOW - MINUTE, NOW - 2 * HOUR]) {
    await t.test(madeAt < NOW - HOUR ? 'old' : 'just posted', async (t) => {
      const { asked, wait } = await onPage(t, {
        isAuthor: false,
        madeAt,
        answers: [LIMIT]
      });
      await wait(1200);
      assert.deepEqual(asked, [0]);
    });
  }
});

test('held by the daily limit, its author hears of it for a day', async (t) => {
  const { asked, told, poll, waitHours } = await onPage(t, {
    answers: [LIMIT]
  });
  await waitHours(24);
  assert.ok(asked.length > 280 && asked.length < 292, String(asked.length));
  assert.equal(poll.known.progress.isStale, false);
  await waitHours(2);
  assert.equal(poll.known.progress.isStale, true);
  const count = asked.length;
  await waitHours(10);
  assert.equal(asked.length, count);
  assert.ok(told.every((step) => step === 'daily_limit'));
});

test('past the limit the conversion gets its own five hours, once', async (t) => {
  await t.test('it goes on after the first day', async (t) => {
    const answers: any[] = [LIMIT];
    const { asked, poll, waitHours } = await onPage(t, { answers });
    await waitHours(23);
    answers.splice(0, 1, COPYING);
    await waitHours(4.5);
    assert.equal(poll.known.progress.isStale, false);
    await waitHours(1);
    assert.equal(poll.known.progress.isStale, true);
    const count = asked.length;
    await waitHours(5);
    assert.equal(asked.length, count);
  });
  await t.test('the limit again does not start it over', async (t) => {
    const answers: any[] = [LIMIT];
    const { asked, poll, waitHours } = await onPage(t, { answers });
    for (let i = 0; i < 13; i += 1) {
      answers[0] = i % 2 ? LIMIT : COPYING;
      await waitHours(2);
    }
    assert.equal(poll.known.progress.isStale, true);
    const count = asked.length;
    await waitHours(10);
    assert.equal(asked.length, count);
  });
});

test('an author recognised after others had stopped at the limit is served', async (t) => {
  const answers: any[] = [LIMIT];
  const { asked, told, poll, wait } = await onPage(t, {
    isAuthor: false,
    answers
  });
  await wait(60);
  poll.serveUploader();
  poll.serveUploader();
  assert.equal(poll.known.answer.step, 'daily_limit');
  answers[0] = COPYING;
  await wait(301);
  assert.deepEqual(asked, [0, 360]);
  assert.equal(told.at(-1), 'copying');
});

test('a server in trouble at first is asked some more, by others as well', async (t) => {
  for (const isAuthor of [true, false]) {
    const madeAt = NOW - 2 * HOUR;
    const meanwhile = isAuthor ? [] : ['none', 'none'];
    await t.test(isAuthor ? 'its author' : 'others', async (t) => {
      const { asked, told, wait } = await onPage(t, {
        isAuthor,
        madeAt,
        answers: [503, 503, COPYING]
      });
      await wait(12);
      assert.deepEqual(asked, [0, 4, 12]);
      assert.deepEqual(told, [...meanwhile, 'copying']);
    });
    await t.test('and then it is left alone', async (t) => {
      const { asked, told, wait } = await onPage(t, {
        isAuthor,
        madeAt,
        answers: [503]
      });
      await wait(600);
      assert.deepEqual(asked, [0, 4, 12]);
      assert.deepEqual(told, [...meanwhile, 'none']);
    });
    await t.test('no such route is final', async (t) => {
      const { asked, told, wait } = await onPage(t, {
        isAuthor,
        answers: [404]
      });
      await wait(600);
      assert.deepEqual(asked, [0]);
      assert.deepEqual(told, ['none']);
    });
  }
});

test('others ask a server in trouble less and less', async (t) => {
  const { asked, told, wait } = await onPage(t, {
    isAuthor: false,
    answers: [COPYING, 503]
  });
  await wait(1200);
  assert.deepEqual(asked, [0, 10, 40, 130, 370, 670, 970]);
  assert.equal(told.at(-1), 'copying');
});
