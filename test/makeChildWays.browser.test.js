import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const { chromium } = require('/Users/mikey/.npm-packages/lib/node_modules/playwright');
const repo = fileURLToPath(new URL('..', import.meta.url));
// MAKE_CHILD_SHOTS keeps pictures; MAKE_CHILD_REF draws the form of that commit
const shots = process.env.MAKE_CHILD_SHOTS;
const ref = process.env.MAKE_CHILD_REF;
const folder = 'src/containers/ParentDashboard/';
const old = (file) => execFileSync('git', ['show', `${ref}:${file}`], { cwd: repo, encoding: 'utf8' });
const sheet = ref ? old(`${folder}parentDashboard.css`) : readFileSync(path.join(repo, folder, 'parentDashboard.css'), 'utf8');
const fixture = `
import React from 'react';
import {createRoot} from 'react-dom/client';
import MakeChild from './${folder}MakeChild';
import * as copy from './${folder}copy';
const lang=window.lang||'ko';
const t=Object.values(copy).find(v=>v?.ko?.makeTitle)[lang];
const noop=()=>{};
createRoot(document.getElementById('root')).render(<div className="pd-page" lang={lang} style={{minHeight:'100vh',padding:20}}>
  <MakeChild t={t} lang={lang} parentId={5} email="parent@example.com" returned={window.returned||null} onReturnSeen={noop}
    onCancel={noop} onOpened={noop} onChecked={noop} onMade={()=>{window.made=true}}/></div>);
`;

test('a parent can agree without a card, and finds a free username', async (t) => {
  const { outputFiles } = await build({
    stdin: { contents: fixture, resolveDir: repo, loader: 'tsx' }, bundle: true, write: false,
    format: 'iife', platform: 'browser', alias: { '~': path.join(repo, 'src') },
    define: { 'import.meta.env': '{}', 'process.env.NODE_ENV': '"development"' },
    plugins: [{ name: 'services', setup(b) {
      b.onResolve({ filter: /^~\/contexts$/ }, () => ({ path: 'contexts', namespace: 'stub' }));
      b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: `
        window.calls=[];
        const helpers={finishChildCheck:async()=>window.finish||{approval:null,opened:[]},
          loadHagwonBranches:async()=>({branches:[]}),loadSignupHagwonAnswer:async()=>null,
          startChildCheck:async(c)=>{window.calls.push(['card',c]);return new Promise(()=>{})},
          emailChildAgreement:async(c)=>{window.calls.push(['email',c]);if(window.mailDown)throw {code:'email_failed'};
            return {asked:{firstName:c.firstname,birthYear:c.birthYear,birthMonth:c.birthMonth,email:'parent@example.com',replied:false}}},
          lookUpChildUsername:async(n)=>({valid:true,taken:n==='minsu',free:n==='minsu'?['minsu27','minsu58','minsu91']:[]}),
          createChildAccount:async()=>({links:[]})};
        export const useAppContext=select=>select({requestHelpers:helpers});` }));
      if (ref) b.onLoad({ filter: /ParentDashboard\/(MakeChild\.tsx|makeChildText\.ts)$|GuardianConsent\/text\.ts$/ }, ({ path: file }) => ({
        contents: old(path.relative(repo, file)), loader: file.endsWith('x') ? 'tsx' : 'ts', resolveDir: path.dirname(file)
      }));
    } }]
  });
  const tokens = readFileSync(path.join(repo, 'src/styles/v6FusionTokens.css'), 'utf8').replace(/@import[^;]+;/g, '');
  const browser = await chromium.launch();
  const born = new Date().getFullYear() - 9;
  try {
    for (const [size, width, height] of [['phone', 390, 780], ['tablet', 768, 1000], ['desktop', 1200, 860]]) {
      const open = async (state = {}, draft) => {
        const page = await browser.newPage({ viewport: { width, height } });
        await page.route('https://form.test/', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><div id="root"></div>' }));
        await page.goto('https://form.test/');
        await page.evaluate(([state, draft]) => {
          Object.assign(window, state);
          if (draft) sessionStorage.setItem('twinkle-make-child', JSON.stringify({ ...draft, at: Date.now() }));
        }, [state, draft]);
        await page.addStyleTag({ content: tokens + sheet });
        await page.addScriptTag({ content: outputFiles[0].text });
        await page.waitForTimeout(500);
        return page;
      };
      const shot = async (page, name) => {
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} is wider than the ${size}`);
        if (shots) await page.screenshot({ path: path.join(shots, `${ref ? 'before' : 'after'}-${name}-${size}.png`), fullPage: true });
      };
      const fill = async (page) => {
        await page.locator('#pd-make-name').fill('민수');
        await page.locator('select').nth(0).selectOption(String(born));
        await page.locator('select').nth(1).selectOption('3');
        for (const box of await page.locator('input[type=checkbox]').all()) await box.check();
      };
      await t.test(size, async () => {
        let page = await open();
        await fill(page);
        await shot(page, 'form');
        if (ref) return page.close();
        assert.match(await page.locator('.pd-make-ways').innerText(), /다음 화면에 카드 번호를 넣는 칸이 나옵니다/);
        // our mail is down: said beside the buttons, and they can try again
        await page.evaluate(() => { window.mailDown = true; });
        await page.getByRole('button', { name: '이메일 받기' }).click();
        await page.locator('.pd-make-ways [role=alert]').waitFor();
        await page.evaluate(() => { window.mailDown = false; });
        await page.getByRole('button', { name: '이메일 받기' }).click();
        await page.getByText('이메일을 보내 드렸습니다').waitFor();
        const [kind, sent] = await page.evaluate(() => window.calls.at(-1));
        assert.deepEqual([kind, sent.firstname, sent.birthYear, sent.language, sent.agreed], ['email', '민수', born, 'ko', 'parent-20261225']);
        await shot(page, 'sent');
        await page.getByRole('button', { name: '다른 방법으로 동의하기' }).click();
        assert.equal(await page.locator('#pd-make-name').inputValue(), '민수');
        await page.close();

        // back from Stripe's page without a card
        page = await open({ returned: 'left' }, { parentId: 5, firstname: '민수', year: String(born), month: '3', agreed: 'parent-20261225' });
        assert.equal(await page.locator('input[type=checkbox]:checked').count(), 2);
        const button = page.getByRole('button', { name: '이메일 받기' });
        assert.equal(await button.isEnabled(), true);
        const box = await button.boundingBox();
        assert.ok(box.y >= 0 && box.y + box.height <= height, `the email button is off the ${size}: ${JSON.stringify(box)}`);
        await shot(page, 'left');
        await page.close();
        // other words were ticked: they tick again
        page = await open({ returned: 'left' }, { parentId: 5, firstname: '민수', year: String(born), month: '3', agreed: 'older' });
        assert.equal(await page.locator('input[type=checkbox]:checked').count(), 0);
        await page.close();
        // they asked for the email before trying the card
        const asked = { firstName: '민수', birthYear: born, birthMonth: 3, email: 'parent@example.com', replied: true };
        page = await open({ returned: 'left', finish: { approval: null, opened: [], asked } });
        await page.getByText('답장을 받았습니다').waitFor();
        await page.close();

        // the username, while they type
        page = await open({ finish: { approval: { id: 9, firstName: '민수', birthYear: born, birthMonth: 3 }, opened: [] } });
        await page.locator('#pd-make-password').fill('child-pass');
        await page.locator('#pd-make-username').fill('minsu');
        await page.getByRole('button', { name: 'minsu58' }).waitFor();
        assert.equal(await page.locator('button[type=submit]').isEnabled(), false);
        await shot(page, 'username');
        await page.getByRole('button', { name: 'minsu58' }).click();
        await page.getByText('사용할 수 있는 아이디입니다.').waitFor();
        assert.equal(await page.locator('#pd-make-username').inputValue(), 'minsu58');
        await page.locator('button[type=submit]').click();
        await page.waitForFunction(() => window.made);
        await page.close();
      });
    }
    if (!ref) await t.test('English', async () => {
      const page = await browser.newPage({ viewport: { width: 390, height: 780 } });
      await page.setContent(`<style>${tokens}${sheet}</style><div id="root"></div><script>window.lang='en';window.finish={approval:null,opened:[],asked:{firstName:'Minsu',birthYear:${born},birthMonth:3,email:'parent@example.com',replied:false}}</script>`);
      await page.addScriptTag({ content: outputFiles[0].text });
      await page.getByText('We sent you the email').waitFor();
      await page.close();
    });
  } finally {
    await browser.close();
  }
});
