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
// half pay or Capture past today's full-pay battles). An unlocked word shows the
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
import { MemoryRouter } from 'react-router-dom';
import Vocabulary from './${vocab}';
import WordModal from './${vocab}/WordModal';
import PromptMessage from './${vocab}/VocabularyWidget/PromptMessage';
import Definition from './${vocab}/Definition';
import Card from './src/components/AICard/Card';
import RoulettePass from './${vocab}/WordMasterBreakModal/RoulettePass';
function Fixture() {
  const [open, setOpen] = useState(true);
  if (window.fixtureMode === 'submit') return (
    <MemoryRouter><div style={{ height: '95vh' }}>
      <Vocabulary loadingVocabulary={false} displayedThemeColor="blue" />
    </div></MemoryRouter>
  );
  if (window.fixtureMode === 'phrase') return (
    <div style={{ position: 'relative', height: '10rem', top: 'calc(50vh + 5rem)' }}>
      <PromptMessage isSearching socketConnected canHit isNewWord={false}
        searchedWord={window.fixtureWordsObj[window.fixtureWord]}
        statusMessage="You can collect this phrase" />
    </div>
  );
  if (window.fixtureMode === 'search') return <Definition wordObj={window.fixtureWordsObj.mary} />;
  if (window.fixtureMode === 'card' || window.fixtureMode === 'slowCard') return <Card
    card={{ id: 83205, level: 1, edition: 2, quality: 'common', word: 'mary',
      imagePath: '/mary.png', wordDefinitions: window.fixtureWordsObj.mary.noun }}
    bind={() => ({})} flippable initialFlipped />;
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
  window.chatState = { wordsObj: window.fixtureWordsObj || {}, cardObj: { 83205: { word: 'mary' } } };
  function setWordsObj(next) {
    window.chatState = { ...window.chatState, wordsObj: next };
    listeners.forEach((listener) => listener());
  }
  const merge = (word, patch) =>
    setWordsObj({ ...window.chatState.wordsObj, [word]: { ...(window.chatState.wordsObj[word] || {}), ...patch } });
  const actions = {
    onEditWord: () => {},
    onSetWordRegisterStatus: () => {},
    onSetVocabErrorMessage: message => {
      window.chatState = { ...window.chatState, vocabErrorMessage: message };
      listeners.forEach(listener => listener());
    },
    onApplyAIGeneratedDefinitions: ({ word, partOfSpeeches }) => { window.appliedAI = { word, partOfSpeeches }; },
    onApplyServerWordObj: (wordObj) => merge(wordObj.content, wordObj),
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
    fetchWordMasterBreakStatus: async () => ({}),
    collectVocabulary: async () => new Promise((resolve, reject) => {
      window.finishRegistration = resolve;
      window.failRegistration = () => reject(window.registrationError);
    }),
    loadAICardDefinition: async () => {
      window.flips = (window.flips || 0) + 1;
      if (window.fixtureMode === 'slowCard') {
        await new Promise((resolve) => { window.finishCardRequest = resolve; });
        return { definitions: [], dictionaryUnavailable: true };
      }
      return { definitions: window.flips === 1 ? [] : [{ id: 42, partOfSpeech: 'noun', definition: 'A name given to girls.' }] };
    },
    lookUpWord: async (word, options) => {
      window.lookup = { word, options };
      return window.battleState;
    },
    loadWordBattle: async () => window.battleState,
    startWordBattle: async () => ({}),
    answerWordBattle: async () => ({}),
    continueWordBattle: async () => ({}),
    loadWordBattleAudio: async () => new Blob(),
    captureWordBattle: async () => ({ ...window.battleState, captured: true }),
    getVocabRouletteResult: async ({ word }) => {
      window.spunWord = word;
      if (window.spinResult?.code) throw window.spinResult;
      return window.spinResult;
    }
  };
  const user = { state: { myState: {} }, actions: { onSetUserState: ({ newState }) => { window.newUserState = newState; } } };
  export const useAppContext = (select) => select({ requestHelpers, user });
  const keyState = { myState: { userId: 1, username: window.viewer, twinkleCoins: 5000 }, theme: { userLink: {}, xpNumber: {} } };
  export const useKeyContext = (select) => select(keyState);
  const empty = { state: {}, actions: {} };
  export const useNotiContext = (select) => select({ state: { socketConnected: true }, actions: {} });
  export const useViewContext = (select) => select(empty);
  export const useContentContext = (select) => select(empty);
  export const useProfileContext = (select) => select(empty);
  export const useHomeContext = (select) => select(empty);
  import { VOCAB_CHAT_TYPE } from '~/constants/defaultValues';
  export const useInputContext = (select) => select({
    state: { [VOCAB_CHAT_TYPE]: { text: window.fixtureWord } }, actions: { onEnterComment: () => {} }
  });
  export const useMissionContext = (select) => select(empty);
  export const useBuildContext = (select) => select(empty);
`;

const stubs = {
  '~/contexts': contextsStub,
  './FeedsContainer': `import React from 'react'; export default ({ style }) => <div style={style} />;`,
  './MonsterDen': 'export default () => null;',
  './WordMasterBreakModal': 'export default () => null;',
  './Backdrop': 'export default () => null;',
  '~/components/Satchel/SatchelModal': 'export default () => null;',
  '~/constants/sockets/api': 'export const socket = { on() {}, off() {} };',
  '~/helpers/analytics': 'export const trackEvent = () => {};',
  '~/helpers/websiteAgentScreenState': 'export const useAgentScreenState = () => {};',
  '~/helpers/hooks/useAICard': 'export default card => ({ word: card.word, layers: {} });',
  '~/helpers/hooks/useSizedImage': 'export default () => ({});',
  '~/helpers': 'export const isMobile = () => false; export const isTablet = () => false;',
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
  '~/components/Texts/UsernameText': 'export default ({ user }) => user?.username || null;'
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

async function openPage(browser, { wordsObj, battleState, spinResult, registrationError, viewer = 'mikey', mode, width = 900 }) {
  const page = await browser.newPage({ viewport: { width, height: width === 375 ? 812 : 1000 }, hasTouch: width === 375 });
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
    ({ wordsObj, battleState, spinResult, registrationError, viewer, mode }) => {
      window.fixtureWordsObj = wordsObj;
      window.fixtureWord = Object.keys(wordsObj)[0];
      window.battleState = battleState;
      window.viewer = viewer;
      window.registrationError = registrationError;
      window.spinResult = spinResult;
      window.fixtureMode = mode;
    },
    { wordsObj, battleState, spinResult, registrationError, viewer, mode }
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

test('a repaired dictionary that becomes locked on spin hands off to the returned battle', async () => {
  const browser = await launch();
  try {
    const { page, errors } = await openPage(browser, {
      wordsObj: { unobtanium: { content: 'unobtanium', bonusRouletteOpen: true } },
      battleState: { ...readyBattle, ...unlockedWord, battle: undefined },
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

test('past today\'s full-pay battles, Next stops at the half-pay choice, and Battle! accepts it', { timeout: 120000 }, async () => {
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
    await page.getByText(/30 full-pay battles\. Battle now for half XP and Coins, or capture it for full pay after /).waitFor({ timeout: 30000 });
    assert.equal(await page.getByRole('button', { name: /Capture/ }).count(), 1);
    assert.equal(await page.getByRole('button', { name: 'Just read it' }).count(), 0);
    assert.equal(await page.evaluate(() => window.battleOpened || 0), 0);
    await page.getByRole('button', { name: /Battle!/ }).click();
    await page.waitForSelector('[data-battle-screen]');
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

test('mary has an honest empty state in search, WordModal and card #83205, and the modal can hydrate', async () => {
  const browser = await launch();
  try {
    const mary = {
      id: 14897, content: 'mary', battle: { status: 'quizzed' },
      bonusRouletteOpen: false, partOfSpeechOrder: ['noun'],
      definitionOrder: { noun: [36119] },
      noun: [{ id: 36119, definition: 'No definitions found.' }]
    };
    for (const mode of ['search', 'modal', 'card', 'hydrate']) {
      const battleState = mode === 'hydrate'
        ? { ...mary, noun: [], interjection: [{ id: 42, definition: 'An old way to say indeed.' }] }
        : { ...mary, dictionaryUnavailable: true };
      const { page, errors } = await openPage(browser, { mode, wordsObj: { mary }, battleState });
      const expected = mode === 'hydrate' ? 'An old way to say indeed.' : 'No definition is available for this word right now.';
      await page.getByText(expected, { exact: true }).waitFor({ timeout: 5000 });
      assert.doesNotMatch(await page.locator('body').innerText(), /Bonus Chance|already spun|No definitions found|Look up this word|\?!/);
      if (mode === 'card') {
        const card = page.locator('[data-card-flipped]');
        await card.dispatchEvent('click');
        await page.locator('[data-card-flipped="false"]').waitFor({ state: 'attached', timeout: 5000 });
        await card.dispatchEvent('click');
        await page.getByText('A name given to girls.').waitFor({ timeout: 5000 });
        assert.equal(await page.evaluate(() => window.flips), 2);
      }
      if (mode === 'hydrate') {
        assert.deepEqual(await page.evaluate(() => window.lookup), { word: 'mary', options: { dictionaryOnly: true } });
      }
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await browser.close();
  }
});

test('card #83205 remembers an unavailable dictionary across five more flips', async () => {
  const browser = await launch();
  try {
    const { page, errors } = await openPage(browser, {
      mode: 'slowCard',
      wordsObj: { mary: { noun: [] } }
    });
    const unavailable = page.getByText('No definition is available for this word right now.', { exact: true });
    await page.waitForFunction(() => !!window.finishCardRequest, undefined, { timeout: 5000 });
    // Close and reopen while the repair is running. Close again before
    // the server replies, then use the result on the next five opens.
    const flip = async (from) => {
      await page.locator('[data-card-flipped="' + from + '"]').dispatchEvent('click');
      await page.locator('[data-card-flipped="' + !from + '"]').waitFor({ state: 'attached', timeout: 5000 });
    };
    await flip(true);
    await flip(false);
    await flip(true);
    await page.evaluate(() => window.finishCardRequest());
    await flip(false);
    await unavailable.waitFor({ timeout: 5000 });
    for (let i = 0; i < 5; i++) {
      await flip(true);
      await flip(false);
      await unavailable.waitFor({ timeout: 5000 });
    }
    assert.equal(await page.evaluate(() => window.flips), 1);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('empty dictionary-only refresh keeps both won and lost trophies', async () => {
  const browser = await launch();
  try {
    for (const status of ['won', 'lost']) {
      const entry = { id: 14897, content: 'mary', noun: [], dictionaryUnavailable: true };
      const battle = { status, wordLevel: 1, word: 'mary' };
      const { page, errors } = await openPage(browser, {
        mode: 'modal',
        wordsObj: { mary: { ...entry, battle } },
        battleState: entry
      });
      await page.getByText('No definition is available for this word right now.', { exact: true }).waitFor({ timeout: 5000 });
      assert.deepEqual(await page.evaluate(() => window.lookup), { word: 'mary', options: { dictionaryOnly: true } });
      assert.deepEqual(await page.evaluate(() => window.chatState.wordsObj.mary.battle), battle);
      assert.equal(await page.locator('[data-trophy="' + status + '"]').count(), 1);
      assert.equal(await page.locator('[data-battle-screen]').count(), 0);
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await browser.close();
  }
});

test('Word Master distinguishes new phrases, unavailable entries and prior discoveries at the battle cap', { timeout: 60000 }, async () => {
  const browser = await launch();
  try {
    const phrase = { content: 'garden path', isNew: true, collectOnly: true };
    const missing = {
      content: 'unobtanium', wordLevel: 5, id: 77, bonusRouletteOpen: true,
      dictionaryUnavailable: true, discoverer: { username: 'mikey', timeStamp: 1797120000 }
    };
    const collected = {
      ...lockedWord, content: 'indigo blue', wordLevel: 0, action: 'hit',
      wordCollectorId: 1, bonusRouletteOpen: false,
      discoverer: { username: 'AdorableBunny', timeStamp: 1704110400 }
    };
    for (const width of [1200, 375]) {
      for (const [name, word] of Object.entries({ phrase, missing, collected, discovered: lockedWord })) {
        const { page, errors } = await openPage(browser, {
          width, wordsObj: { [word.content]: word },
          viewer: name === 'collected' ? 'AdorableBunny' : 'mikey',
          mode: name === 'phrase' ? 'phrase' : undefined,
          battleState: name === 'missing' ? word : {
            ...readyBattle, word: word.content, battlesLeft: 0, wordLevel: word.wordLevel || 3
          }
        });
        if (name === 'phrase') {
          await page.getByText('garden path', { exact: true }).waitFor();
        } else if (name === 'missing') {
          await page.getByText(/No definition is available/).waitFor();
        } else {
          await page.getByRole('button', { name: 'Capture' }).waitFor();
        }
        const body = await page.locator('body').innerText();
        if (name === 'phrase') {
          assert.match(body, /Collect this phrase to unlock its meaning/);
          assert.doesNotMatch(body, /No definition is available/);
        } else if (name === 'missing') {
          assert.doesNotMatch(body, /Bonus Chance|Spin the Wheel|EPIC/i);
          assert.equal(await page.locator('[data-bonus-chance]').count(), 0);
        } else {
          assert.match(body, /Battle now for half XP and Coins/);
          assert.equal(await page.getByRole('button', { name: /Capture/ }).count(), 1);
          if (name === 'collected') {
            assert.match(body, /Discovered by AdorableBunny\s+Jan 1, 2024/);
            assert.doesNotMatch(body, /New word discovered|first to find it/);
          } else {
            assert.match(body, /New word discovered. You're the first to find it/);
            assert.match(body, /First-Discoverer Bonus Chance/i);
          }
        }
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
        await shot(page, `${name}-${width}`);
        assert.deepEqual(errors, []);
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
});

test('only the registering member sees the celebration and a stale spin ends on refusal', async () => {
  const browser = await launch();
  try {
    const { page, errors } = await openPage(browser, {
      wordsObj: { unobtanium: { ...lockedWord, userId: 2, discoverer: { username: 'alex' } } },
      battleState: readyBattle,
      spinResult: { code: 'word_not_eligible', message: 'Bonus Chance is unavailable.' }
    });
    await page.getByText('Discovered by alex').waitFor();
    assert.doesNotMatch(await page.locator('body').innerText(), /New word discovered|First-Discoverer/i);
    await page.getByRole('button', { name: /Bonus Chance · 500/ }).click();
    await page.getByRole('button', { name: 'Spin the Wheel' }).click();
    await page.getByText('Bonus Chance is unavailable.').waitFor({ timeout: 5000 });
    assert.equal(await page.getByRole('button', { name: 'Spin the Wheel' }).count(), 0);
    assert.equal(await page.evaluate(() => window.newUserState), undefined);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('a rejected discovery clears the workshop and only a transient failure offers retry', async () => {
  const browser = await launch();
  try {
    for (const [code, collectOnly, width] of [
      ['word_not_eligible', false, 1200], ['word_not_eligible', false, 375],
      ['word_definition_unavailable', false, 375], ['word_not_eligible', true, 375]
    ]) {
      const retry = code === 'word_definition_unavailable';
      const word = { content: collectOnly ? 'garden path' : 'unobtanium', frequency: 0.1, isNew: true, collectOnly };
      const message = retry ? 'Please try again.' : 'Try a different word.';
      const { page, errors } = await openPage(browser, {
        mode: 'submit', wordsObj: { [word.content]: word }, battleState: word,
        width, registrationError: { code, message }
      });
      await page.getByText(/to unlock its meaning/).waitFor({ timeout: 5000 });
      const input = page.getByPlaceholder('Type a word...');
      await input.press('Enter');
      await page.waitForFunction(() => !!window.failRegistration, null, { timeout: 3000 });
      if (!collectOnly) await page.getByText('CHECKING WORD').waitFor({ timeout: 3000 });
      if (!collectOnly && !retry) await shot(page, `pending-${width}`);
      assert.doesNotMatch(await page.locator('body').innerText(), /EPIC|New word discovered/i);
      await page.evaluate(() => window.failRegistration());
      await page.getByText(message, { exact: true }).waitFor({ timeout: 3000 });
      assert.doesNotMatch(await page.locator('body').innerText(), /CHECKING WORD|SO CLOSE|Bonus Chance/i);
      assert.equal(await input.locator('..').getByRole('button').count(), Number(retry));
      assert.equal(await page.evaluate(() => window.newUserState), undefined);
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await browser.close();
  }
});

test('private GET and POST show a definition without a discovery flash or game controls', async () => {
  const browser = await launch();
  const entry = {
    content: 'aspermia', dictionaryOnly: true,
    nonCollectibleReason: 'Dictionary only — this medical term stays out of the public game.',
    definitions: { noun: [{ id: 1, definition: '(medicine) Absence of semen during ejaculation.' }] },
    partOfSpeechOrder: ['noun'], definitionOrder: { noun: [1] }
  };
  try {
    const modal = await openPage(browser, { wordsObj: { aspermia: {} }, battleState: entry, width: 375 });
    await modal.page.getByText(entry.nonCollectibleReason).waitFor({ timeout: 5000 });
    await modal.page.getByText('Close', { exact: true }).click({ timeout: 3000 });
    await modal.page.locator('[data-closed]').waitFor({ timeout: 3000 });
    assert.deepEqual(modal.errors, []);
    await modal.page.close();
    for (const submit of ['cached', 'reference', 'filtered', 'missing']) {
      const { page, errors } = await openPage(browser, {
        mode: 'submit', width: submit === 'reference' ? 1200 : 375, wordsObj: { aspermia: {} },
        battleState: submit === 'cached' ? entry :
          submit === 'missing' ? { notFound: true } :
          { content: entry.content, isNew: false, frequency: 1,
            canCollect: submit === 'reference', needsPrivateLookup: submit === 'filtered' }
      });
      await page.evaluate(() => {
        window.flashes = [];
        new MutationObserver(() => {
          const text = document.body.innerText;
          if (/discover|bonus chance|roulette|word battle/i.test(text)) window.flashes.push(text);
        }).observe(document.body, { childList: true, subtree: true, characterData: true });
      });
      const input = page.getByPlaceholder('Type a word...');
      if (submit !== 'cached') {
        const lookup = page.getByRole('button', { name: 'Look up' });
        await lookup.waitFor({ timeout: 5000 });
        if (submit === 'reference') await input.press('Enter');
        else await lookup.click();
        await page.waitForFunction(() => !!window.finishRegistration, null, { timeout: 3000 });
        await page.evaluate(value => window.finishRegistration(value), entry);
      }
      await page.getByText(entry.nonCollectibleReason).waitFor({ timeout: 5000 });
      assert.match(await page.locator('body').innerText(), /medicine\) Absence of semen/);
      assert.equal(await input.locator('..').getByRole('button').count(), 0);
      assert.deepEqual(await page.evaluate(() => window.flashes), []);
      assert.equal(await page.evaluate(() => window.newUserState), undefined);
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await browser.close();
  }
});

test('a neutral lookup celebrates only after the server confirms registration', async () => {
  const browser = await launch();
  try {
    const { page, errors } = await openPage(browser, {
      mode: 'submit', width: 375, wordsObj: { unobtanium: {} },
      battleState: { content: 'unobtanium', canCollect: true, isNew: false, frequency: 1 }
    });
    await page.getByRole('button', { name: 'Look up' }).click({ timeout: 5000 });
    await page.waitForFunction(() => !!window.finishRegistration, null, { timeout: 3000 });
    assert.doesNotMatch(await page.locator('body').innerText(), /discovered/i);
    await page.evaluate(() => window.finishRegistration({ coins: 100, xp: 20 }));
    await page.getByText(/New word discovered!/i).waitFor({ timeout: 10000 });
    assert.equal(await page.evaluate(() => window.newUserState.twinkleCoins), 100);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
