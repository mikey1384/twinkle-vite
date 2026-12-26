import { readFrame, XP_FRAMES } from '../src/components/Avatar/frames';
import { PROFILE_THEME_LADDER } from '../src/constants/profileThemes';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import path from 'node:path';
import { createRequire } from 'node:module';
import { buildSync } from 'esbuild';

// Bundled, because the website's code reads Vite's import.meta.env.
const code = buildSync({
  stdin: {
    contents: `export * from '~/components/Avatar/looks';
      export { describeHeld } from '~/components/Satchel/types';`,
    resolveDir: process.cwd(),
    loader: 'ts'
  },
  bundle: true,
  write: false,
  format: 'cjs',
  platform: 'node',
  alias: { '~': path.resolve('src') },
  define: {
    'import.meta.env': JSON.stringify({
      VITE_ZERO_TWINKLE_ID: '148',
      VITE_CIEL_TWINKLE_ID: '154'
    })
  }
}).outputFiles[0].text;
const bundled = { exports: {} as any };
new Function('module', 'exports', 'require', code)(
  bundled,
  bundled.exports,
  createRequire(import.meta.url)
);
const { askAgainForShown, describeHeld, frameArtFor, getLook, resetLooksForTest, setLook, subscribeToLook } =
  bundled.exports as typeof import('../src/components/Avatar/looks') &
    typeof import('../src/components/Satchel/types');

const asked: number[][] = [];
let answer: (ids: number[]) => Promise<any>;
const wait = (ms = 60) => new Promise((resolve) => setTimeout(resolve, ms));

beforeEach(() => {
  asked.length = 0;
  answer = async (ids) =>
    Object.fromEntries(ids.map((id) => [id, { picture: null, frame: 'iron' }]));
  resetLooksForTest((ids) => {
    asked.push(ids);
    return answer(ids);
  });
});

test('a long feed asks once for every member on screen, not once per picture', async () => {
  for (let i = 0; i < 240; i++) subscribeToLook((i % 120) + 1, () => {});
  await wait();
  assert.deepEqual(asked.map((ids) => ids.length), [100, 20]);
  subscribeToLook(5, () => {});
  await wait();
  assert.equal(asked.length, 2, 'a member already known is not asked for again');
});

test('only pictures of the member that changed are told', async () => {
  let one = 0;
  let two = 0;
  subscribeToLook(1, () => one++);
  subscribeToLook(2, () => two++);
  await wait();
  assert.deepEqual([one, two], [1, 1]);
  setLook(1, { picture: null, frame: null });
  assert.deepEqual([one, two], [2, 1]);
  assert.equal(getLook(1)?.frame, null, 'a frame turned off is gone at once');
});

test('a save made while an older answer is on its way wins', async () => {
  let reply: (value: any) => void = () => {};
  answer = () => new Promise((resolve) => (reply = resolve));
  subscribeToLook(7, () => {});
  await wait();
  setLook(7, { picture: '/thumbs/avatars/new.png', frame: null });
  reply({ 7: { picture: '/thumbs/avatars/old.png', frame: 'gold' } });
  await wait(5);
  assert.deepEqual(getLook(7), { picture: '/thumbs/avatars/new.png', frame: null });
});

test('a failed request leaves pictures alone and does not loop', async () => {
  answer = async () => {
    throw new Error('offline');
  };
  subscribeToLook(3, () => {});
  await wait();
  subscribeToLook(3, () => {});
  await wait();
  assert.equal(asked.length, 1);
  assert.equal(getLook(3), undefined);
  subscribeToLook(0, () => {});
  await wait();
  assert.equal(asked.length, 1, 'a missing member id is never asked for');
});

test('coming back to a page asks again only for members still on it', async () => {
  const stop = subscribeToLook(11, () => {});
  subscribeToLook(12, () => {});
  await wait();
  stop();
  const { now } = Date;
  Date.now = () => now() + 6 * 60 * 1000;
  try {
    askAgainForShown();
    await wait();
    assert.deepEqual(asked, [[11, 12], [12]]);
    askAgainForShown();
    await wait();
    assert.equal(asked.length, 2, 'not again while it is fresh');
  } finally {
    Date.now = now;
  }
});

test('a save while the page is about to ask needs no request', async () => {
  subscribeToLook(13, () => {});
  setLook(13, { picture: null, frame: 'gold' });
  await wait();
  assert.equal(getLook(13)?.frame, 'gold');
  assert.deepEqual(asked, []);
});

test('a member left out of the answer shows nothing: avatars switched off for the site', async () => {
  let told = 0;
  const stop = subscribeToLook(4, () => told++);
  await wait();
  assert.equal(getLook(4)?.frame, 'black');
  stop();
  answer = async () => ({});
  const { now } = Date;
  Date.now = () => now() + 6 * 60 * 1000;
  try {
    subscribeToLook(4, () => told++);
    await wait();
  } finally {
    Date.now = now;
  }
  assert.equal(getLook(4), undefined);
  assert.equal(told, 2);
});

test('a held item says whether it is worn, in a trade, or both', () => {
  assert.equal(describeHeld({ lockedQuantity: 1, worn: true }), 'You’re wearing it');
  assert.equal(describeHeld({ lockedQuantity: 1, worn: true }, false), 'They’re wearing it');
  assert.equal(describeHeld({ lockedQuantity: 2, worn: false }), '2 escrowed');
  assert.equal(describeHeld({ lockedQuantity: 3, worn: true }), 'You’re wearing it, 2 escrowed');
});

test('a save passes only what it changed, so two saves never undo each other', async () => {
  answer = async (ids) =>
    Object.fromEntries(ids.map((id) => [id, { picture: 'a', frame: 'black', shows: 'photo', hover: 'off', hoverTransition: 'fade', frameStyle: 'match' }]));
  subscribeToLook(9, () => {});
  await wait();
  setLook(9, { shows: 'avatar' });
  setLook(9, { picture: 'b', frame: null });
  assert.deepEqual(getLook(9), { picture: 'b', frame: null, shows: 'avatar', hover: 'off', hoverTransition: 'fade', frameStyle: 'match' });
});

test('an API without the picture settings leaves them missing, which means the photo', async () => {
  subscribeToLook(8, () => {});
  await wait();
  assert.equal(getLook(8)?.shows, undefined);
  assert.equal(getLook(8)?.hover, undefined);
});

test('a frame matches the picture on show unless its owner chose one style', () => {
  for (const style of ['match', undefined, 'gold'])
    assert.deepEqual([frameArtFor(style, false), frameArtFor(style, true)], ['painted', 'pixel'], style);
  for (const style of ['painted', 'pixel'])
    assert.deepEqual([frameArtFor(style, false), frameArtFor(style, true)], [style, style]);
});

test('every avatar request the website can make is on its list of requests', async () => {
  // A request left off the list is undefined in the app, and only there.
  const read = (file: string) =>
    readFileSync(new URL(`../src/contexts/requestHelpers/${file}`, import.meta.url), 'utf8');
  const made = [...read('avatar.ts').matchAll(/^ {4}async (\w+)\(/gm)].map(([, name]) => name);
  const listed = read('index.ts').match(/registerMethods\('avatar', \[([^\]]*)\]/)![1];
  assert.ok(made.length >= 4);
  for (const name of made) assert.ok(listed.includes(`'${name}'`), name);
});

test('XP frames are the theme ladder’s colors, and old names become the color at their XP', () => {
  assert.deepEqual(
    XP_FRAMES,
    PROFILE_THEME_LADDER.filter(({ xp }) => xp > 0).map(({ theme, label, xp }) => ({ key: theme, label, xp }))
  );
  assert.deepEqual(XP_FRAMES.map(({ key }) => key), ['black', 'rose', 'purple', 'darkBlue', 'vantaBlack', 'red', 'gold', 'platinum']);
  const old = { iron: 35_000, bronze: 100_000, silver: 500_000, sapphire: 1_000_000, gold: 10_000_000, platinum: 100_000_000 };
  for (const [name, xp] of Object.entries(old))
    assert.equal(XP_FRAMES.find(({ key }) => key === readFrame(name))?.xp, xp, name);
  for (const unknown of ['ruby', '__proto__', 'constructor', 'logoBlue', null, undefined])
    assert.equal(readFrame(unknown), null, String(unknown));
  setLook(77, { frame: 'iron' as any });
  assert.equal(getLook(77)?.frame, 'black', 'from another tab too');
});

test('a save in an older tab keeps the picture settings this tab knows', () => {
  // The channel only opens in a page, so this copy is given one.
  let tab: any;
  class Channel { onmessage: any; postMessage() {} constructor() { tab = this; } }
  const page = { exports: {} as any };
  new Function('module', 'exports', 'require', 'window', 'BroadcastChannel', code)(
    page, page.exports, createRequire(import.meta.url), { BroadcastChannel: Channel }, Channel
  );
  page.exports.setLook(88, { picture: 'a', frame: 'rose', shows: 'avatar', hover: 'peek', frameStyle: 'pixel' });
  tab.onmessage({ data: { userId: 88, look: { picture: 'b', frame: 'bronze', shows: undefined } } });
  assert.deepEqual(page.exports.getLook(88), { picture: 'b', frame: 'purple', shows: 'avatar', hover: 'peek', frameStyle: 'pixel' });
});

// Zero, Ciel and Lumine: a frame for who they are, not for XP.
const [ZERO, CIEL] = [148, 154];

test('Zero and Ciel wear their own painted frame at any XP', async () => {
  // Ciel has too little XP for any frame, so the API sends none.
  answer = async (ids) =>
    Object.fromEntries(
      ids.map((id) => [id, { picture: null, frame: id === CIEL ? null : 'platinum' }])
    );
  subscribeToLook(CIEL, () => {});
  subscribeToLook(9, () => {});
  await wait();
  assert.deepEqual(asked, [[ZERO, CIEL, 9]], 'Zero’s answer is always at hand');
  assert.equal(getLook(CIEL)?.frame, 'ciel');
  assert.equal(getLook(ZERO)?.frame, 'zero');
  assert.equal(getLook(ZERO)?.frameStyle, 'painted');
  assert.equal(getLook(9)?.frame, 'platinum', 'a member keeps the earned frame');
});

test('no member can have an AI member’s frame', async () => {
  answer = async (ids) =>
    Object.fromEntries(ids.map((id) => [id, { picture: null, frame: 'zero' }]));
  subscribeToLook(9, () => {});
  await wait();
  assert.equal(getLook(9)?.frame, null, 'not from an answer');
  setLook(9, { frame: 'ciel' });
  assert.equal(getLook(9)?.frame, null, 'not from a save or another tab');
  for (const name of ['zero', 'ciel', 'lumine']) {
    assert.equal(readFrame(name), null);
    assert.ok(!XP_FRAMES.some(({ key }) => key === name), 'not on the ladder');
  }
});

test('the site’s switch turns the AI frames off as well', async () => {
  // Frames switched off: the API sends none, even for Zero’s XP.
  answer = async (ids) =>
    Object.fromEntries(ids.map((id) => [id, { picture: null, frame: null }]));
  subscribeToLook(CIEL, () => {});
  await wait();
  assert.equal(getLook(ZERO)?.frame, null);
  assert.equal(getLook(CIEL)?.frame, null);
});

test('switching avatars off takes the AI frames off an open page', async () => {
  let told = 0;
  subscribeToLook(ZERO, () => {});
  subscribeToLook(CIEL, () => told++);
  await wait();
  assert.equal(getLook(CIEL)?.frame, 'ciel');
  const { now } = Date;
  Date.now = () => now() + 6 * 60 * 1000;
  try {
    // Nobody is in the answer at all.
    answer = async () => ({});
    askAgainForShown();
    await wait();
  } finally {
    Date.now = now;
  }
  assert.equal(getLook(ZERO), undefined);
  assert.equal(getLook(CIEL), undefined);
  assert.equal(told, 2);
});

test('a page full of members still asks for Zero in the same request as Ciel', async () => {
  for (let id = 1000; id < 1120; id++) subscribeToLook(id, () => {});
  subscribeToLook(CIEL, () => {});
  await wait();
  assert.deepEqual(asked.map((ids) => ids.length), [100, 22]);
  assert.deepEqual(asked[0].slice(0, 2), [ZERO, CIEL]);
});
