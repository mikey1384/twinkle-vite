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

const config = window.__MC_TEST_CONFIG__;
window.__answerCalls = [];
window.__continueCalls = [];

const api = {
  start: async () => config.initial,
  answer: async (payload) => {
    window.__answerCalls.push(payload);
    return config.answerResponses.shift();
  },
  continueBattle: async (payload) => {
    window.__continueCalls.push(payload);
    const next = config.continueResponses.shift();
    if (next && next.__throwError) {
      throw new Error(next.__throwError);
    }
    return next;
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
      speed={config.speed || 40}
    />
  </Modal>
);
`;

const stubs = {
  '~/contexts': `
    const app = {
      requestHelpers: {
        loadWordBattleLog: async () => ({ wordId: 290, word: 'serve', sessions: [] })
      },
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
        name: 'manual-continue-fixture',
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

async function openPage(browser, config, viewport = { width: 1280, height: 900 }) {
  const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (route) =>
    route.request().url() === 'http://localhost:3000/'
      ? route.fulfill({
          contentType: 'text/html',
          body: `<style>${readFileSync(path.join(repo, 'src/styles.css'), 'utf8')}</style><div id="react-view"></div><div id="modal"></div>`
        })
      : route.abort()
  );
  await page.goto('http://localhost:3000/');
  await page.addScriptTag({ content: `window.__MC_TEST_CONFIG__ = ${JSON.stringify(config)};` });
  await page.addScriptTag({ content: await compile() });
  return { page, errors };
}

test(
  'wrong answers NEVER auto-skip (mid-battle + fatal KO), display Answer: FALSE + rationale, call continueBattle, and support Enter',
  { timeout: 120000 },
  async () => {
    const browser = await launchBrowser();
    try {
      const undigestInitial = {
        status: 'active',
        engine: 2,
        playId: 6226,
        wordId: 290,
        word: 'serve',
        wordLevel: 1,
        hearts: 2,
        servedAgoMs: 1,
        battle: {
          mhp: 4,
          mmax: 6,
          php: 4,
          pmax: 6,
          focus: 1,
          turn: 'monster',
          questionsLeft: 4,
          maxQuestions: 5,
          firstBattle: false,
          plain: false
        },
        question: {
          index: 1,
          type: 'truefalse',
          side: 'monster',
          attacker: { word: 'undigestibility', tier: 'escaped' },
          prompt: 'True or false about “undigestibility”?',
          claims: ['It is an adjective meaning difficult to digest.'],
          timeLimitMs: 16800,
          revealDelayMs: 0
        }
      };

      const nextQ = {
        index: 2,
        type: 'meaning',
        side: 'player',
        prompt: 'What does “serve” really mean?',
        choices: [
          'A short iron crowbar',
          'To provide food or help to someone',
          'A type of mountain breeze',
          'To fold paper into shapes'
        ],
        timeLimitMs: 14000,
        revealDelayMs: 0
      };

      const config = {
        initial: undigestInitial,
        answerResponses: [
          {
            status: 'active',
            engine: 2,
            playId: 6226,
            wordId: 290,
            word: 'serve',
            wordLevel: 1,
            hearts: 1,
            questionIndex: 2,
            awaitingContinue: true,
            question: null,
            battle: { ...undigestInitial.battle, php: 2, turn: 'player', questionsLeft: 3 },
            answered: {
              questionIndex: 1,
              correct: false,
              timedOut: false,
              answers: [false],
              rationale:
                '“undigestibility” (noun): The quality or state of being difficult or impossible to digest, especially in reference to food.'
            },
            events: [{ kind: 'hit', halfHearts: 2, softened: false }]
          },
          {
            status: 'lost',
            reason: 'ko',
            engine: 2,
            playId: 6226,
            wordId: 290,
            word: 'serve',
            wordLevel: 1,
            hearts: 0,
            won: false,
            battle: { ...undigestInitial.battle, php: 0, turn: null, questionsLeft: 2 },
            answered: {
              questionIndex: 2,
              correct: false,
              timedOut: false,
              correctIndex: 1,
              rationale: 'Serve means to provide food, assistance, or work for someone.'
            },
            events: [{ kind: 'hit', halfHearts: 2, softened: false }]
          }
        ],
        continueResponses: [
          {
            status: 'active',
            engine: 2,
            playId: 6226,
            wordId: 290,
            word: 'serve',
            wordLevel: 1,
            hearts: 1,
            questionIndex: 2,
            servedAgoMs: 0,
            battle: { ...undigestInitial.battle, php: 2, turn: 'player', questionsLeft: 3 },
            question: nextQ
          }
        ]
      };

      const { page, errors } = await openPage(browser, config, { width: 1280, height: 900 });
      await page.waitForSelector('[data-testid="battle-claim-0-true"]', { timeout: 10000 });
      await page.getByTestId('battle-claim-0-true').click();

      // Wait for manual Continue button to appear
      await page.waitForSelector('[data-testid="battle-wrong-continue"]', { timeout: 10000 });

      // Assert Answer: FALSE + definition fallback rationale + NO TIMER badge
      const verdictText = await page.getByTestId('battle-verdict').textContent();
      assert.match(verdictText || '', /Answer: FALSE\./, 'truefalse miss displays Answer: FALSE.');
      const rationaleText = await page.getByTestId('battle-rationale').textContent();
      assert.match(rationaleText || '', /\(noun\): The quality or state of being difficult or impossible to digest/);
      assert.equal(await page.locator('[data-testid="battle-review-no-timer"]').count(), 1);
      assert.equal(await page.locator('[data-testid="battle-wrong-challenge-hint"]').count(), 1);

      // Verify manualWrongContinue: true and deferNextQuestion: true were sent to API
      const answerCalls = await page.evaluate(() => window.__answerCalls);
      assert.equal(answerCalls.length, 1);
      assert.equal(answerCalls[0].manualWrongContinue, true);
      assert.equal(answerCalls[0].deferNextQuestion, true);

      // Wait 2.2 seconds and confirm it STILL has NOT auto-skipped or called continueBattle!
      await page.waitForTimeout(2200);
      assert.equal(
        await page.locator('[data-testid="battle-wrong-continue"]').count(),
        1,
        'wrong answer stays visible indefinitely without auto-skipping'
      );
      assert.equal(
        await page.evaluate(() => window.__continueCalls.length),
        0,
        'continueBattle is never called until learner acts'
      );

      // Advance via Enter keyboard shortcut
      await page.keyboard.press('Enter');
      await page.waitForSelector('[data-testid="battle-choice"]', { timeout: 10000 });
      const continueCalls = await page.evaluate(() => window.__continueCalls);
      assert.equal(continueCalls.length, 1, 'Enter triggers continueBattle once');
      assert.equal(continueCalls[0].playId, 6226);
      assert.equal(continueCalls[0].questionIndex, 2);

      // Pick wrong choice on Q2 (fatal KO) -> must ALSO hold manually before done!
      await page.getByTestId('battle-choice').nth(0).click();
      await page.waitForSelector('[data-testid="battle-wrong-continue"]', { timeout: 10000 });
      assert.match(
        (await page.getByTestId('battle-wrong-continue').textContent()) || '',
        /See result/,
        'fatal wrong answer shows See result → CTA'
      );
      assert.equal(
        await page.locator('[data-testid="battle-wrong-challenge"]').count(),
        1,
        'fatal wrong answer exposes Review & challenge button directly'
      );

      await page.waitForTimeout(1200);
      assert.equal(
        await page.locator('[data-testid="battle-done-review-btn"]').count(),
        0,
        'fatal wrong answer does not auto-advance to done screen'
      );

      await page.getByTestId('battle-wrong-continue').click();
      await page.waitForSelector('[data-testid="battle-done-review-btn"]', { timeout: 10000 });
      assert.deepEqual(errors, []);
      await page.close();

      // Mobile 390px layout check on undigestibility wrong-answer review
      const mobileConfig = {
        ...config,
        answerResponses: [config.answerResponses[0]],
        continueResponses: [config.continueResponses[0]]
      };
      const { page: pMob, errors: eMob } = await openPage(browser, mobileConfig, {
        width: 390,
        height: 844
      });
      await pMob.waitForSelector('[data-testid="battle-claim-0-true"]', { timeout: 10000 });
      await pMob.getByTestId('battle-claim-0-true').click();
      await pMob.waitForSelector('[data-testid="battle-wrong-continue"]', { timeout: 10000 });
      const metrics = await pMob.evaluate(() => {
        const btn = document.querySelector('[data-testid="battle-wrong-continue"]');
        return {
          overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
          btnHeight: btn ? btn.getBoundingClientRect().height : 0
        };
      });
      assert.equal(metrics.overflow, false, 'zero horizontal overflow on 390px phone');
      assert.ok(metrics.btnHeight >= 44, `Continue button height ${metrics.btnHeight}px >= 44px`);
      assert.deepEqual(eMob, []);
      await pMob.close();
    } finally {
      await browser.close();
    }
  }
);

test(
  'correct answer defers next question until tab is visible, recovers cleanly from auto-continue network hiccup, and anchors timer to wall clock',
  { timeout: 120000 },
  async () => {
    const browser = await launchBrowser();
    try {
      const q0 = {
        index: 0,
        type: 'meaning',
        side: 'player',
        prompt: 'What does “seer” really mean?',
        choices: ['A prophet or visionary', 'A heavy iron anchor', 'A winter gust', 'A flat river boat'],
        timeLimitMs: 15000,
        revealDelayMs: 0
      };
      const q1 = {
        index: 1,
        type: 'meaning',
        side: 'monster',
        attacker: { word: 'brisk', tier: 'seen' },
        prompt: 'What does “brisk” really mean?',
        choices: ['Quick and energetic', 'Damp and foggy', 'Quiet and sleepy', 'Bent and rusty'],
        timeLimitMs: 15000,
        revealDelayMs: 0
      };
      const q2 = {
        index: 2,
        type: 'meaning',
        side: 'player',
        prompt: 'Pick the meaning of “seer”.',
        choices: ['Someone said to foresee the future', 'A kitchen spoon', 'A stone bridge', 'A loud drum'],
        timeLimitMs: 15000,
        revealDelayMs: 0
      };
      const baseMeter = {
        mhp: 9,
        mmax: 9,
        php: 6,
        pmax: 6,
        focus: 0,
        turn: 'player',
        questionsLeft: 5,
        maxQuestions: 5,
        firstBattle: false,
        plain: false
      };
      const config = {
        initial: {
          status: 'active',
          engine: 2,
          playId: 6714,
          wordId: 901,
          word: 'seer',
          wordLevel: 4,
          hearts: 3,
          servedAgoMs: 1,
          battle: baseMeter,
          question: q0
        },
        answerResponses: [
          {
            status: 'active',
            engine: 2,
            playId: 6714,
            wordId: 901,
            word: 'seer',
            wordLevel: 4,
            hearts: 3,
            questionIndex: 1,
            awaitingContinue: true,
            question: null,
            battle: { ...baseMeter, mhp: 6, focus: 1, turn: 'monster', questionsLeft: 4 },
            answered: { questionIndex: 0, correct: true, timedOut: false, correctIndex: 0 },
            events: [{ kind: 'attack', damage: 3, crit: false, endure: false, focusBonus: 0 }]
          },
          {
            status: 'active',
            engine: 2,
            playId: 6714,
            wordId: 901,
            word: 'seer',
            wordLevel: 4,
            hearts: 3,
            questionIndex: 2,
            awaitingContinue: true,
            question: null,
            battle: { ...baseMeter, mhp: 6, focus: 2, turn: 'player', questionsLeft: 3 },
            answered: { questionIndex: 1, correct: true, timedOut: false, correctIndex: 0 },
            events: [{ kind: 'dodge' }]
          }
        ],
        continueResponses: [
          {
            status: 'active',
            engine: 2,
            playId: 6714,
            wordId: 901,
            word: 'seer',
            wordLevel: 4,
            hearts: 3,
            questionIndex: 1,
            servedAgoMs: 0,
            battle: { ...baseMeter, mhp: 6, focus: 1, turn: 'monster', questionsLeft: 4 },
            question: q1
          },
          { __throwError: 'transient_network_error' },
          {
            status: 'active',
            engine: 2,
            playId: 6714,
            wordId: 901,
            word: 'seer',
            wordLevel: 4,
            hearts: 3,
            questionIndex: 2,
            servedAgoMs: 9000,
            battle: { ...baseMeter, mhp: 6, focus: 2, turn: 'player', questionsLeft: 3 },
            question: q2
          }
        ]
      };

      const { page, errors } = await openPage(browser, config, { width: 1280, height: 900 });
      await page.waitForSelector('[data-testid="battle-choice"]', { timeout: 10000 });

      // Override document.hidden to simulate switching tabs during Turn 0 animations
      await page.evaluate(() => {
        window.__fakeHidden = false;
        Object.defineProperty(document, 'hidden', {
          configurable: true,
          get: () => window.__fakeHidden
        });
      });

      // Answer Q0 correctly, then immediately background the tab
      await page.getByTestId('battle-choice').nth(0).click();
      await page.evaluate(() => {
        window.__fakeHidden = true;
        document.dispatchEvent(new Event('visibilitychange'));
      });

      // Wait 600ms while hidden: continueBattle MUST NOT be called while tab is hidden
      await page.waitForTimeout(600);
      assert.equal(
        await page.evaluate(() => window.__continueCalls.length),
        0,
        'continueBattle is NEVER called while tab is hidden during Turn 0 animations'
      );

      // Return to the tab -> auto-continue fires and delivers Q1
      await page.evaluate(() => {
        window.__fakeHidden = false;
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await page.waitForFunction(
        () => document.body.textContent?.includes('What does “brisk” really mean?'),
        null,
        { timeout: 10000 }
      );
      assert.equal(
        await page.evaluate(() => window.__continueCalls.length),
        1,
        'auto-continue fires once tab becomes visible'
      );

      // Answer Q1 correctly -> first continueBattle throws transient error -> recoverable Continue UI
      await page.getByTestId('battle-choice').nth(0).click();
      await page.waitForSelector('[data-testid="battle-wrong-continue"]', { timeout: 10000 });
      assert.match(
        (await page.getByTestId('battle-review-no-timer').textContent()) || '',
        /NEXT TURN · NO TIMER/,
        'auto-continue error pill clarifies NEXT TURN · NO TIMER'
      );
      assert.equal(
        await page.locator('[data-testid="battle-wrong-challenge-hint"]').count(),
        0,
        'correct answer continue retry never shows wrong-answer challenge hint'
      );

      // Click Continue -> retries continueBattle and loads Q2 (with servedAgoMs: 9000 -> bar <= 50%)
      await page.getByTestId('battle-wrong-continue').click();
      await page.waitForFunction(
        () => document.body.textContent?.includes('Pick the meaning of “seer”.'),
        null,
        { timeout: 10000 }
      );
      await page.waitForSelector('[data-testid="battle-choice"]', { timeout: 10000 });
      const barWidthPct = await page.evaluate(() => {
        const fill = document.querySelector('[aria-hidden="true"] > div');
        if (!fill) return -1;
        const m = String(fill.getAttribute('style') || '').match(/width:\s*(\d+)%/);
        return m ? Number(m[1]) : -1;
      });
      assert.ok(
        barWidthPct >= 0 && barWidthPct <= 50,
        `wall-clock anchored timer reflects servedAgoMs (got ${barWidthPct}%, expected <= 50%)`
      );
      assert.deepEqual(errors, []);
      await page.close();

      // Post-continue wall-clock expiry: when servedAgoMs already exceeds timeLimitMs,
      // BattleScreen expires immediately and submits elapsedMs >= timeLimitMs (never
      // triggering false clientTimeBelowFloor anti-cheat flagging).
      const expiredConfig = {
        initial: {
          status: 'active',
          engine: 2,
          playId: 6715,
          wordId: 901,
          word: 'seer',
          wordLevel: 4,
          hearts: 3,
          servedAgoMs: 20000,
          battle: baseMeter,
          question: q2
        },
        answerResponses: [
          {
            status: 'lost',
            reason: 'ko',
            engine: 2,
            playId: 6715,
            wordId: 901,
            word: 'seer',
            wordLevel: 4,
            hearts: 0,
            won: false,
            battle: { ...baseMeter, php: 0, turn: null, questionsLeft: 0 },
            answered: {
              questionIndex: 2,
              correct: false,
              timedOut: true,
              correctIndex: 0,
              rationale: 'A seer is someone said to foresee the future.'
            },
            events: [{ kind: 'miss', timedOut: true }]
          }
        ],
        continueResponses: []
      };
      const { page: pExp, errors: eExp } = await openPage(browser, expiredConfig, {
        width: 1280,
        height: 900
      });
      await pExp.waitForSelector('[data-testid="battle-wrong-continue"]', { timeout: 10000 });
      const expCalls = await pExp.evaluate(() => window.__answerCalls);
      assert.equal(expCalls.length, 1, 'wall-clock expired question auto-submits once');
      assert.equal(expCalls[0].answer, -1, 'submits timeout sentinel');
      assert.ok(
        expCalls[0].elapsedMs >= q2.timeLimitMs,
        `expired local timeout sends elapsedMs >= timeLimitMs (got ${expCalls[0].elapsedMs})`
      );
      assert.match(
        (await pExp.getByTestId('battle-review-no-timer').textContent()) || '',
        /REVIEW ANSWER · NO TIMER/,
        'timeout review pill clearly reads REVIEW ANSWER · NO TIMER'
      );
      assert.deepEqual(eExp, []);
      await pExp.close();
    } finally {
      await browser.close();
    }
  }
);
