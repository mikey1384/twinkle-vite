import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

// A regular's last word, and the real meaning after every answer (Mikey
// 2027-01-02), on the real battle screen with the server's answers stubbed.
// LAST_WORD_SHOTS=<folder> also saves pictures.
const require = createRequire(import.meta.url);
const { chromium } = require('/Users/mikey/.npm-packages/lib/node_modules/playwright');
const repo = fileURLToPath(new URL('..', import.meta.url));
const vocab = 'src/containers/Chat/Body/Collect/Vocabulary';
const shots = process.env.LAST_WORD_SHOTS;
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
    const old = S === 'oldserver';
    const flow = { momentum: 1, momentumMax: 3, momentumMultiplier: 1, fever: false, guard: 0, guardMax: 0, weakType: null, staggered: false };
    let bars = { mhp: 8, mmax: 8, php: S === 'resume-ko' ? 5 : 6, lastWord: old ? undefined : 'waiting' };
    const battle = (turn) => ({ ...bars, pmax: 6, focus: 0, turn, questionsLeft: S !== 'resume-none' ? 4 : bars.lastWord === 'missed' ? 1 : 0, maxQuestions: 5, firstBattle: false, plain: false, stunned: false, flow });
    const base = () => ({ ...ready, status: 'active', engine: 2, playId: 1, hearts: Math.ceil(bars.php / 2), totalQuestions: 5, servedAgoMs: 0, huntStreak: { count: 4, tier: 'spark' }, ...(S === 'resume-feather' && !spent ? { aegisActive: true } : {}) });
    let spent = false;
    const MEANS = {
      brisk: { word: W, partOfSpeech: 'adjective', definition: 'Quick, energetic, and full of life; also, of weather, pleasantly cold and fresh.', example: 'They set off at a brisk pace before sunrise.' },
      route: { word: 'route', partOfSpeech: 'noun', definition: 'The way taken to get from one place to another, including a road or path used for travel.' },
      obsequious: { word: 'obsequious', partOfSpeech: 'adjective', definition: 'attempting to win favor from influential people by flattery' },
      circumlocution: { word: 'circumlocution', partOfSpeech: 'noun', definition: 'A way of speaking or writing that uses more words than necessary, often to avoid saying something directly.' }
    };
    const QS = [
      { index: 0, side: 'player', type: 'meaning', prompt: 'What does “' + W + '” really mean?', choices: ['quick and full of energy', 'soft and quiet', 'covered in dust', 'hard to find'], timeLimitMs: 30000, revealDelayMs: 0 },
      { index: 1, side: 'monster', type: 'mirror', prompt: 'Which word means almost the same as “route”?', choices: ['path', 'anchor', 'supper', 'noise'], timeLimitMs: 60000, revealDelayMs: 0, attacker: { word: 'route', tier: 'site' } },
      { index: 2, side: 'player', type: 'gap', prompt: 'Which word fits?\\nThey took a ____ walk around the lake.', choices: [W, 'dusty', 'silent', 'hidden'], timeLimitMs: 30000, revealDelayMs: 0 }
    ];
    if (S === 'combo') QS[0] = { index: 0, side: 'player', type: 'truefalse', prompt: 'True or false about “' + W + '”?', claims: ['It can describe a quick and energetic walk that somebody takes around a lake.', 'It can describe autumn weather that feels pleasantly cold, clear and very fresh.', 'It means a person who sells fresh bread and cakes at a busy weekend market.'], timeLimitMs: 45000, revealDelayMs: 0 };
    const LOOT = ${JSON.stringify(loot)};
    const RECAP = [{ ...MEANS.brisk, correct: true, monster: true }, { ...MEANS.route, correct: S !== 'wrong' }, { ...MEANS.obsequious, correct: true }, { ...MEANS.circumlocution, correct: S !== 'resume-wrong' }];
    const LAST = { words: [{ word: 'obsequious', shown: 'Flattering powerful people to win their favor, often too eagerly' }, { word: 'circumlocution', shown: 'A brief expression that omits words to create emphasis' }], limitMs: S.endsWith('late') ? 1200 : 30000 };
    let at = 0, lastDue = S.startsWith('resume');
    const ask = () => ({ ...base(), questionIndex: at, question: QS[at], battle: battle(QS[at].side) });
    const held = (more) => ({ ...base(), questionIndex: at, awaitingContinue: true, question: null, battle: battle('monster'), ...(lastDue ? { lastWordPending: true } : {}), ...more });
    const over = (status, more) => ({ ...base(), status, won: status === 'won', questionIndex: at, battle: battle(null), loot: status === 'won' ? LOOT : { kind: 'none' }, ...(old ? {} : { recap: RECAP }), ...more });
    window.calls = [];
    const requestHelpers = {
      loadWordBattle: async () => (window.calls.push('load'), ready),
      startWordBattle: async () => (window.calls.push('start'), lastDue ? held({}) : ask()),
      startWordRehunt: async () => ask(),
      answerWordBattle: async ({ answer }) => {
        const q = QS[at];
        window.calls.push('answer:' + at + ':' + answer);
        const correct = answer === 0 || (S === 'combo' && Array.isArray(answer) && answer.join() === 'true,true,false');
        const meaning = old ? {} : S === 'later' && at === 0 ? { meaningLater: true } : { meaning: at === 1 ? MEANS.route : MEANS.brisk };
        const answered = { questionIndex: at, correct, timedOut: answer === -1, correctIndex: 0, ...(q.claims ? { answers: [true, true, false] } : {}), ...(correct ? {} : { rationale: 'A path can be a way from one place to another.' }), ...meaning };
        const events = q.side === 'monster' ? [correct ? { kind: 'dodge' } : { kind: 'hit', halfHearts: 1, softened: false }] : [{ kind: 'attack', damage: 4, crit: false, endure: false, focusBonus: 0 }];
        bars = q.side === 'monster' ? { ...bars, php: bars.php - (correct ? 0 : 1) } : { ...bars, mhp: bars.mhp - 4 };
        if (bars.mhp <= 0 && old) return over('won', { answered, events });
        if (bars.mhp <= 0 && bars.lastWord === 'missed') return over('won', { answered, events });
        if (bars.mhp <= 0) lastDue = true;
        at = Math.min(2, at + 1);
        return held({ answered, events });
      },
      continueWordBattle: async () => { window.calls.push('continue'); return lastDue ? held({}) : ask(); },
      recordWordBattleReads: async (batch) => { (window.reads = window.reads || []).push(batch); if (S === 'later') throw new Error('down'); },
      loadWordBattleLog: async () => ({ wordId: 1, word: W, wordLevel: L, wordStatus: 'won', sessions: [{
        mode: 'battle', playId: 1, status: 'won', engine: 2, wordId: 1, word: W, wordLevel: L, hearts: 1, updatedAt: 1798900000,
        turns: [{ ...QS[0], questionIndex: 0, attacker: null, targetWordId: 1, targetWord: W, answerIndex: 0, itemKey: 'meaning', isPlain: false, itemRewritten: false, answerRecord: { recorded: true, submitted: 0, correct: true, timedOut: false }, challengeReview: null }],
        lastWord: { questionIndex: 0, picked: 0, correctIndex: 1, correct: false, timedOut: false, halfHearts: 5, left: 1, words: LAST.words.map((w, i) => ({ ...w, right: i === 0 })) }
      }] }),
      parryWordBattle: async () => ask(),
      lastWordBattle: async ({ answer }) => {
        window.calls.push('last:' + (answer === undefined ? 'open' : answer));
        if (answer === undefined) return held({ lastWord: { ...LAST, agoMs: 0 } });
        lastDue = false;
        const correct = answer === 1, timedOut = answer === -1;
        const was = bars.php;
        bars = correct ? { ...bars, mhp: 0, lastWord: 'said' } : { ...bars, mhp: 2, php: S === 'resume-feather' ? bars.php - 2 : Math.max(0, bars.php - 5), lastWord: 'missed' };
        const lost = was - bars.php, feather = S === 'resume-feather' ? { shielded: true } : {};
        if (!correct) spent = true;
        const more = {
          events: [{ kind: 'last_word', correct, ...(timedOut ? { timedOut } : {}), ...(correct ? {} : { halfHearts: lost, healed: 2, ...feather }) }],
          lastWordSaid: { ...(!correct && S === 'resume-feather' ? { aegisShielded: true } : {}), picked: timedOut ? null : answer, correctIndex: 1, correct, timedOut, words: LAST.words.map((w, i) => ({ ...w, right: i === 0, meaning: MEANS[w.word] })) }
        };
        return correct ? over('won', more) : bars.php <= 0 ? over('lost', { ...more, reason: 'ko' }) : S === 'resume-none' ? over('lost', { ...more, reason: 'escaped' }) : held(more);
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

async function openPage(browser, scenario, viewport, reducedMotion = 'reduce') {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2, reducedMotion, hasTouch: viewport.width < 500 });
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
  await page.goto(`http://localhost:3000/#w=brisk&l=4&hp=8&x=0&s=${scenario}`);
  await page.addScriptTag({ content: await compile() });
  await page.getByRole('button', { name: /Battle! ▶/ }).click();
  return { page, errors };
}

const calls = (page) => page.evaluate(() => window.calls);
const shoot = (page, name) => (shots ? page.screenshot({ path: path.join(shots, `${name}.png`) }) : null);
const reads = (page) => page.evaluate(() => window.reads || []);
const overflow = (page) =>
  page.evaluate(() => {
    const e = document.querySelector('[data-testid="battle-last-word"]');
    const r = e.getBoundingClientRect();
    return e.scrollWidth > e.clientWidth + 1 || r.right > innerWidth + 1 || r.left < -1 || r.bottom > innerHeight + 1;
  });

const PHONE = { width: 375, height: 740 };
const SMALL = { width: 320, height: 640 };
const DESKTOP = { width: 760, height: 800 };
const firstRight = async (page) => {
  await page.getByText('quick and full of energy').waitFor({ timeout: 30000 });
  await page.waitForTimeout(400);
  await page.getByText('quick and full of energy').click();
};
const inView = (page, id) =>
  page.evaluate((testId) => {
    const r = document.querySelector(`[data-testid="${testId}"]`).getBoundingClientRect();
    return r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth + 1;
  }, id);
// Ticks the definitions the old number stood for, then presses the one button.
const answerLast = async (page, answer) => {
  for (const i of [0, 1]) if (answer === 0 || answer === i + 1) await page.getByTestId(`battle-last-word-pick-${i}`).click();
  await page.getByTestId('battle-last-word-submit').click();
};
// What a miss costs is found out by playing, never said before the answer.
const noWarning = async (page) =>
  assert.doesNotMatch(await page.evaluate(() => document.body.innerText + document.body.innerHTML.match(/title="[^"]*"/g)), /miss it|desperation|half a heart|knocked out/i);
const seen = async (page) => (await calls(page)).filter((c) => !/^(load|xp)/.test(c));
async function withPage(scenario, viewport, run, motion) {
  const browser = await launchBrowser();
  try {
    const { page, errors } = await openPage(browser, scenario, viewport, motion);
    await run(page);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}

for (const [size, viewport] of [['phone', PHONE], ['small', SMALL], ['390', { width: 390, height: 844 }], ['desktop', DESKTOP]]) {
  test(`${size}: a right answer shows the meaning until Next, then the last word, then the recap`, { timeout: 120000 }, () =>
    withPage('last-right', viewport, async (page) => {
      await page.getByText('soft and quiet').waitFor({ timeout: 30000 });
      const tag = page.getByTestId('battle-last-word-tag');
      await tag.waitFor();
      assert.equal(await tag.textContent(), 'LAST WORD');
      assert.ok((await tag.boundingBox()).height < 26, 'one small line');
      await shoot(page, `question-${size}`);
      await firstRight(page);
      const meaning = page.getByTestId('battle-meaning');
      await meaning.getByText(/^Quick, energetic/).waitFor();
      await page.getByTestId('battle-next').waitFor();
      await page.waitForTimeout(500);
      assert.equal(await inView(page, 'battle-next'), true, 'Next needs no scrolling');
      await shoot(page, `right-${size}`);
      await page.waitForTimeout(4000);
      assert.deepEqual(await seen(page), ['start', 'answer:0:0'], 'it waits for Next');
      await page.getByTestId('battle-next').click();
      // The monster's word, by keyboard: Enter is Next too.
      await page.getByText('anchor').waitFor({ timeout: 30000 });
      await page.waitForTimeout(400);
      await page.getByText('path', { exact: true }).click();
      await meaning.getByText(/^The way taken to get/).waitFor();
      await page.waitForTimeout(500);
      await page.keyboard.press('Enter');
      await page.getByText('dusty').waitFor({ timeout: 30000 });
      await page.waitForTimeout(400);
      await page.getByTestId('battle-choice').first().click();
      await page.getByTestId('battle-next').waitFor();
      await page.waitForTimeout(400);
      await page.getByTestId('battle-next').click();
      const last = page.getByTestId('battle-last-word');
      await last.getByText('CIRCUMLOCUTION').first().waitFor({ timeout: 30000 });
      await page.waitForTimeout(600);
      await noWarning(page);
      assert.equal(await overflow(page), false, 'all of it fits the screen');
      await shoot(page, `last-word-${size}`);
      await answerLast(page, 1);
      await last.getByText('RIGHT! YOU KNEW BOTH').waitFor();
      assert.equal(await page.getByTestId('battle-last-word-meaning').count(), 2);
      await last.getByText(/^A way of speaking or writing/).waitFor();
      await page.waitForTimeout(3000);
      assert.equal(await last.count(), 1, 'both meanings stay until Next');
      await shoot(page, `last-right-${size}`);
      await page.getByTestId('battle-last-word-continue').scrollIntoViewIfNeeded();
      await page.getByTestId('battle-last-word-continue').click();
      const recap = page.getByTestId('battle-recap');
      await recap.waitFor({ timeout: 30000 });
      assert.equal(await recap.locator('li').count(), 4);
      await page.waitForTimeout(3500);
      await shoot(page, `end-${size}`);
      await recap.scrollIntoViewIfNeeded();
      await recap.evaluate((e) => e.scrollIntoView({ block: 'end' }));
      await shoot(page, `recap-${size}`);
      assert.deepEqual(await seen(page), [
        'start', 'answer:0:0', 'continue', 'answer:1:0', 'continue', 'answer:2:0', 'last:open', 'last:1'
      ]);
      // One small batch of reading times, only when the battle closes.
      await page.waitForTimeout(600);
      assert.deepEqual(await reads(page), []);
      await page.getByRole('button', { name: /See what it means|Done/ }).click();
      await page.waitForFunction(() => (window.reads || []).length === 1);
      const [{ playId, reads: times }] = await reads(page);
      assert.equal(playId, 1);
      assert.deepEqual(Object.keys(times).sort(), ['end', 'l', 'r0', 'r1', 'r2']);
      assert.ok(times.r0 >= 4000 && times.r0 < 9000, `read for 4 s: ${times.r0}`);
      assert.ok(times.r1 >= 300 && times.r1 < 2500, `skipped quickly: ${times.r1}`);
      assert.ok(times.l >= 3000 && times.l < 9000, `${times.l}`);
      assert.ok(times.end >= 400, `the word list was seen: ${times.end}`);
    }));
}

for (const [size, viewport] of [['phone', PHONE], ['desktop', DESKTOP]]) {
  test(`${size}: a wrong answer shows the reason and the meaning until Continue`, { timeout: 90000 }, () =>
    withPage('wrong', viewport, async (page) => {
      await firstRight(page);
      await page.getByTestId('battle-next').click({ delay: 300 });
      await page.getByText('anchor').waitFor({ timeout: 30000 });
      await page.waitForTimeout(400);
      await page.getByText('anchor').click();
      await page.getByTestId('battle-wrong-continue').waitFor({ timeout: 30000 });
      await page.getByTestId('battle-rationale').waitFor();
      await page.getByTestId('battle-meaning').getByText(/^The way taken to get/).waitFor();
      assert.equal(await page.getByTestId('battle-next').count(), 0);
      assert.equal(await inView(page, 'battle-wrong-continue'), true, 'Continue needs no scrolling');
      await shoot(page, `wrong-${size}`);
      // Leaving the page sends what was read, and a wrong answer under its own name.
      await page.getByTestId('battle-wrong-continue').click();
      await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
      const [batch] = await reads(page);
      assert.deepEqual(Object.keys(batch.reads).sort(), ['r0', 'w1']);
    }));
  test(`${size}: a missed last word is its desperation attack; surviving it on half a heart can still win`, { timeout: 120000 }, () =>
    withPage('resume-wrong', viewport, async (page) => {
      const last = page.getByTestId('battle-last-word');
      await page.getByTestId('battle-last-word-submit').waitFor({ timeout: 30000 });
      await noWarning(page);
      await page.waitForTimeout(600);
      assert.equal(await overflow(page), false);
      assert.equal(await inView(page, 'battle-last-word-submit'), true, 'every choice fits the screen');
      await answerLast(page, 0);
      await last.getByText('MISSED! DESPERATION ATTACK!').waitFor();
      await page.getByTestId('battle-stamp-desperation').waitFor();
      await page.waitForTimeout(450);
      await shoot(page, `attack-${size}`);
      assert.ok(await page.getByLabel('0.5 hearts left', { exact: false }).evaluate((e) => e.getBoundingClientRect().top >= 0), 'the hearts are on screen as they break');
      await page.getByLabel('0.5 hearts left', { exact: false }).waitFor();
      await last.getByText(/still standing on half a heart. BRISK has 2 HP. Finish it!/).waitFor();
      assert.deepEqual(await last.getByRole('img', { name: 'You ticked it' }).count(), 2, 'its ticks stay');
      assert.deepEqual(await last.getByText(/^(CORRECT|NOT IT)$/).allTextContents(), ['CORRECT', 'NOT IT']);
      assert.equal(await page.getByTestId('battle-last-word-meaning').count(), 2);
      assert.equal(await inView(page, 'battle-last-word-continue'), true, 'Next needs no scrolling');
      await page.getByText('leaves you on half a heart!').waitFor();
      assert.ok(!(await seen(page)).includes('continue'));
      await page.getByTestId('battle-last-word-continue').click();
      await page.getByText('soft and quiet').waitFor({ timeout: 30000 });
      assert.equal(await page.getByTestId('battle-last-word-tag').count(), 0, 'it has no second one');
      await shoot(page, `half-heart-${size}`);
      await page.waitForTimeout(400);
      await page.getByText('quick and full of energy').click();
      const proud = page.getByTestId('battle-survivor');
      await proud.getByText('WON ON HALF A HEART!').waitFor({ timeout: 30000 });
      await page.waitForTimeout(3500);
      await shoot(page, `survived-${size}`);
      assert.deepEqual(await seen(page), ['start', 'last:open', 'last:0', 'continue', 'answer:0:0']);
      await page.getByTestId('battle-done-review-btn').click();
      const review = page.getByTestId('wb-log-last-word');
      await review.getByText('Desperation attack! It left you on half a heart.').waitFor();
      await review.scrollIntoViewIfNeeded();
      assert.equal(await review.evaluate((e) => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().right <= innerWidth), true);
      await shoot(page, `review-${size}`);
    }, 'no-preference'));
}

test('320px: every choice stays inside the screen width', { timeout: 90000 }, () =>
  withPage('resume-wrong', SMALL, async (page) => {
    await page.getByTestId('battle-last-word-submit').waitFor({ timeout: 30000 });
    await page.waitForTimeout(600);
    assert.equal(await overflow(page), false);
    await answerLast(page, 3);
    await page.getByTestId('battle-stamp-desperation').waitFor();
    assert.equal(await inView(page, 'battle-last-word-continue'), true);
    await shoot(page, 'attack-small');
  }));

test('reduced motion: nothing shakes or breaks apart, and the words say it all', { timeout: 90000 }, () =>
  withPage('resume-wrong', PHONE, async (page) => {
    await page.getByTestId('battle-last-word-submit').waitFor({ timeout: 30000 });
    await page.waitForTimeout(600);
    const moving = () =>
      page.evaluate(() => document.getAnimations().map((a) => a.animationName).filter((n) => /charge|shake|heart-lost|hit-flash|stamp/.test(n || '')));
    assert.deepEqual(await moving(), []);
    await answerLast(page, 0);
    await page.getByTestId('battle-stamp-desperation').waitFor();
    assert.deepEqual(await moving(), []);
    await page.getByTestId('battle-last-word-aftermath').waitFor();
  }));

test('Next works during the attack, without waiting for its line', { timeout: 90000 }, () =>
  withPage('resume-wrong', PHONE, async (page) => {
    await page.getByTestId('battle-last-word-submit').waitFor({ timeout: 30000 });
    await page.waitForTimeout(600);
    await answerLast(page, 0);
    await page.getByTestId('battle-last-word-continue').click();
    const started = Date.now();
    await page.waitForFunction(() => window.calls.includes('continue'));
    assert.ok(Date.now() - started < 600, `${Date.now() - started} ms`);
  }, 'no-preference'));

for (const [scenario, after, ends] of [
  ['resume-ko', 'BRISK knocked you out.', true],
  ['resume-none', 'You’re still standing on half a heart, but you have no questions left. BRISK gets away.', true],
  ['resume-feather', 'You’re still standing on 2 hearts. BRISK has 2 HP. Finish it!', false]
]) {
  test(`${scenario}: no warning, and the result says exactly what happened`, { timeout: 90000 }, () =>
    withPage(scenario, PHONE, async (page) => {
      const last = page.getByTestId('battle-last-word');
      await page.getByTestId('battle-last-word-submit').waitFor({ timeout: 30000 });
      await page.waitForTimeout(600);
      await noWarning(page);
      await shoot(page, `${scenario}-ask`);
      await answerLast(page, 0);
      await last.getByText(after, { exact: true }).waitFor();
      await page.waitForTimeout(300);
      await shoot(page, `${scenario}-hit`);
      await page.getByTestId('battle-last-word-continue').click();
      if (ends) await page.getByTestId('battle-recap').waitFor({ timeout: 30000 });
      else await page.getByText('soft and quiet').waitFor({ timeout: 30000 });
      assert.equal((await seen(page)).includes('continue'), !ends);
      assert.equal(await page.getByTestId('battle-survivor').count(), 0);
    }));
}

test('time running out is a miss, and both meanings still show', { timeout: 90000 }, () =>
  withPage('resume-last-late', PHONE, async (page) => {
    await page.evaluate(() => 0);
    await page.getByTestId('battle-last-word').getByText('TOO SLOW!').waitFor({ timeout: 60000 });
    assert.equal(await page.getByTestId('battle-last-word-meaning').count(), 2);
    assert.deepEqual(await seen(page), ['start', 'last:open', 'last:-1']);
  }));

test('ticks can be changed, the button says what it means, and time running out keeps them', { timeout: 90000 }, async () => {
  await withPage('resume-wrong', PHONE, async (page) => {
    const submit = page.getByTestId('battle-last-word-submit');
    await submit.waitFor({ timeout: 30000 });
    await page.waitForTimeout(600);
    assert.equal(await submit.textContent(), 'Neither is correct');
    const second = page.getByRole('checkbox', { name: /CIRCUMLOCUTION/ });
    await second.click();
    assert.equal(await second.getAttribute('aria-checked'), 'true');
    assert.equal(await submit.textContent(), 'Done');
    await shoot(page, 'ticked-phone');
    await second.click();
    assert.equal(await submit.textContent(), 'Neither is correct');
    await submit.click();
    await page.getByTestId('battle-last-word').getByText('MISSED! DESPERATION ATTACK!').waitFor();
    assert.deepEqual(await seen(page), ['start', 'last:open', 'last:3']);
  });
  await withPage('resume-last-late', PHONE, async (page) => {
    const first = page.getByTestId('battle-last-word-pick-0');
    await first.waitFor({ timeout: 60000 });
    await page.waitForTimeout(450);
    await first.click();
    await page.getByText('RIGHT! YOU KNEW BOTH').waitFor();
    assert.deepEqual(await seen(page), ['start', 'last:open', 'last:1']);
  });
});

// Claims as long as the longest 1% of the stored ones. 'short': what a small
// phone's browser leaves between its bars.
for (const [size, viewport] of [['small', SMALL], ['phone', PHONE], ['short', { width: 320, height: 460 }]]) {
  test(`${size}: after a right COMBO, the meaning and Next are on screen`, { timeout: 90000 }, () =>
    withPage('combo', viewport, async (page) => {
      await page.getByTestId('battle-claim-0-true').waitFor({ timeout: 30000 });
      await page.waitForTimeout(400);
      for (const pick of ['0-true', '1-true', '2-false']) await page.getByTestId(`battle-claim-${pick}`).click();
      await page.getByTestId('battle-combo-strike').scrollIntoViewIfNeeded();
      await page.getByTestId('battle-combo-strike').click();
      await page.getByTestId('battle-next').waitFor({ timeout: 30000 });
      await page.waitForTimeout(700);
      await shoot(page, `combo-${size}`);
      assert.equal(await inView(page, 'battle-next'), true, 'Next needs no scrolling');
      assert.equal(await inView(page, 'battle-meaning'), true, 'nor does the meaning');
      // Really there, not under something else.
      const at = await page.getByTestId('battle-next').boundingBox();
      const top = await page.evaluate(
        ([x, y]) => document.elementFromPoint(x, y)?.closest('button')?.dataset.testid,
        [at.x + at.width / 2, at.y + at.height / 2]
      );
      assert.equal(top, 'battle-next');
    }));
}

test('a fast player: Next at once cuts the rest of the turn short', { timeout: 90000 }, () =>
  withPage('last-right', PHONE, async (page) => {
    await firstRight(page);
    const started = Date.now();
    await page.getByTestId('battle-next').waitFor();
    await page.waitForTimeout(260);
    await page.getByTestId('battle-next').click();
    await page.waitForFunction(() => window.calls.includes('continue'), null, { timeout: 30000 });
    assert.ok(Date.now() - started < 1500, `${Date.now() - started} ms`);
  }));

test('a meaning about to be asked waits, and the turn moves on by itself', { timeout: 90000 }, () =>
  withPage('later', PHONE, async (page) => {
    await firstRight(page);
    await page.getByTestId('battle-meaning-later').waitFor();
    assert.equal(await page.getByTestId('battle-meaning').count(), 0);
    await page.getByText('anchor').waitFor({ timeout: 30000 });
  }));

test('an older server: no meanings, no last word, and turns move on as before', { timeout: 90000 }, () =>
  withPage('oldserver', PHONE, async (page) => {
    await firstRight(page);
    await page.getByText('path', { exact: true }).waitFor({ timeout: 30000 });
    await page.waitForTimeout(400);
    await page.getByText('path', { exact: true }).click();
    await page.getByText('dusty').waitFor({ timeout: 30000 });
    await page.waitForTimeout(400);
    await page.getByTestId('battle-choice').first().click();
    await page.getByRole('button', { name: 'Done ▶' }).waitFor({ timeout: 30000 });
    assert.equal(await page.getByTestId('battle-meaning').count(), 0);
    assert.equal(await page.getByTestId('battle-recap').count(), 0);
    assert.deepEqual(await seen(page), ['start', 'answer:0:0', 'continue', 'answer:1:0', 'continue', 'answer:2:0']);
  }));
