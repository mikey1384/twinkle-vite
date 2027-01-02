import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const { chromium } = require('/Users/mikey/.npm-packages/lib/node_modules/playwright');
const repo = fileURLToPath(new URL('..', import.meta.url));
const vocab = 'src/containers/Chat/Body/Collect/Vocabulary';

async function launchBrowser() {
  try {
    return await chromium.launch();
  } catch {
    return await chromium.launch({ channel: 'chrome' });
  }
}

const fixture = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import Modal from '~/components/Modal';
import BattleScreen from './${vocab}/WordBattle/BattleScreen';

const config = window.__COMBO_TEST_CONFIG__;
window.__submittedAnswers = [];

const api = {
  start: async () => config.initial,
  answer: async (payload) => {
    window.__submittedAnswers.push(payload);
    if (config.answerDelayMs) {
      await new Promise((r) => setTimeout(r, config.answerDelayMs));
    }
    return config.buildAnswerResponse(payload);
  },
  loadAudio: async () => new Blob()
};

createRoot(document.getElementById('react-view')).render(
  <Modal
    modalKey="WordBattle"
    isOpen
    size="md"
    hasHeader={false}
    bodyPadding={0}
    closeOnBackdropClick={false}
    showCloseButton={false}
    onClose={() => {}}
  >
    <BattleScreen
      initial={config.initial}
      api={api}
      onClose={() => {}}
      onFinished={(state) => {
        window.__finishedState = state;
      }}
      speed={60}
    />
  </Modal>
);
`;

const stubs = {
  '~/contexts': `
    const app = {
      requestHelpers: {},
      user: { state: { myState: {} }, actions: { onSetUserState: () => {} } }
    };
    export const useAppContext = (select) => select(app);
    export const useKeyContext = (select) => select({ myState: { userId: 5 }, theme: {} });
    export const useChatContext = (select) => select({ state: {}, actions: {} });
    export const useNotiContext = (select) => select({ state: {}, actions: {} });
    export const useViewContext = (select) => select({ state: {}, actions: {} });
    export const useContentContext = (select) => select({ state: {}, actions: {} });
    export const useProfileContext = (select) => select({ state: {}, actions: {} });
    export const useHomeContext = (select) => select({ state: {}, actions: {} });
    export const useExploreContext = (select) => select({ state: {}, actions: {} });
    export const useInputContext = (select) => select({ state: {}, actions: {} });
    export const useMissionContext = (select) => select({ state: {}, actions: {} });
    export const useBuildContext = (select) => select({ state: {}, actions: {} });
  `,
  'react-sanitized-html': 'export default function SanitizedHTML() { return null; }',
  'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url': 'export default "";'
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
    loader: {
      '.ttf': 'dataurl',
      '.png': 'dataurl',
      '.svg': 'dataurl',
      '.webp': 'dataurl',
      '.gif': 'dataurl',
      '.jpg': 'dataurl',
      '.jpeg': 'dataurl',
      '.mp3': 'dataurl',
      '.wav': 'dataurl'
    },
    define: { 'import.meta.env': '{}', 'process.env.NODE_ENV': '"development"' },
    plugins: [
      {
        name: 'combo-toggle-fixture',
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

function makeComboInitial({ timeLimitMs = 25000 } = {}) {
  return {
    status: 'active',
    engine: 2,
    playId: 901,
    wordId: 1234,
    word: 'resilient',
    wordLevel: 3,
    hearts: 2,
    servedAgoMs: 1,
    battle: {
      mhp: 8,
      mmax: 8,
      php: 6,
      pmax: 6,
      focus: 1,
      turn: 'player',
      questionsLeft: 4,
      maxQuestions: 5,
      firstBattle: false,
      plain: false
    },
    question: {
      index: 0,
      type: 'truefalse',
      side: 'player',
      prompt: 'True or false about “resilient”?',
      claims: [
        'It can describe someone who bounces back after a setback.',
        'It means easily shattered at the lightest tap.',
        'A flexible material that springs back into shape is resilient.'
      ],
      timeLimitMs,
      revealDelayMs: 0
    }
  };
}

async function openBattlePage(browser, configScript, viewport = { width: 900, height: 860 }) {
  const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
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
  await page.addScriptTag({ content: configScript });
  await page.addScriptTag({ content: await compile() });
  await page.waitForSelector('[data-testid="battle-combo-strike"]', { timeout: 10000 });
  return { page, errors };
}

test(
  'COMBO true/false allows free toggling across all 3 statements and submits once via STRIKE',
  { timeout: 120000 },
  async () => {
    const browser = await launchBrowser();
    try {
      const initial = makeComboInitial({ timeLimitMs: 25000 });
      const configScript = `
        window.__COMBO_TEST_CONFIG__ = {
          initial: ${JSON.stringify(initial)},
          answerDelayMs: 120,
          buildAnswerResponse: (payload) => {
            const answers = [true, false, true];
            const correct = Array.isArray(payload.answer) &&
              payload.answer.length === 3 &&
              payload.answer.every((v, i) => v === answers[i]);
            return {
              status: 'won',
              engine: 2,
              playId: 901,
              wordId: 1234,
              word: 'resilient',
              wordLevel: 3,
              hearts: 2,
              won: true,
              battle: { ...${JSON.stringify(initial.battle)}, mhp: 0 },
              answered: {
                questionIndex: 0,
                correct,
                timedOut: false,
                answers
              },
              events: correct
                ? [{ kind: 'attack', damage: 8, crit: false, endure: false, focusBonus: 0 }]
                : [{ kind: 'miss', timedOut: false }]
            };
          }
        };
      `;
      const { page, errors } = await openBattlePage(browser, configScript);

      const strikeBtn = page.getByTestId('battle-combo-strike');
      assert.equal(await strikeBtn.isDisabled(), true, 'STRIKE disabled before picking all 3');

      // Pick row 0 FALSE, then freely toggle it to TRUE
      await page.getByTestId('battle-claim-0-false').click();
      assert.equal(await page.getByTestId('battle-claim-0-false').getAttribute('aria-pressed'), 'true');
      assert.equal(await page.getByTestId('battle-claim-0-true').isDisabled(), false, 'opposite option stays enabled');
      await page.getByTestId('battle-claim-0-true').click();
      assert.equal(await page.getByTestId('battle-claim-0-true').getAttribute('aria-pressed'), 'true');
      assert.equal(await page.getByTestId('battle-claim-0-false').getAttribute('aria-pressed'), 'false');

      // Pick row 1 TRUE, row 2 FALSE -> all 3 picked, MUST NOT auto-submit!
      await page.getByTestId('battle-claim-1-true').click();
      assert.equal(await strikeBtn.isDisabled(), true, 'STRIKE stays disabled with 2/3 picked');
      await page.getByTestId('battle-claim-2-false').click();
      await page.waitForTimeout(150);

      assert.equal(
        await page.evaluate(() => window.__submittedAnswers.length),
        0,
        '3rd pick must NOT auto-submit'
      );
      assert.equal(await strikeBtn.isDisabled(), false, 'STRIKE enabled once all 3 are picked');

      // Freely revise rows 1 and 2 AFTER all 3 are picked
      await page.getByTestId('battle-claim-1-false').click();
      await page.getByTestId('battle-claim-2-true').click();
      assert.equal(await page.getByTestId('battle-claim-1-false').getAttribute('aria-pressed'), 'true');
      assert.equal(await page.getByTestId('battle-claim-2-true').getAttribute('aria-pressed'), 'true');
      assert.equal(await strikeBtn.isDisabled(), false, 'STRIKE stays enabled after toggling');

      // Rapid double-click on STRIKE must submit exactly once
      await page.evaluate(() => {
        const el = document.querySelector('[data-testid="battle-combo-strike"]');
        el.click();
        el.click();
      });

      // Buttons must lock immediately after submission
      await page.waitForFunction(
        () => document.querySelector('[data-testid="battle-combo-strike"]')?.disabled === true,
        null,
        { timeout: 5000 }
      );
      assert.equal(
        await page.getByTestId('battle-claim-0-false').isDisabled(),
        true,
        'TRUE/FALSE buttons lock after STRIKE'
      );

      await page.waitForFunction(() => window.__submittedAnswers.length > 0, null, { timeout: 5000 });
      await page.waitForTimeout(200);
      const submitted = await page.evaluate(() => window.__submittedAnswers);
      assert.equal(submitted.length, 1, 'STRIKE double-click only submits once');
      assert.deepEqual(submitted[0].answer, [true, false, true], 'submits final toggled picks');
      assert.equal(
        await page.locator('[data-testid="battle-combo-strike"]').count(),
        0,
        'STRIKE footer hides once reveal arrives'
      );
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  }
);

test(
  'COMBO timer expiry handles partial picks cleanly and respects server in-time grading for complete picks',
  { timeout: 120000 },
  async () => {
    const browser = await launchBrowser();
    try {
      // Case 1: partial picks [true, null, null] on timeout -> shows missed claim reason for unpicked claim,
      // tapping over a disabled TRUE/FALSE button during reveal hold dismisses the hold early,
      // and the next COMBO turn resets claimPicks & STRIKE cleanly.
      const initialPartial = makeComboInitial({ timeLimitMs: 3000 });
      const nextQuestion = {
        ...initialPartial.question,
        index: 1,
        prompt: 'True or false about “resilient” (round 2)?',
        timeLimitMs: 25000
      };
      const partialScript = `
        window.__COMBO_TEST_CONFIG__ = {
          initial: ${JSON.stringify(initialPartial)},
          buildAnswerResponse: () => ({
            status: 'active',
            engine: 2,
            playId: 901,
            wordId: 1234,
            word: 'resilient',
            wordLevel: 3,
            hearts: 1,
            battle: { ...${JSON.stringify(initialPartial.battle)}, php: 4 },
            question: ${JSON.stringify(nextQuestion)},
            answered: {
              questionIndex: 0,
              correct: false,
              timedOut: true,
              answers: [true, false, true],
              claimReasons: [
                'Resilient means bouncing back.',
                'Fragile shatters easily, not resilient.',
                'Elastic or resilient materials spring back.'
              ],
              revealHoldMs: 30000
            },
            events: [{ kind: 'miss', timedOut: true }]
          })
        };
      `;
      const { page: p1, errors: e1 } = await openBattlePage(browser, partialScript);
      await p1.getByTestId('battle-claim-0-true').click();
      await p1.waitForFunction(() => window.__submittedAnswers.length === 1, null, { timeout: 8000 });
      const partialSub = await p1.evaluate(() => window.__submittedAnswers[0]);
      assert.deepEqual(partialSub.answer, [true, null, null], 'timeout preserves partial selection');
      const reasonText = await p1.getByTestId('battle-claim-reason').first().textContent();
      assert.match(reasonText || '', /Fragile shatters easily/, 'shows reason for unpicked claim, not picked right claim');
      assert.equal(await p1.getByTestId('battle-claim-0-false').isDisabled(), true, 'locks toggles on timeout');
      assert.equal(
        await p1.locator('[data-testid="battle-combo-strike"]').count(),
        0,
        'footer hidden during reveal'
      );
      // Wrong answers NEVER auto-dismiss or dismiss on accidental tap over disabled toggles;
      // the learner explicitly clicks Continue → to move to round 2.
      await p1.waitForSelector('[data-testid="battle-wrong-continue"]', { timeout: 5000 });
      const disabledBox = await p1.getByTestId('battle-claim-0-false').boundingBox();
      assert.ok(disabledBox, 'disabled toggle button has bounding box');
      await p1.mouse.click(disabledBox.x + disabledBox.width / 2, disabledBox.y + disabledBox.height / 2);
      await p1.waitForTimeout(300);
      assert.equal(
        await p1.locator('[data-testid="battle-wrong-continue"]').count(),
        1,
        'accidental tap on disabled toggle does not dismiss wrong-answer review'
      );
      await p1.getByTestId('battle-wrong-continue').click();
      // Wait for round 2 question to appear and verify claimPicks + STRIKE reset cleanly
      await p1.waitForSelector('[data-testid="battle-combo-strike"]', { timeout: 5000 });
      assert.equal(
        await p1.getByTestId('battle-combo-strike').isDisabled(),
        true,
        'round 2 STRIKE resets to disabled'
      );
      assert.equal(
        await p1.getByTestId('battle-claim-0-true').getAttribute('aria-pressed'),
        'false',
        'round 2 resets previous claim picks'
      );
      assert.deepEqual(e1, []);
      await p1.close();

      // Case 2: all 3 picked (2/3 glancing miss) when local timer hits 0, server returns timedOut: false
      // -> must NOT show contradictory "Time's up" banner.
      const initialGlancing = makeComboInitial({ timeLimitMs: 3000 });
      const glancingScript = `
        window.__COMBO_TEST_CONFIG__ = {
          initial: ${JSON.stringify(initialGlancing)},
          buildAnswerResponse: () => ({
            status: 'active',
            engine: 2,
            playId: 901,
            wordId: 1234,
            word: 'resilient',
            wordLevel: 3,
            hearts: 2,
            battle: { ...${JSON.stringify(initialGlancing.battle)}, mhp: 6 },
            answered: {
              questionIndex: 0,
              correct: false,
              timedOut: false,
              answers: [true, false, true],
              claimReasons: [
                'Resilient means bouncing back.',
                'Fragile shatters easily, not resilient.',
                'Elastic or resilient materials spring back.'
              ],
              revealHoldMs: 5000
            },
            events: [{ kind: 'glancing', damage: 2, endure: false }]
          })
        };
      `;
      const { page: p2, errors: e2 } = await openBattlePage(browser, glancingScript);
      await p2.getByTestId('battle-claim-0-true').click();
      await p2.getByTestId('battle-claim-1-false').click();
      await p2.getByTestId('battle-claim-2-false').click();
      await p2.waitForFunction(() => window.__submittedAnswers.length === 1, null, { timeout: 8000 });
      const glancingSub = await p2.evaluate(() => window.__submittedAnswers[0]);
      assert.deepEqual(glancingSub.answer, [true, false, false], 'timeout preserves all 3 picks cleanly');
      await p2.waitForSelector('[data-testid="battle-claim-reason"]', { timeout: 5000 });
      const bodyText = await p2.textContent('[data-phase]');
      assert.doesNotMatch(bodyText || '', /Time's up/, 'in-time complete picks must not show contradictory Time\'s up');
      assert.deepEqual(e2, []);
      await p2.close();
    } finally {
      await browser.close();
    }
  }
);

test(
  '1-claim monster DEFEND keeps snappy 1-tap submit; mobile 390px enforces >=44px targets & zero overflow; keyboard works',
  { timeout: 120000 },
  async () => {
    const browser = await launchBrowser();
    try {
      // 1-claim monster defend turn
      const defendInitial = {
        ...makeComboInitial({ timeLimitMs: 15000 }),
        question: {
          index: 1,
          type: 'truefalse',
          side: 'monster',
          attacker: { word: 'brisk', tier: 'common' },
          prompt: 'True or false about “brisk”?',
          claims: ['It means quick and energetic.'],
          timeLimitMs: 15000,
          revealDelayMs: 0
        }
      };
      const defendScript = `
        window.__COMBO_TEST_CONFIG__ = {
          initial: ${JSON.stringify(defendInitial)},
          buildAnswerResponse: () => ({
            status: 'won',
            engine: 2,
            playId: 901,
            wordId: 1234,
            word: 'resilient',
            wordLevel: 3,
            hearts: 2,
            won: true,
            battle: { ...${JSON.stringify(defendInitial.battle)}, mhp: 0 },
            answered: { questionIndex: 1, correct: true, timedOut: false, answers: [true] },
            events: [{ kind: 'dodge' }]
          })
        };
      `;
      const pDef = await browser.newPage({ viewport: { width: 900, height: 860 }, reducedMotion: 'reduce' });
      await pDef.route('**/*', (route) =>
        route.request().url() === 'http://localhost:3000/'
          ? route.fulfill({
              contentType: 'text/html',
              body: `<style>${readFileSync(path.join(repo, 'src/styles.css'), 'utf8')}</style><div id="react-view"></div><div id="modal"></div>`
            })
          : route.abort()
      );
      await pDef.goto('http://localhost:3000/');
      await pDef.addScriptTag({ content: defendScript });
      await pDef.addScriptTag({ content: await compile() });
      await pDef.waitForSelector('[data-testid="battle-claim-0-true"]', { timeout: 10000 });
      assert.equal(
        await pDef.locator('[data-testid="battle-combo-strike"]').count(),
        0,
        '1-claim defend omits STRIKE footer'
      );
      await pDef.getByTestId('battle-claim-0-true').click();
      await pDef.waitForFunction(() => window.__submittedAnswers.length === 1, null, { timeout: 5000 });
      assert.deepEqual(
        await pDef.evaluate(() => window.__submittedAnswers[0].answer),
        [true],
        '1-claim defend submits on single tap'
      );
      await pDef.close();

      // Mobile 390x844 layout + keyboard toggle/submit check
      const mobileInitial = makeComboInitial({ timeLimitMs: 25000 });
      const mobileScript = `
        window.__COMBO_TEST_CONFIG__ = {
          initial: ${JSON.stringify(mobileInitial)},
          buildAnswerResponse: () => ({
            status: 'won',
            engine: 2,
            playId: 901,
            wordId: 1234,
            word: 'resilient',
            wordLevel: 3,
            hearts: 2,
            won: true,
            battle: { ...${JSON.stringify(mobileInitial.battle)}, mhp: 0 },
            answered: { questionIndex: 0, correct: true, timedOut: false, answers: [true, false, true] },
            events: [{ kind: 'attack', damage: 8, crit: false, endure: false, focusBonus: 0 }]
          })
        };
      `;
      const { page: pMob, errors: eMob } = await openBattlePage(browser, mobileScript, {
        width: 390,
        height: 844
      });
      await pMob.getByTestId('battle-claim-0-true').focus();
      await pMob.keyboard.press('Enter');
      await pMob.getByTestId('battle-claim-1-false').focus();
      await pMob.keyboard.press('Space');
      await pMob.getByTestId('battle-claim-2-true').focus();
      await pMob.keyboard.press('Enter');

      const layout = await pMob.evaluate(() => {
        const strike = document.querySelector('[data-testid="battle-combo-strike"]');
        const tf = document.querySelector('[data-testid="battle-claim-0-true"]');
        return {
          overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
          strikeH: strike ? strike.getBoundingClientRect().height : 0,
          tfH: tf ? tf.getBoundingClientRect().height : 0
        };
      });
      assert.equal(layout.overflow, false, 'zero horizontal overflow at 390px');
      assert.ok(layout.strikeH >= 44, `STRIKE height ${layout.strikeH}px >= 44px`);
      assert.ok(layout.tfH >= 44, `TRUE/FALSE height ${layout.tfH}px >= 44px`);

      await pMob.getByTestId('battle-combo-strike').focus();
      await pMob.keyboard.press('Enter');
      await pMob.waitForFunction(() => window.__submittedAnswers.length === 1, null, { timeout: 5000 });
      assert.deepEqual(
        await pMob.evaluate(() => window.__submittedAnswers[0].answer),
        [true, false, true],
        'keyboard flow submits all 3 picks'
      );
      assert.deepEqual(eMob, []);
      await pMob.close();
    } finally {
      await browser.close();
    }
  }
);
