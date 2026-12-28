import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const { chromium } = require('/Users/mikey/.npm-packages/lib/node_modules/playwright');
const repo = fileURLToPath(new URL('..', import.meta.url));
const artifacts = process.env.KEEPS_WORDS_ARTIFACTS;

// The real panel over a scripted server: window.page is what a load answers,
// window.submit/recover/simplify what those requests do.
const contexts = `
const helpers={
 getDailyQuestion:async()=>window.page,
 getDailyTrainingQuestion:async()=>window.page,
 getDailyFreePage:async()=>window.page,
 getDailyQuestionGenerationStatus:async()=>null,
 submitDailyQuestionResponse:async args=>{window.sent.push(args);return window.submit(args);},
 submitDailyPicture:async args=>{window.sent.push(args);return window.submit(args);},
 recoverDailyQuestionSubmission:async()=>window.recover(),
 simplifyDailyQuestion:async()=>window.simplify(),
 purchaseDailyQuestionRepair:async()=>({}),
 generateDailyPicture:async()=>({}),loadDailyPicture:async()=>({})
};
const state={requestHelpers:helpers,user:{actions:{onSetUserState(){}}},actions:{onApplyTodayStatsProgress(){}},myState:{userId:5,twinkleCoins:0}};
export const useAppContext=select=>select(state);
export const useKeyContext=useAppContext;
export const useNotiContext=useAppContext;
`;
const fixture = `
import React from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {library} from '@fortawesome/fontawesome-svg-core';
import {faCopy,faCheck,faArrowRight,faArrowLeft,faClock,faPencilAlt,faSignOutAlt,faChild,faUndo,faFire,faSpinner,faWrench} from '@fortawesome/pro-solid-svg-icons';
import Panel from './src/components/Modals/DailyQuestionModal/DailyQuestionPanel';
library.add(faCopy,faCheck,faArrowRight,faArrowLeft,faClock,faPencilAlt,faSignOutAlt,faChild,faUndo,faFire,faSpinner,faWrench);
window.sent=[];
window.simplify=()=>{throw new Error('down')};
window.recover=()=>({status:'processing'});
window.submit=()=>{throw Object.assign(new Error('down'),{status:500})};
let root,revision=0;
window.mount=(props)=>{root=root||createRoot(document.getElementById('root'));root.render(<MemoryRouter><Panel key={++revision} onClose={()=>{}} onChangeFreeKind={()=>{window.toPicker=true}} {...props}/></MemoryRouter>);};
window.leave=()=>root.render(null);
`;
let script;
async function compile() {
  if (script) return script;
  const stubs = {
    '~/contexts': contexts,
    '~/constants/sockets/api': 'export const socket={on(){},off(){},emit(){}};',
    '~/helpers/websiteAgentScreenState': 'export const useAgentScreenState=()=>{};',
    '~/components/LumineRescueEntry': 'export default ()=>null;',
    '~/components/AiImageEstimate': 'export default ()=>null;',
    '~/components/ErrorBoundary': 'export default ({children})=>children;',
    '~/components/AIDisabledNotice': 'export default ()=>null;',
    './GradingResult': 'export default ()=>"RESULT";'
  };
  const result = await build({
    stdin: { contents: fixture, resolveDir: repo, loader: 'tsx' },
    bundle: true, write: false, format: 'iife', platform: 'browser',
    alias: { '~': path.join(repo, 'src'), 'react-sanitized-html': path.join(repo, 'src/shims/react-sanitized-html.tsx') },
    loader: { '.png': 'dataurl', '.webp': 'dataurl', '.gif': 'dataurl', '.svg': 'dataurl', '.jpg': 'dataurl' },
    define: { 'import.meta.env': '{}', 'process.env.NODE_ENV': '"development"' },
    plugins: [{ name: 'local-services', setup(builder) {
      builder.onResolve({ filter: /.*/ }, ({ path }) => stubs[path] ? { path, namespace: 'fixture' } : undefined);
      builder.onLoad({ filter: /.*/, namespace: 'fixture' }, ({ path }) => ({ contents: stubs[path], loader: 'jsx', resolveDir: repo }));
    } }]
  });
  script = result.outputFiles[0].text;
  return script;
}
const html = `<style>*{box-sizing:border-box}html{font-size:10px;--px:1px}body{margin:0;font-family:Arial;background:#f6f1e8;color:#2f2a24}#root{max-width:820px;margin:1rem auto;background:#fffdf8;border-radius:16px}button{font-family:inherit}</style><div id="root"></div>`;
const blank = (id) => ({ questionId: id, question: 'Free Page: anything', freeKind: 'blank', isKeywordDay: true, topic: '', currentStreak: 0 });
const classic = { questionId: 7, question: 'What would you change about your week?', currentStreak: 5, streakCountedToday: true };
const answer = 'I would start my homework earlier because the evenings feel too short now.';

test('Daily Reflection keeps what a member wrote', { timeout: 60000 }, async (t) => {
  const bundle = await compile();
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
  await context.route('**/*', (route) => route.request().url().startsWith('http://localhost:3000/')
    ? route.fulfill({ contentType: 'text/html', body: html })
    : route.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript({ content: `window.addEventListener('DOMContentLoaded',()=>{${bundle}\n});` });
  const open = async (data, props, reload = true) => {
    if (reload) await page.goto('http://localhost:3000/daily-reflection');
    await page.evaluate(([d, p]) => { window.page = d; window.mount(p); }, [data, props]);
  };
  const shot = async (name) => {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} fits a phone`);
    if (!artifacts) return;
    mkdirSync(artifacts, { recursive: true });
    for (const width of [390, 820, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      await page.screenshot({ path: path.join(artifacts, `${name}-${width}.png`), fullPage: true });
    }
    await page.setViewportSize({ width: 390, height: 844 });
  };
  const free = { mode: 'free', freeKind: 'blank' };
  const words = page.getByPlaceholder(/Write a little or a lot|Just start typing/);
  const start = page.getByRole('button', { name: 'Start writing' });

  // a Free Page: leaving at once, refreshing, and a new day all keep the words
  await open(blank(1), free);
  await start.click();
  await words.pressSequentially('half a story');
  await page.evaluate(() => window.leave());
  await open(blank(1), free, false);
  await page.getByText('Your words are still here.').waitFor();
  await start.click();
  assert.equal(await words.inputValue(), 'half a story');
  await page.waitForFunction(() => document.activeElement?.selectionStart === 12);
  await words.pressSequentially(' more');
  await open(blank(2), free);
  await start.click();
  assert.equal(await words.inputValue(), 'half a story more', 'moved to the new day');
  await words.fill('');
  await open(blank(2), free);
  await start.click();
  assert.equal(await words.inputValue(), '', 'erased on purpose stays erased');

  // a Free Page sent after the day changed
  await words.pressSequentially('sent too late');
  await page.evaluate(() => { window.submit = () => { throw Object.assign(new Error('old'), { status: 400, code: 'daily_question_expired' }); }; });
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByText("Your words will move to today's page.", { exact: false }).waitFor();
  await page.evaluate((d) => { window.page = d; }, blank(3));
  await page.getByRole('button', { name: "Open today's page" }).click();
  await start.click();
  assert.equal(await words.inputValue(), 'sent too late');

  // Classic sent after the day changed: the words stay in view, to copy
  await open(classic, { mode: 'classic' });
  await page.getByText('x5 XP today').waitFor();
  await page.getByRole('button', { name: 'Make it easier to understand' }).click();
  await page.getByRole('button', { name: 'That didn’t work. Try again' }).waitFor();
  assert.equal(await page.getByText('Show the original question').count(), 0);
  await start.click();
  await words.pressSequentially(answer);
  await page.evaluate(() => { window.submit = () => { throw Object.assign(new Error('old'), { status: 400, code: 'daily_question_expired' }); }; });
  await page.getByText('A new day started while you were writing', { exact: false }).waitFor({ timeout: 15000 });
  await page.getByText(answer, { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Copy' }).click();
  await page.getByText('Copied').waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), answer);
  await shot('expired');
  await page.evaluate((d) => { window.page = d; }, { ...classic, questionId: 8 });
  await page.getByRole('button', { name: "Open today's question" }).click();
  await start.click();
  assert.equal(await words.inputValue(), '', 'today starts empty');

  // grading that outlasts the checks keeps the same submission to check again
  await page.clock.install();
  await open(classic, { mode: 'classic' });
  await start.click();
  await words.pressSequentially(answer);
  await page.clock.runFor(11000);
  for (let i = 0; i < 40; i++) await page.clock.runFor(2100);
  await page.getByText('This is taking longer than usual.', { exact: false }).waitFor();
  await page.getByText(answer, { exact: true }).waitFor();
  await shot('still-reading');
  await page.evaluate(() => { window.recover = () => ({ status: 'completed', submitResult: { isThoughtful: true, grade: 'Pass', responseId: 9 } }); });
  // the day may change meanwhile: it asks about the answer that was sent
  await page.evaluate((d) => { window.page = d; }, { ...classic, questionId: 8 });
  await page.getByRole('button', { name: 'Check again' }).click();
  await page.clock.runFor(1500);
  await page.getByText('RESULT').waitFor();

  // refused: the words are still on the page when they try again
  await open(classic, { mode: 'classic' });
  await start.click();
  await words.pressSequentially(answer);
  await page.evaluate(() => { window.submit = () => { throw Object.assign(new Error('Too many tries.'), { status: 429 }); }; });
  await page.clock.runFor(11000);
  await page.getByText('Too many tries.').waitFor();
  await page.getByRole('button', { name: 'Try again' }).click();
  await page.getByText('Your words are still here.').waitFor();

  // closed for today, then a new day: shown to take along, then today's page
  await open({ ...classic, blockedUntilTomorrow: true }, { mode: 'classic' });
  await page.getByText('so your answer was not sent', { exact: false }).waitFor();
  await page.getByText(answer, { exact: true }).waitFor();
  assert.equal(await page.getByRole('button', { name: /Try again|Open today/ }).count(), 0);
  await open({ ...classic, questionId: 8 }, { mode: 'classic' });
  await page.getByText('These are your words from an earlier page.', { exact: false }).waitFor();
  await page.getByText(answer, { exact: true }).waitFor();
  await page.getByRole('button', { name: "Open today's question" }).click();
  await start.waitFor();
  await open({ ...classic, questionId: 8 }, { mode: 'classic' });
  await start.waitFor();

  // closed before today's Training question was written
  await open({ needsAxis: true, blockedUntilTomorrow: true }, { mode: 'training', trainingAxis: 'thinker' });
  await page.getByText('This page opens again tomorrow').waitFor();

  // flagged earlier today: said before writing, and there is nothing to start
  await open({ ...classic, blockedUntilTomorrow: true }, { mode: 'classic' });
  await page.getByText('This page opens again tomorrow').waitFor();
  assert.equal(await start.count(), 0);
  await shot('blocked');
  assert.deepEqual(errors, []);
});
