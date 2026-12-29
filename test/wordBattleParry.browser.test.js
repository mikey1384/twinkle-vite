import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

// Harder Word Battles (Mikey 12-29): the surprise parry and the exam-level
// special attack on the real battle screen, with the server's answers stubbed.
// PARRY_SHOTS=<folder> also saves pictures.
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/mikey/.npm-packages/lib/node_modules/playwright');
const repo = fileURLToPath(new URL('..', import.meta.url));
const vocab = 'src/containers/Chat/Body/Collect/Vocabulary';
const shots = process.env.PARRY_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });

async function launchBrowser() {
  try {
    return await chromium.launch();
  } catch {
    return await chromium.launch({ channel: 'chrome' });
  }
}

const fixture = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import Modal from '~/components/Modal';
import installDomMutationGuard from '~/helpers/installDomMutationGuard';
import WordBattleGate from './${vocab}/WordBattle';
import { WordleWordPopup } from './${vocab}/WordBattle/Wordle';
const mary = location.hash === '#mary';
const P = new URLSearchParams(location.hash.slice(1)); const locked = { content: P.get('w'), battle: { locked: true, wordId: 1, word: P.get('w'), wordLevel: Number(P.get('l')) } };
// A word window holding the gate, as WordModal does: the definitions once
// Word Master's state has them unlocked.
function WordWindow() {
  const [unlocked, setUnlocked] = useState(null);
  window.setWordUnlocked = setUnlocked;
  return (
    <Modal modalKey="WordModal" isOpen onClose={() => window.closeWordWindow()} hasHeader={false}>
      {unlocked ? <div data-definitions>{unlocked.noun[0].definition}</div> : <WordBattleGate wordObj={locked} onUnlocked={() => {}} />}
    </Modal>
  );
}
function Fixture() {
  const [shown, setShown] = useState(true);
  window.closeWordWindow = () => setShown(false);
  const wordle = location.hash.startsWith('#wordle');

  return <>{shown && (wordle ? <WordleWordPopup messageId={77} onHide={() => setShown(false)} /> : <WordWindow />)}</>;
}
installDomMutationGuard();
createRoot(document.getElementById('react-view')).render(<Fixture />);
`;

// The live battle's answers: ready, then the won battle (DOGGY, 11-24).
const loot = {
  status: 'won', kind: 'none',
  reward: { xp: 2800, coins: 280, basePoints: 2 },
  drops: [{ kind: 'points', tier: 'tiny', points: 1 }],
  xp: 126077208, coins: 26820285
};
const stubs = {
  '~/contexts': `
    const mary = false; const P = new URLSearchParams(location.hash.slice(1));
    const W = P.get('w'), L = Number(P.get('l')), HP = Number(P.get('hp')), X = Number(P.get('x'));
    const ready = { status: 'ready', wordId: 1, word: W, wordLevel: L, battlesLeft: 20, captured: null };
    const S = P.get('s');
    const flow = { momentum: 1, momentumMax: 3, momentumMultiplier: 1, fever: false, guard: 0, guardMax: 0, weakType: null, staggered: false };
    const hunt = S === 'exam-toefl' ? { level: 'warm', hp: 3, time: 0.8 } : { level: 'mythic', hp: 6, time: 0.5 };
    let bars = { mhp: S === 'parry-win' ? 7 : 13, mmax: 13, php: S === 'resume-ko' ? 2 : 6 };
    const battle = (turn) => ({ ...bars, pmax: 6, focus: 0, turn, questionsLeft: 4, maxQuestions: 5, firstBattle: false, plain: false, stunned: false, hunt, flow });
    const base = () => ({ ...ready, status: 'active', engine: 2, playId: 1, hearts: Math.ceil(bars.php / 2), totalQuestions: 5, servedAgoMs: 0, huntStreak: { count: S === 'exam-toefl' ? 7 : 23, tier: S === 'exam-toefl' ? 'warm' : 'mythic' } });
    const mine = { index: 0, side: 'player', type: 'meaning', prompt: 'What does “' + W + '” really mean?', choices: ['quick and full of energy', 'soft and quiet', 'covered in dust', 'hard to find'], timeLimitMs: 30000, revealDelayMs: 0 };
    const hard = S === 'exam-toefl'
      ? { word: 'deteriorate', choices: ['to become worse over time', 'to decide something quickly', 'to move to a new place', 'to join two things'], exam: 'toefl', move: "Scholar's Strike" }
      : { word: 'obfuscate', choices: ['to make something hard to understand', 'to praise someone in public', 'to walk without any hurry', 'to break into small pieces'], exam: 'sat', move: "Grandmaster's Riddle" };
    const theirs = { index: 1, side: 'monster', type: 'meaning', prompt: 'What does “' + hard.word + '” really mean?', choices: hard.choices, timeLimitMs: 60000, revealDelayMs: 0, attacker: { word: hard.word, tier: 'site' }, telegraph: { moveName: hard.move, exam: hard.exam } };
    const LOOT = ${JSON.stringify(loot)};
    const PARRY = { word: 'tranquil', choices: ['calm and peaceful', 'loud and full of people'], limitMs: 4000 };
    let parryDue = S.startsWith('parry') || S.startsWith('resume');
    const next = () => ({ ...base(), questionIndex: 1, question: theirs, battle: battle('monster') });
    const held = (more) => ({ ...base(), questionIndex: 0, awaitingContinue: true, battle: battle('monster'), ...(parryDue ? { parryPending: true } : {}), ...more });
    const won = S.startsWith('resume') ? held({}) : { ...base(), questionIndex: 0, question: mine, battle: battle('player') };
    window.calls = [];
    const requestHelpers = {
      loadWordBattle: async () => (window.calls.push('load'), ready),
      startWordBattle: async () => mary
        ? { ...ready, status: 'quizzed', playId: 7641, hearts: 2, unlocked: { id: 14897, content: 'mary', battle: { status: 'quizzed' } } }
        : (window.calls.push('start'), won),
      startWordRehunt: async () => won,
      answerWordBattle: async (args) => {
        window.calls.push('answer:' + JSON.stringify({ parryReady: args.parryReady }));
        bars = { ...bars, mhp: bars.mhp - 5 };
        return held({ answered: { correct: true, correctIndex: 0 }, events: [{ kind: 'attack', damage: 5, crit: false, endure: false, focusBonus: 0 }] });
      },
      continueWordBattle: async () => { window.calls.push('continue'); return parryDue ? held({}) : next(); },
      parryWordBattle: async ({ answer, elapsedMs }) => {
        window.calls.push('parry:' + (answer === undefined ? 'open' : answer));
        if (answer === undefined) return held({ parry: { ...PARRY, agoMs: 0 } });
        parryDue = false;
        const correct = answer === 0, timedOut = answer === -1;
        const healed = correct ? 0 : Math.min(2, bars.mmax - bars.mhp);
        bars = correct ? { ...bars, mhp: bars.mhp - 2 } : { ...bars, mhp: bars.mhp + healed, php: bars.php - 2 };
        const over = bars.php <= 0 ? 'lost' : bars.mhp <= 0 ? 'won' : null;
        return held({
          ...(over ? { status: over, ...(over === 'lost' ? { reason: 'ko' } : {}), awaitingContinue: false, battle: battle(null), loot: over === 'won' ? LOOT : { kind: 'none' } } : {}),
          events: [{ kind: 'parry', correct, ...(timedOut ? { timedOut } : {}), ...(correct ? { damage: 2 } : { halfHearts: 2, healed }) }],
          parried: { word: PARRY.word, choices: PARRY.choices, correctIndex: 0, correct, timedOut }
        });
      },
      loadWordBattleAudio: async () => new Blob(),
      captureWordBattle: async () => ready,
    };
    const actions = {
      onUnlockWordDefinitions: (unlocked) => { window.calls.push('unlock'); window.setWordUnlocked?.(unlocked); },
      onSetUserState: ({ newState }) => { window.calls.push('xp:' + newState.twinkleXP); }
    };
    // Word Master's words, live: WordModal reads the word from here.
    import { useSyncExternalStore } from 'react';
    let chatState = { wordsObj: {} };
    const listeners = new Set();
    const setWord = (word) => { chatState = { wordsObj: { ...chatState.wordsObj, [word.content]: { ...(chatState.wordsObj[word.content] || {}), ...word } } }; listeners.forEach((l) => l()); };
    requestHelpers.loadWordleBattle = async () => ({ status: 'ok', answer: 'DOGGY', wordObj: { content: 'doggy', wordId: 5438, battle: { locked: true, wordId: 5438, word: 'doggy', wordLevel: 2 } } });
    actions.onApplyServerWordObj = (word) => setWord(word);
    actions.onEditWord = () => {};
    const unlockWords = actions.onUnlockWordDefinitions;
    actions.onUnlockWordDefinitions = (unlocked) => { unlockWords(unlocked); setWord({ content: 'doggy', ...unlocked, battle: { status: 'won', wordId: 5438, word: 'doggy', wordLevel: 2 } }); };
    const app = { requestHelpers, user: { state: { myState: {} }, actions } };
    export const useAppContext = (select) => select(app);
    export const useChatContext = (select) => {
      const state = useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => chatState);
      return select({ state, actions });
    };
    export const useKeyContext = (select) => select({ myState: { userId: 5 }, theme: {} });
    export const useNotiContext = (select) => select({ state: {}, actions: {} });
    export const useViewContext = (select) => select({ state: {}, actions: {} });
    export const useContentContext = (select) => select({ state: {}, actions: {} });
    export const useProfileContext = (select) => select({ state: {}, actions: {} });
    export const useHomeContext = (select) => select({ state: {}, actions: {} });
    export const useInputContext = (select) => select({ state: {}, actions: {} });
  `,
  '~/contexts/hooks': "export * from '~/contexts';",
  '~/components/Satchel/SatchelModal': 'export default () => null;',
  '~/components/Texts/UsernameText': 'export default () => null;',
  // The word window's dictionary tab (its edit tools need the whole app):
  // the trophy and the definitions it is handed.
  './DictionaryTab': `
    import React from 'react';
    export default function DictionaryTab({ header, posObj, posOrder }) {
      return <main>{header}{posOrder.map((pos) => Object.values(posObj[pos]).map((d) => <p key={d.id}>{d.title}</p>))}</main>;
    }
  `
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
    loader: { '.png': 'dataurl', '.svg': 'dataurl', '.mp3': 'dataurl', '.wav': 'dataurl' },
    define: { 'import.meta.env': '{}', 'process.env.NODE_ENV': '"development"' },
    plugins: [
      {
        name: 'win-flow-fixture',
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

async function openPage(browser, scenario, viewport) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2, reducedMotion: 'reduce' });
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
  await page.goto(`http://localhost:3000/#w=brisk&l=5&hp=13&x=0&s=${scenario}`);
  await page.addScriptTag({ content: await compile() });
  await page.getByRole('button', { name: /Battle! ▶/ }).click();
  return { page, errors };
}

const calls = (page) => page.evaluate(() => window.calls);
const shoot = (page, name) => (shots ? page.screenshot({ path: path.join(shots, `${name}.png`) }) : null);
const overflow = (page) =>
  page.evaluate(() => {
    const e = document.querySelector('[data-testid="battle-parry"]');
    const r = e.getBoundingClientRect();
    return e.scrollWidth > e.clientWidth + 1 || r.right > innerWidth + 1 || r.left < -1 || r.bottom > innerHeight + 1;
  });

for (const [size, viewport] of [['phone', { width: 375, height: 740 }], ['desktop', { width: 760, height: 760 }]]) {
  test(`${size}: a hit, a parry, then the special attack`, { timeout: 90000 }, async () => {
    const browser = await launchBrowser();
    try {
      const { page, errors } = await openPage(browser, 'parry-right', viewport);
      await page.getByText('soft and quiet').waitFor({ timeout: 30000 });
      await page.getByText('Win streak: +6 HP, 50% less time.').waitFor();
      await shoot(page, `mythic-${size}`);
      await page.waitForTimeout(400);
      await page.getByText('quick and full of energy').click();
      const parry = page.getByTestId('battle-parry');
      await parry.waitFor({ timeout: 30000 });
      await page.waitForTimeout(500);
      assert.equal(await overflow(page), false);
      await shoot(page, `parry-${size}`);
      await parry.getByText('calm and peaceful').click();
      await parry.getByText('PARRIED!').waitFor();
      await shoot(page, `parried-${size}`);
      // A right answer moves on by itself, to the special attack.
      await page.getByText('SAT+ WORD!').waitFor({ timeout: 30000 });
      await page.getByText('to praise someone in public').waitFor({ timeout: 30000 });
      assert.equal(await parry.count(), 0);
      await shoot(page, `sat-${size}`);
      assert.deepEqual((await calls(page)).filter((c) => !/^(load|xp)/.test(c)), [
        'start', 'answer:{"parryReady":true}', 'parry:open', 'parry:0', 'continue'
      ]);
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  });

  test(`${size}: too slow keeps the right meaning up until Continue`, { timeout: 90000 }, async () => {
    const browser = await launchBrowser();
    try {
      const { page, errors } = await openPage(browser, 'resume', viewport);
      const parry = page.getByTestId('battle-parry');
      await parry.getByText('TOO SLOW!').waitFor({ timeout: 30000 });
      await page.getByTestId('battle-parry-continue').waitFor();
      await page.waitForTimeout(2500);
      assert.equal(await parry.count(), 1, 'a miss never moves on by itself');
      assert.equal(await overflow(page), false);
      await shoot(page, `too-slow-${size}`);
      assert.deepEqual((await calls(page)).filter((c) => /^parry|continue/.test(c)), ['parry:open', 'parry:-1']);
      await page.getByTestId('battle-parry-continue').click();
      await page.getByText('to praise someone in public').waitFor({ timeout: 30000 });
      assert.equal((await calls(page)).filter((c) => c === 'continue').length, 1);
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  });
}

test('a parry that finishes the monster opens the loot', { timeout: 90000 }, async () => {
  const browser = await launchBrowser();
  try {
    const { page, errors } = await openPage(browser, 'parry-win', { width: 375, height: 740 });
    await page.getByText('quick and full of energy').waitFor({ timeout: 30000 });
    await page.waitForTimeout(400);
    await page.getByText('quick and full of energy').click();
    await page.getByTestId('battle-parry').getByText('calm and peaceful').waitFor({ timeout: 30000 });
    await page.waitForTimeout(400);
    await page.getByTestId('battle-parry').getByText('calm and peaceful').click();
    await page.waitForFunction(() => window.calls.some((c) => c.startsWith('xp:')), null, { timeout: 30000 });
    assert.equal(await page.getByTestId('battle-parry').count(), 0);
    assert.ok(!(await calls(page)).includes('continue'));
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('a missed parry on the last heart ends the battle after Continue', { timeout: 90000 }, async () => {
  const browser = await launchBrowser();
  try {
    const { page, errors } = await openPage(browser, 'resume-ko', { width: 375, height: 740 });
    await page.getByTestId('battle-parry').getByText('loud and full of people').waitFor({ timeout: 30000 });
    await page.waitForTimeout(400);
    await page.getByTestId('battle-parry').getByText('loud and full of people').click();
    await page.getByText('MISSED!').waitFor();
    await page.getByTestId('battle-parry-continue').click();
    await page.getByRole('button', { name: 'Done ▶' }).waitFor({ timeout: 30000 });
    assert.equal(await page.getByTestId('battle-parry').count(), 0);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test('a TOEFL-level special attack names its level', { timeout: 90000 }, async () => {
  const browser = await launchBrowser();
  try {
    const { page, errors } = await openPage(browser, 'exam-toefl', { width: 375, height: 740 });
    await page.getByText('quick and full of energy').waitFor({ timeout: 30000 });
    await page.waitForTimeout(400);
    await page.getByText('quick and full of energy').click();
    await page.getByText('TOEFL WORD!').waitFor({ timeout: 30000 });
    await page.getByText('to decide something quickly').waitFor({ timeout: 30000 });
    await shoot(page, 'toefl-phone');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
