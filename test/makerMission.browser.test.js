import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const { chromium } = require('/Users/mikey/.npm-packages/lib/node_modules/playwright');
const repo = path.resolve(import.meta.dirname, '..');
const fixture = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import MemberMission from './src/containers/MissionPage/Main/MissionModule/MemberMission';
import helpers from './src/contexts/requestHelpers/mission';
import { faCircle } from '@fortawesome/pro-regular-svg-icons/faCircle';
import { library } from '@fortawesome/fontawesome-svg-core';
${['CheckCircle', 'Lock', 'ChevronUp', 'ChevronDown', 'ArrowRight', 'Check']
  .map((name) => 'import { fa' + name + " } from '@fortawesome/pro-solid-svg-icons/fa" + name + "'; library.add(fa" + name + ');')
  .join('\n')}
library.add(faCircle);
window.helpers = {
  ...helpers({auth:()=>({}),handleError:error=>Promise.reject(error)}),
  loadMyBuilds:async()=>({builds:[
    {id:1,title:'My draft',isPublic:1},
    {id:2,title:'Star Garden',isPublic:1,publishedArtifactVersionId:12}
  ]})
};
createRoot(document.getElementById('root')).render(
  <MemoryRouter><MemberMission mission={{id:1,missionType:'lumine'}}/></MemoryRouter>
);
`;

const stubs = {
  '~/contexts': `
    export const useKeyContext=f=>f({myState:{userId:7}});
    export const useAppContext=f=>f({requestHelpers:window.helpers,user:{actions:{onSetUserState:({newState})=>Object.assign(window.user??={},newState)}}});
    export const useViewContext=f=>f({state:{pageVisible:true}});
    export const useMissionContext=f=>f({state:{myAttempts:{},missionObj:{}},actions:{}});
  `,
  './axiosInstance': `
    async function request(url,body){
      const response = await fetch(url,body?{method:'POST',body:JSON.stringify(body)}:{});
      const data = await response.json();
      if(!response.ok) throw new Error(data.error);
      return {data};
    }
    export default {get:url=>request(url),post:request};
  `,
  '~/constants/URL': "export default '';",
  '~/helpers/analytics': 'export function trackEvent(){}',
  '~/constants/systemPrompt': 'export function emitPromptStudioCloneConfirmed(){} export function emitSystemPromptTopicUpdated(){}',
  '~/components/ErrorBoundary': 'export default ({children})=>children;',
  '~/helpers/stringHelpers': "export const addCommasToNumber=n=>n.toLocaleString('en-US');",
  '~/constants/defaultValues': 'export const DEFAULT_PROFILE_THEME="logoBlue"; export const returnMissionThumb=()=>"";',
  './BasicsPage': 'export default null;',
  './ExploreChapter': 'export default null;',
  './KarmaStep': 'export default null; export const KARMA_STEPS=[];'
};

test('maker mission from app choice through publishing, feedback and collection', async () => {
  const bundle = await build({
    stdin: { contents: fixture, resolveDir: repo, loader: 'jsx' },
    alias: { '~': path.join(repo, 'src') },
    plugins: [
      {
        name: 'mission-context',
        setup(b) {
          b.onResolve({ filter: /.*/ }, ({ path }) => (Object.hasOwn(stubs, path) ? { path, namespace: 'stub' } : undefined));
          b.onLoad({ filter: /.*/, namespace: 'stub' }, ({ path }) => ({ contents: stubs[path] }));
        }
      }
    ],
    bundle: true,
    write: false,
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' },
    loader: { '.webp': 'dataurl', '.ttf': 'dataurl', '.mp3': 'empty', '.wav': 'empty', '.png': 'empty' }
  });
  const css = readFileSync(path.join(repo, 'src/styles.css'), 'utf8').replace(/^@import.*$/gm, '');
  const shots = process.env.SHOTS;
  if (shots) mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch();
  try {
    for (const width of [320, 390, 820, 1280]) {
      const page = await browser.newPage({
        viewport: { width, height: 800 },
        reducedMotion: 'reduce',
        permissions: ['clipboard-read', 'clipboard-write']
      });
      page.setDefaultTimeout(4500);
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      const chapters = ['plan', 'taste', 'bug', 'power', 'play', 'ship'].map((key, i) => ({
        key,
        title: ['Say what you want', 'Trust your taste', 'Hunt a real bug', 'Pick one power, go deep', 'Let someone play', 'Ship version 2'][i],
        completed: false,
        blocked: '',
        startedAt: i ? 0 : 1,
        activeAt: 1,
        noteMin: 60,
        xp: 10000,
        coins: 1000
      }));
      const check = { state: 'none', say: '', published: false, left: 5 };
      const maker = {
        app: { id: 2, title: 'Star Garden' },
        proven: false,
        state: 'looking',
        look: null,
        pushes: [],
        chosen: null,
        chosenAt: null,
        looksLeft: 2,
        goal: { state: 'none', text: '', say: '', left: 5 },
        check,
        claim: { xp: 0, coins: 0 }
      };
      const mission = { missionType: 'lumine', chapters, lockedFeatures: [], maker: null };
      const requests = [];
      let fail = false;
      await page.route('**/*', async (route) => {
        const req = route.request();
        const url = new URL(req.url()).pathname;
        if (url === '/')
          return route.fulfill({
            contentType: 'text/html',
            body: '<style>' + css + '</style><main id="root" style="padding:12px;max-width:800px;margin:auto"></main>'
          });
        if (!url.startsWith('/mission/')) return route.abort();
        const action = url.split('/').pop();
        if (req.method() === 'POST') {
          const data = JSON.parse(req.postData());
          requests.push([action, data]);
          if (fail) return route.fulfill({ status: 409, json: { error: 'Please try that again.' } });
          if (action === 'look') {
            mission.maker = maker;
            if (!maker.proven) maker.state = 'looking';
          }
          if (action === 'goal') {
            maker.goal = { ...maker.goal, state: 'judging', text: data.goal, say: '' };
            maker.pushes.length = 2;
            if (maker.chosen === 2) maker.chosen = maker.chosenAt = null;
          }
          if (action === 'choose') {
            maker.chosen = data.index;
            maker.chosenAt = 123;
          }
          if (action === 'claim') {
            for (const step of maker.look.passed) chapters.find((c) => c.key === step.key).completed = true;
            maker.claim = { xp: 0, coins: 0 };
            return route.fulfill({ json: { mission, newXpAndRank: { xp: 30000, rank: 3 }, newCoins: 4000 } });
          }
          if (action === 'check') check.state = 'checking';
          if (action === 'start') {
            chapters.find((c) => url.endsWith('/' + c.key + '/start')).startedAt = 2;
            return route.fulfill({ json: mission });
          }
        }
        return route.fulfill({ json: { mission } });
      });
      const load = async () => {
        await page.goto('https://maker.test/');
        await page.addScriptTag({ content: bundle.outputFiles[0].text });
      };
      const btn = (name) => page.getByRole('button', { name });
      const shot = async (name) => {
        await page.evaluate(() => document.fonts.ready);
        const overflow = await page.evaluate(() =>
          [document.documentElement, ...document.querySelectorAll('section,button,code,textarea')]
            .filter((el) => el.scrollWidth > el.clientWidth + 1 && el.clientWidth)
            .map((el) => el.textContent.slice(0, 60))
        );
        assert.deepEqual(overflow, [], name + ' ' + width);
        if (shots) await page.screenshot({ path: path.join(shots, name + '-' + width + '.png'), fullPage: true });
      };
      await load();
      await page.getByRole('radio', { name: 'My draft' }).click();
      await page.getByRole('textbox').fill('My plan');
      await shot('draft');
      await page.getByRole('radio', { name: 'My draft' }).press('ArrowDown');
      assert.equal(await page.getByRole('textbox').count(), 0);
      await shot('launched');
      fail = true;
      await btn('Look at my app').click();
      await page.getByText('Please try that again.', { exact: false }).waitFor();
      await shot('error');
      fail = false;
      await btn('Look at my app').click();
      await page.getByText(/Lumine is looking/).waitFor();
      assert.deepEqual(requests.at(-1), ['look', { buildId: 2 }]);
      await load();
      await page.getByText(/Lumine is looking/).waitFor();
      await shot('looking');
      const ready = () =>
        Object.assign(maker, {
          state: 'ready',
          look: {
            stage: 'growing',
            why: 'Players can grow flowers and come back to water them.',
            passed: [
              { key: 'plan', proof: 'Your garden is live.' },
              { key: 'taste', proof: 'You saved four versions over two days.' }
            ]
          },
          claim: { xp: 20000, coins: 2000 },
          pushes: [
            { title: 'Grow a moon flower', say: 'Give players a reason to visit at night.', doneWhen: 'A flower opens only at night.' },
            { title: 'Trade seeds', say: 'Let two friends share their gardens.', doneWhen: 'Both players can plant the seeds they get.' }
          ]
        });
      ready();
      if (width !== 320) await load();
      await page.locator('[aria-current=step]').waitFor();
      await shot('ready');
      await btn("That's not right").click();
      await page.getByLabel('What did Lumine miss?').fill('I already have night flowers.');
      await load();
      await btn('Look again').click();
      await page.getByText(/Lumine is looking/).waitFor();
      assert.equal(requests.at(-1)[1].wrong, 'I already have night flowers.');
      maker.state = 'failed';
      await load();
      await btn('Try again').waitFor();
      await shot('failed');
      maker.state = 'none';
      await load();
      await btn('Look at my app').waitFor();
      await shot('midway');
      ready();
      await load();
      const editor = page.getByRole('textbox', { name: 'My own goal' });
      const idea = 'Let players keep a book of flowers.';
      await editor.fill('  flowers  ');
      assert.ok(await btn('Ask Lumine').isDisabled());
      await editor.fill('x'.repeat(401));
      assert.equal((await editor.inputValue()).length, 400);
      await editor.fill(idea);
      await load();
      assert.equal(await editor.inputValue(), idea);
      await editor.fill('  ' + idea);
      await btn('Ask Lumine').click();
      assert.deepEqual(requests.at(-1), ['goal', { goal: idea }]);
      await page.getByText(/Lumine is reading your goal/).waitFor();
      await load();
      await page.getByText(/Lumine is reading your goal/).waitFor();
      assert.equal(await btn(/Trade seeds/).count(), 0);
      assert.ok(await btn(/Collect/).isDisabled());
      await shot('judging');
      const own = { own: true, title: 'Flower book', say: 'Save each new flower.', doneWhen: 'Players can reopen their book.' };
      for (const [state, say, left] of [
        ['failed', 'Please try once more.', 5],
        ['unclear', 'Which flowers go in the book?', 4],
        ['done', 'Players can already save flowers.', 3],
        ['big', 'Save just one kind first.', 2],
        ['small', 'Let friends read it too.', 1],
        ['ok', 'This gives players a new way to collect flowers.', 0]
      ]) {
        Object.assign(maker.goal, { state, say, left });
        const offered = state === 'big' || state === 'small';
        if (offered || state === 'ok') maker.pushes[2] = own;
        if (state === 'ok') Object.assign(maker, { chosen: 2, chosenAt: 456 });
        if (width !== 320 || (state !== 'failed' && state !== 'ok')) await load();
        await page.getByText(say).waitFor();
        assert.equal(await btn('Use this').count(), Number(offered));
        if (state !== 'ok') {
          assert.equal(await editor.inputValue(), idea);
          await page.getByText(left + (left === 1 ? ' try' : ' tries') + ' left today.', { exact: false }).waitFor();
          assert.equal(await btn('Check my app').count(), 0);
        }
        if (offered || state === 'ok') await page.getByText(own.doneWhen, { exact: false }).waitFor();
        await shot('goal-' + state);
        if (state === 'small') {
          await btn('Use this').click();
          await btn('Switch push').click();
          assert.deepEqual(requests.at(-1), ['choose', { index: 2 }]);
          await editor.fill('Let friends read my flower book.');
          await btn('Ask Lumine').click();
          await page.getByText(/Lumine is reading your goal/).waitFor();
        }
      }
      assert.equal(requests.at(-1)[0], 'goal');
      assert.ok(await btn('Check my app').isDisabled());
      await btn(/Collect 20,000/).click();
      await page.getByText('Rewards collected!').waitFor();
      assert.equal(await page.evaluate(() => window.user.twinkleCoins), 4000);
      await btn('Switch push').click();
      assert.ok(await btn('Ask Lumine').isDisabled());
      assert.equal(await editor.inputValue(), 'Let friends read my flower book.');
      await btn(/Trade seeds/).click();
      await btn('Copy command').click();
      await page.getByText('Copied!').waitFor();
      assert.deepEqual(requests.at(-1), ['choose', { index: 1 }]);
      assert.ok(await btn('Check my app').isDisabled());
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'npx @stage5/lumine@latest mission');
      await shot('chosen');
      await btn('Switch push').click();
      await btn(/Grow a moon flower/).click();
      await btn('Switch push').waitFor();
      await page.getByText('Grow a moon flower', { exact: true }).waitFor();
      await page.getByText('Trade seeds', { exact: true }).waitFor({ state: 'hidden' });
      assert.deepEqual(requests.at(-1), ['choose', { index: 0 }]);
      check.published = true;
      await btn('Refresh').click();
      await btn('Check my app').click();
      await page.getByText(/Lumine is checking/).waitFor();
      await shot('checking');
      check.state = 'failed';
      await load();
      await page.getByText(/The check didn’t finish/).waitFor();
      await shot('check-failed');
      await btn('Check my app').click();
      await page.getByText(/Lumine is checking/).waitFor();
      Object.assign(check, { state: 'missing', say: 'The second player cannot plant the seed yet.', left: 4 });
      if (width !== 320) await load();
      await page.getByText(check.say).waitFor();
      await page.getByRole('textbox').fill('Try the green pot.');
      await shot('missing');
      await load();
      assert.equal(await page.getByRole('textbox').inputValue(), 'Try the green pot.');
      await btn('Ask again').click();
      await page.getByText(/Lumine is checking/).waitFor();
      assert.deepEqual(requests.at(-1), ['check', { note: 'Try the green pot.' }]);
      Object.assign(check, { state: 'met', say: 'Both players can grow new flowers.' });
      maker.claim = { xp: 50000, coins: 5000 };
      await load();
      await page.getByText('Push beaten!').waitFor();
      assert.equal(await btn('Switch push').count(), 0);
      assert.equal(await editor.count(), 0);
      await shot('met');
      chapters[2].tasks = [{ key: 'fix', label: 'Save a version that fixes the bug', count: 0, goal: 1, path: '/build/2' }];
      await btn(/Hunt a real bug/).click();
      await page.getByRole('textbox').waitFor();
      await shot('middle');

      // A new look can pass immediately, with two steps already paid.
      Object.assign(maker, { chosen: null, chosenAt: null, check: { ...check, state: 'none', published: false } });
      await load();
      await btn("That's not right").click();
      await page.getByLabel('What did Lumine miss?').fill('Players have come back many times.');
      const proofs = [
        'You made a garden.',
        'You saved 82 versions.',
        'You fixed the watering can.',
        'Your garden remembers each flower.',
        '24 players came back.',
        'You published your garden.'
      ];
      const why = 'You saved 82 versions over 26 days. 24 players came back and 8 left comments.';
      Object.assign(maker, {
        proven: true,
        look: {
          stage: 'polished',
          why,
          facts: { versions: 82, days: 26, players: 24, comments: 8 },
          passed: chapters.map(({ key }, i) => ({ key, proof: proofs[i] }))
        },
        pushes: [],
        claim: { xp: 40000, coins: 4000 }
      });
      await btn('Look again').click();
      await page.getByRole('heading', { name: 'You already took this app all the way' }).waitFor();
      await page.getByText(why, { exact: false }).waitFor();
      for (const [i, chapter] of chapters.entries()) {
        const line = page.locator('p').filter({ hasText: chapter.title });
        assert.ok((await line.innerText()).includes(proofs[i]));
      }
      assert.equal(await page.getByText(/push|Today’s steps|looks left/i).count(), 0);
      assert.equal(await page.getByRole('textbox').count(), 0);
      assert.equal(await btn("That's not right").count(), 0);
      await shot('proven');
      await btn('Collect 40,000 XP and 4,000 Coins').click();
      assert.equal(requests.at(-1)[0], 'claim');
      await page.getByText('Rewards collected!').waitFor();
      await page.getByRole('heading', { name: 'Mission complete!' }).waitFor();
      assert.equal(await btn(/Collect/).count(), 0);
      await shot('proven-finished');
      await load();
      await page.getByRole('heading', { name: 'Mission complete!' }).waitFor();
      assert.equal(await btn(/Collect/).count(), 0);
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await browser.close();
  }
});
