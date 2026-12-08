import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

// WordModal Option A (Mikey 12-08, approved preview in
// work/word-modal-refresh-preview): a discoverer's battle-locked new word
// shows its Bonus Chance card above the wild monster; the spin lands, then
// "Next · Battle <word>" starts the battle at once (or falls through to
// Capture / Just read it past today's battles). An unlocked word shows the
// modern dictionary with its "In the wild" card. RoulettePass, the shared
// Roulette's other caller, still spins and continues.
//
// Real WordModal, Roulette, WordBattleGate and RoulettePass; stubbed contexts
// and a stand-in BattleScreen that records being opened.
// SCREENSHOT_DIR=<dir> also saves screenshots for a visual check.
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/mikey/.npm-packages/lib/node_modules/playwright');
// The cached shell when present (same as aiCardSummonConfirm.browser.test.js).
const HEADLESS_SHELL = '/Users/mikey/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell';
const launch = () =>
  chromium.launch({
    headless: true,
    ...(existsSync(HEADLESS_SHELL) ? { executablePath: HEADLESS_SHELL } : {})
  });
const repo = fileURLToPath(new URL('..', import.meta.url));
const vocab = 'src/containers/Chat/Body/Collect/Vocabulary';

const fixture = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import WordModal from './${vocab}/WordModal';
import RoulettePass from './${vocab}/WordMasterBreakModal/RoulettePass';
function Fixture() {
  const [open, setOpen] = useState(true);
  if (window.fixtureMode === 'pass') {
    return (
      <div style={{ width: 420, margin: 20 }}>
        <RoulettePass
          onSpinRoulette={async () => ({ outcome: 'discount', price: 100000, message: 'Price drops to 100K!' })}
          onRefresh={async () => { window.passRefreshed = true; }}
          onClose={() => { window.passClosed = true; }}
        />
      </div>
    );
  }
  return open ? <WordModal word={window.fixtureWord} onHide={() => setOpen(false)} /> : <div data-closed="">closed</div>;
}
createRoot(document.getElementById('react-view')).render(<Fixture />);
`;

const contextsStub = `
  import { useSyncExternalStore } from 'react';
  const listeners = new Set();
  window.chatState = { wordsObj: window.fixtureWordsObj || {} };
  function setWordsObj(next) {
    window.chatState = { ...window.chatState, wordsObj: next };
    listeners.forEach((listener) => listener());
  }
  const merge = (word, patch) =>
    setWordsObj({ ...window.chatState.wordsObj, [word]: { ...(window.chatState.wordsObj[word] || {}), ...patch } });
  const actions = {
    onEditWord: () => {},
    onApplyAIGeneratedDefinitions: ({ word, partOfSpeeches }) => { window.appliedAI = { word, partOfSpeeches }; },
    onSetWordsObj: (wordObj) => merge(wordObj.content, wordObj),
    onUnlockWordDefinitions: (unlocked) => merge(unlocked.content, unlocked),
    onInsertBlackAICardUpdateLog: (message) => { window.rouletteError = message; }
  };
  const subscribe = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };
  export const useChatContext = (select) => {
    const state = useSyncExternalStore(subscribe, () => window.chatState);
    return select({ state, actions });
  };
  const requestHelpers = {
    loadWordBattle: async () => window.battleState,
    startWordBattle: async () => ({}),
    answerWordBattle: async () => ({}),
    continueWordBattle: async () => ({}),
    loadWordBattleAudio: async () => new Blob(),
    captureWordBattle: async () => ({ ...window.battleState, captured: true }),
    readWordBattle: async () => ({}),
    getVocabRouletteResult: async ({ word }) => {
      window.spunWord = word;
      return window.spinResult;
    }
  };
  const user = { state: { myState: {} }, actions: { onSetUserState: ({ newState }) => { window.newUserState = newState; } } };
  export const useAppContext = (select) => select({ requestHelpers, user });
  const keyState = { myState: { userId: 1, username: 'mikey', twinkleCoins: 5000 }, theme: {} };
  export const useKeyContext = (select) => select(keyState);
  const empty = { state: {}, actions: {} };
  export const useNotiContext = (select) => select(empty);
  export const useViewContext = (select) => select(empty);
  export const useContentContext = (select) => select(empty);
  export const useProfileContext = (select) => select(empty);
  export const useHomeContext = (select) => select(empty);
  export const useInputContext = (select) => select(empty);
  export const useMissionContext = (select) => select(empty);
  export const useBuildContext = (select) => select(empty);
`;

const stubs = {
  '~/contexts': contextsStub,
  '~/contexts/hooks': `export * from '~/contexts';`,
  './BattleScreen': `
    import React from 'react';
    export default function BattleScreen({ initial }) {
      window.battleOpened = (window.battleOpened || 0) + 1;
      return <div data-battle-screen="">Battle {initial?.word}</div>;
    }
  `,
  './BattleLogModal': 'export default () => null;',
  // ErrorBoundary's username link pulls in the whole profile/rich-text tree;
  // nothing here renders one.
  '~/components/Texts/UsernameText': 'export default () => null;'
};

let bundle;
async function compile() {
  if (bundle) return bundle;
  const result = await build({
    stdin: { contents: fixture, resolveDir: repo, loader: 'tsx' },
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    alias: { '~': path.join(repo, 'src') },
    define: { 'import.meta.env': '{}', 'process.env.NODE_ENV': '"development"' },
    plugins: [
      {
        name: 'word-modal-fixture',
        setup(builder) {
          builder.onResolve({ filter: /.*/ }, ({ path: p }) =>
            stubs[p] ? { path: p, namespace: 'fixture' } : undefined
          );
          builder.onLoad({ filter: /.*/, namespace: 'fixture' }, ({ path: p }) => ({
            contents: stubs[p],
            loader: 'jsx',
            resolveDir: repo
          }));
        }
      }
    ]
  });
  return (bundle = result.outputFiles[0].text);
}

const lockedWord = {
  content: 'unobtanium',
  wordId: 77,
  wordLevel: 5,
  action: 'register',
  userId: 1,
  bonusRouletteOpen: true,
  noun: [],
  battle: { locked: true, wordId: 77 }
};

const unlockedWord = {
  content: 'unobtanium',
  wordId: 77,
  wordLevel: 5,
  bonusRouletteOpen: true,
  partOfSpeechOrder: ['noun'],
  definitionOrder: { noun: [1, 2] },
  deletedDefIds: [],
  noun: [
    { id: 1, definition: 'A hypothetical or fictional material that is extremely rare, costly, or impossible to obtain.' },
    { id: 2, definition: '(informal) Anything that is highly desirable but very difficult or impossible to get.' }
  ],
  battle: { status: 'won', wordLevel: 5, word: 'unobtanium' },
  discoverer: { username: 'mikey', timeStamp: 1796688000 },
  examples: [
    'The engineers joked that the part they needed was made of pure unobtanium.',
    'Tickets for the reunion tour became unobtanium within minutes.'
  ]
};

async function openPage(browser, { wordsObj, battleState, spinResult, mode, width = 900 }) {
  const page = await browser.newPage({ viewport: { width, height: 1000 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', (route) =>
    route.request().url() === 'http://localhost:3000/'
      ? route.fulfill({
          contentType: 'text/html',
          body: `<style>${readFileSync(path.join(repo, 'src/styles.css'), 'utf8')}</style><div id="react-view"></div><div id="modal"></div>`
        })
      : route.abort()
  );
  await page.goto('http://localhost:3000/');
  await page.evaluate(
    ({ wordsObj, battleState, spinResult, mode }) => {
      window.fixtureWordsObj = wordsObj;
      window.fixtureWord = 'unobtanium';
      window.battleState = battleState;
      window.spinResult = spinResult;
      window.fixtureMode = mode;
    },
    { wordsObj, battleState, spinResult, mode }
  );
  await page.addScriptTag({ content: await compile() });
  return { page, errors };
}

async function shot(page, name) {
  const dir = process.env.SCREENSHOT_DIR;
  if (!dir) return;
  mkdirSync(dir, { recursive: true });
  // Past the modal's and the result's fade-ins.
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(dir, `${name}.png`), fullPage: true });
}

const readyBattle = { status: 'ready', battlesLeft: 12, captured: false, wordLevel: 5, word: 'unobtanium' };
const spin = {
  outcome: 'coins_1000',
  message: 'Added to your Twinkle Coins',
  coins: 5500,
  partOfSpeechOrder: ['noun'],
  partOfSpeeches: {},
  battleLocked: true,
  wordId: 77,
  wordLevel: 5
};

test('a locked discovered word shows Bonus Chance + the wild monster; Next after the spin starts the battle at once', { timeout: 120000 }, async () => {
  const browser = await launch();
  try {
    const { page, errors } = await openPage(browser, {
      wordsObj: { unobtanium: lockedWord },
      battleState: readyBattle,
      spinResult: spin
    });
    await page.waitForSelector('[data-bonus-chance="card"]');
    await page.getByRole('button', { name: /Battle!/ }).waitFor();
    assert.match(await page.locator('[data-bonus-chance="card"]').innerText(), /First-Discoverer Bonus Chance/i);
    assert.equal((await page.locator('[data-word-level="5"]').innerText()).replace(/\s+/g, ''), 'EPIC★★★★★');
    // The old animated rainbow pill is gone.
    const buttonBg = await page.getByRole('button', { name: /Bonus Chance · 500/ }).evaluate((el) => getComputedStyle(el).backgroundImage);
    assert.equal(buttonBg, 'none');
    await shot(page, '01-locked-bonus-and-battle');

    await page.getByRole('button', { name: /Bonus Chance · 500/ }).click();
    await page.getByRole('button', { name: 'Spin the Wheel' }).click();
    await page.waitForSelector('[data-roulette-result="coins_1000"]', { timeout: 15000 });
    assert.equal(await page.evaluate(() => window.spunWord), 'unobtanium');
    assert.match(await page.locator('[data-roulette-result]').innerText(), /Your 500 turned into 1,000!/);
    const next = page.locator('[data-next-battle]');
    assert.match(await next.innerText(), /Next · Battle unobtanium/);
    assert.equal(await page.evaluate(() => window.battleOpened || 0), 0, 'no battle before Next');
    await shot(page, '02-roulette-landed-next');

    await next.click();
    await page.waitForSelector('[data-battle-screen]');
    assert.ok((await page.evaluate(() => window.battleOpened)) >= 1, 'the battle opened with no extra click');
    assert.equal(await page.getByText('Uh oh, something went wrong').count(), 0);
    assert.equal(await page.locator('[data-bonus-roulette]').count(), 0, 'the roulette stepped aside');
    // A locked spin carries no definitions: nothing applied to the word.
    assert.equal(await page.evaluate(() => window.appliedAI), undefined);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('an empty dictionary that becomes locked on spin hands off to the returned battle', async () => {
  const browser = await launch();
  try {
    const { page, errors } = await openPage(browser, {
      wordsObj: { unobtanium: { content: 'unobtanium' } },
      battleState: readyBattle,
      spinResult: spin
    });
    await page.getByRole('button', { name: /Bonus Chance · 500/ }).click();
    await page.getByRole('button', { name: 'Spin the Wheel' }).click();
    await page.locator('[data-next-battle]').click();
    await page.waitForSelector('[data-battle-screen]');
    assert.equal(await page.evaluate(() => window.chatState.wordsObj.unobtanium.battle.wordId), 77);
    assert.equal(await page.evaluate(() => window.appliedAI), undefined);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('past today\'s battles, Next falls through to Capture / Just read it instead of a battle', { timeout: 120000 }, async () => {
  const browser = await launch();
  try {
    const { page, errors } = await openPage(browser, {
      wordsObj: { unobtanium: lockedWord },
      battleState: { ...readyBattle, battlesLeft: 0 },
      spinResult: spin
    });
    await page.getByRole('button', { name: /Bonus Chance · 500/ }).click();
    await page.getByRole('button', { name: 'Spin the Wheel' }).click();
    await page.locator('[data-next-battle]').click({ timeout: 15000 });
    await page.getByRole('button', { name: 'Just read it' }).waitFor();
    assert.equal(await page.getByRole('button', { name: /Capture/ }).count(), 1);
    assert.equal(await page.evaluate(() => window.battleOpened || 0), 0);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('an unlocked word shows the modern dictionary, the ivory In the wild card and the docked Bonus Chance', { timeout: 120000 }, async () => {
  const browser = await launch();
  try {
    for (const width of [900, 390]) {
      const { page, errors } = await openPage(browser, {
        wordsObj: { unobtanium: unlockedWord },
        battleState: readyBattle,
        spinResult: spin,
        width
      });
      await page.waitForSelector('[data-in-the-wild]');
      assert.equal(await page.locator('[data-pos="noun"] h3').innerText(), 'NOUN');
      assert.equal(await page.locator('[data-pos="noun"] li').count(), 2);
      assert.equal(await page.locator('[data-pos="noun"] li').nth(1).locator('span').nth(1).innerText(), '(informal)');
      const wild = await page.locator('[data-in-the-wild]').evaluate((el) => {
        const style = getComputedStyle(el);
        return {
          left: style.borderLeftWidth,
          top: style.borderTopWidth,
          color: style.borderLeftColor,
          marks: el.querySelectorAll('mark').length
        };
      });
      assert.deepEqual(wild, { left: '1px', top: '1px', color: 'rgb(243, 223, 179)', marks: 2 });
      assert.match(await page.locator('[data-trophy="won"]').innerText(), /DEFEATED/);
      // One line for the name (it once wrapped onto its own flex row).
      assert.match(await page.locator('[data-discoverer]').innerText(), /^Discovered by mikey\n/);
      assert.equal(await page.locator('[data-bonus-chance="dock"]').count(), 1);
      assert.equal(await page.getByText('Edit', { exact: true }).count(), 1);
      await shot(page, `03-dictionary-unlocked-${width}`);
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await browser.close();
  }
});

test('RoulettePass still spins on the shared Roulette and offers Continue', { timeout: 120000 }, async () => {
  const browser = await launch();
  try {
    const { page, errors } = await openPage(browser, {
      wordsObj: {},
      battleState: readyBattle,
      spinResult: spin,
      mode: 'pass'
    });
    await page.getByRole('button', { name: 'Spin for Price' }).click();
    await page.waitForSelector('[data-roulette-result="discount"]', { timeout: 15000 });
    assert.match(await page.locator('[data-roulette-result]').innerText(), /Price drops to 100K!/);
    await page.getByRole('button', { name: /Continue/ }).waitFor();
    await shot(page, '04-roulette-pass');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
