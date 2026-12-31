import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
const { chromium } = createRequire(import.meta.url)('/Users/mikey/.npm-packages/lib/node_modules/playwright');
const repo = fileURLToPath(new URL('..', import.meta.url));
const fixture = `
import React from 'react';
import {createRoot} from 'react-dom/client';
import Page from './src/containers/Management/HagwonStudents';
const sheet={connected:false,missing:[],different:[]};
const loose=[{userId:3,username:'example3'},{userId:4,username:'example4'},{userId:5,username:'example5'}];
const branch={branchKey:'demo',name:'Haeundae',students:[{username:'example',userId:9,studentName:'김하늘',claimedAt:1,parents:[],sameAs:[]}],checkers:[],sheet};
const page={branches:[branch],undoable:[],canMessage:true,google:{email:'desk@example.invalid',address:'reader@example.invalid',apiKey:'fake',clientId:'fake',project:'123'}};
const question=kind=>({kind,username:'sunny12',userId:9,studentName:'김하늘',reason:'twins'});
const connected={connected:true,lastReadAt:Date.now()/1000,questions:[],recent:[]};
if(window.stage==='manual'||window.stage==='empty'){delete branch.sheet;branch.students[0].enrolledAt=1;if(window.stage==='empty')branch.students=[]}
if(['waiting','match','missing','problem','retry','nine','moved'].includes(window.stage)){
 branch.sheet={...connected,questions:['problem','retry','moved'].includes(stage)?[]:[question(stage==='nine'?'missing':stage)],problem:stage==='problem'?'drop':stage==='moved'?'columns':stage==='retry'?'unavailable':null};
 if(stage==='nine')for(let i=0;i<8;i++)page.branches.unshift({...branch,branchKey:'b'+i,name:'Branch '+i,sheet:connected});
}
window.calls=[];
window.requests={answerHagwonStudents:async a=>{calls.push(a);branch.students=[];if(branch.sheet)branch.sheet=connected;return {...page}},leaveHagwonBranch:async()=>({branches:[],undoable:[{branchKey:'demo',name:'Haeundae'}],canMessage:true}),loadHagwonStudents:async()=>page,manageHagwonSheet:async a=>{
 calls.push(a);
 if(a.link&&!window.shared){window.shared=true;return {problem:'notShared'}}
 if(a.op==='preview')return {preview:{count:84,sample:[{name:'김하늘',detail:'2014'},{name:'박나래',detail:'2013'},{name:'이도윤',detail:'2015'}],nameColumn:1,detailColumn:3,detailKind:'birth',headers:['','학생명','','생년'],tabs:[0],gid:0}};
 if(a.op==='people')return {lines:[{mark:'m1',label:'김하늘 · 2014'}]};
 branch.sheet={...connected,recent:a.op==='left'?[{id:1,username:'sunny12',userId:9}]:[]};
 branch.students=[];
 return {...page};
},messageHagwonStaff:async()=>{if(!window.sent){window.sent=true;throw Error()}return {email:true}}};
class Picker{
 setAppId(){return this} setDeveloperKey(){return this} setOAuthToken(){return this} setLocale(){return this}
 setMimeTypes(){return this} setIncludeFolders(){return this} enableFeature(){return this} addView(){return this}
 setCallback(c){this.cb=c;return this} build(){return this} setVisible(){this.cb({action:'picked',docs:[{id:'fake_id'}]})}
}
window.google={accounts:{id:{},oauth2:{initTokenClient:o=>({requestAccessToken(){window.scope=o.scope;if(window.closePopup)o.error_callback({type:'popup_closed'});else o.callback({access_token:'short-lived'});}}),revoke(){window.revoked=true}}},picker:{PickerBuilder:Picker,DocsView:Picker,Feature:{},ViewId:{},Action:{PICKED:'picked',CANCEL:'cancel'}}};
window.fetch=async(url,init)=>{window.permission={url,body:JSON.parse(init.body)};return {ok:!window.refuse}};
createRoot(document.getElementById('app')).render(<Page/>);
`;
let bundle;
async function compile() {
  const stubs = {
    '~/contexts': 'export const useAppContext=f=>f({requestHelpers:window.requests})',
    '~/helpers/timeStampHelpers': 'export const timeSince=()=>"today"',
    '~/helpers/stringHelpers': 'export const stringIsEmpty=s=>!s',
    '~/theme/hooks/useSectionPanelVars': 'export const useSectionPanelVars=()=>({headerTextColor:"#222"})',
    '~/theme/ScopedTheme': 'export default ({children})=>children;',
    '~/components/ErrorBoundary': 'export default ({children})=>children;',
    ...Object.fromEntries(
      ['Icon', 'InvalidPage', 'Loading', 'Forms/EditTitleForm', 'Texts/SearchInput', 'Buttons/LoadMoreButton'].map((k) => [
        '~/components/' + k,
        'export default ()=>null;'
      ])
    )
  };
  const result = await build({
    stdin: { contents: fixture, resolveDir: repo, loader: 'tsx' },
    bundle: true,
    write: false,
    format: 'iife',
    platform: 'browser',
    alias: { '~': path.join(repo, 'src') },
    loader: { '.png': 'dataurl', '.svg': 'dataurl', '.jpg': 'dataurl', '.webp': 'dataurl', '.mp3': 'dataurl' },
    define: {
      'import.meta.env':
        '{"VITE_ZERO_TWINKLE_ID":"1","VITE_CIEL_TWINKLE_ID":"2","VITE_ZERO_PFP_URL":"http://localhost:3000/zero.png","VITE_CIEL_PFP_URL":"http://localhost:3000/ciel.png"}',
      'process.env.NODE_ENV': '"development"'
    },
    plugins: [
      {
        name: 'hagwon-fixture-services',
        setup(builder) {
          builder.onResolve({ filter: /.*/ }, ({ path }) => (stubs[path] ? { path, namespace: 'fixture' } : undefined));
          builder.onLoad({ filter: /.*/, namespace: 'fixture' }, ({ path }) => ({
            contents: stubs[path],
            loader: 'jsx',
            resolveDir: repo
          }));
        }
      }
    ]
  });
  bundle = result.outputFiles[0].text;
  return bundle;
}

test('Google popup, fallback, preview, connect, missing, problem and message', async () => {
  const script = await compile();
  const browser = await chromium.launch();
  const dir = path.resolve(repo, '../shots');
  mkdirSync(dir, { recursive: true });
  try {
    await Promise.all([320, 390, 820, 1280].map(async (width) => {
      const page = await browser.newPage({ viewport: { width, height: 850 } });
      page.setDefaultTimeout(8000);
      await page.route('**/*', (route) => route.abort());
      page.on('pageerror', (e) => console.error(e.message));
      let lang = 'ko';
      const open = async (stage = 'first') => {
        await page.goto('about:blank');
        await page.setContent(
          `<style>${readFileSync(path.join(repo, 'src/styles/twinkleUiTokens.css'), 'utf8')}${readFileSync(path.join(repo, 'src/styles.css'), 'utf8')}</style><div id="app"></div>`
        );
        await page.evaluate((v) => (window.stage = v), stage);
        await page.addScriptTag({ content: script });
        await page.locator('article').first().waitFor();
        if (lang === 'en') await click('English');
      };
      const click = (name) => page.getByRole('button', { name, exact: true }).click();
      const shot = async (stage) => {
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), stage + width);
        await page.mouse.move(0,0);
        await page.screenshot({
          path: path.join(dir, 'calm-' + stage + '-' + lang + '-' + width + '.png'),
          fullPage: true,
          animations: 'disabled'
        });
      };
      for (lang of ['ko', 'en'])
        {
          // the site is light on a dark computer too
          await page.emulateMedia({ colorScheme: width === 390 ? 'dark' : 'light' });
          const t = (ko, en) => (lang === 'ko' ? ko : en);
          const press = (ko, en) => click(t(ko, en));
          await open();
          await shot('first');
          assert.equal(await page.getByText(t('링크로 연결하기','Use a link instead')).count(),0);
          await press('이번에는 직접 확인하기 (1명)','Check them myself this time (1)');
          await press('돌아가기','Back');
          const pick = () => press('구글 시트에서 명단 고르기', 'Pick your list from Google Sheets');
          await page.evaluate(() => (window.closePopup = true));
          await pick();
          await page.evaluate(() => {
            window.closePopup = false;
            window.refuse = true;
          });
          await pick();
          await press('링크로 연결하기', 'Use a link instead');
          await page.getByRole('textbox').fill('https://docs.google.com/spreadsheets/d/test');
          await press('명단 확인하기', 'Check the list');
          await page.getByText(/reader@example/).waitFor();
          await shot('fallback');
          await open();
          await pick();
          await page.locator('table').waitFor();
          assert.equal(await page.evaluate(() => window.scope), 'https://www.googleapis.com/auth/drive.file');
          assert.equal(await page.evaluate(() => window.permission.body.role), 'reader');
          assert.ok(!(await page.evaluate(() => window.revoked)));
          assert.equal(await page.locator('tbody tr').count(), 3);
          await shot('preview');
          await press('이름이나 연도가 다르게 보이나요?', 'Do the names or years look wrong?');
          assert.equal(await page.locator('select').count(), 3);
          await shot('columns');
          await press('네, 맞습니다', 'Yes, that’s it');
          await page.locator('.check').waitFor();
          await shot('done');
          assert.equal(await page.getByText(t('다시 읽기','Read again')).count(),0);
          await press('명단 관리', 'Manage the list');
          await press('다시 읽기','Read again');
          assert.equal(await page.evaluate(()=>calls.at(-1).op),'read');
          await press('연결 해제', 'Disconnect');
          await press('네, 연결을 해제합니다', 'Yes, disconnect');
          await press('마이키에게 메시지', 'Message Mikey');
          const box = page.getByRole('textbox');
          await box.fill('Test');
          await press('보내기', 'Send');
          assert.equal(await box.inputValue(), 'Test');
          await press('보내기', 'Send');
          await page.getByText(/이메일로|reply by email/).waitFor();
          await shot('message');
          await press('제 담당이 아닙니다', 'I don’t do this');
          await shot('notme');
          await press('잘 모르겠습니다', 'I don’t know');
          await press('완료', 'Done');
          await page.getByText(t('되돌리기', 'Undo')).waitFor();
          for (const stage of ['manual', 'empty', 'nine', 'missing', 'match', 'waiting', 'problem', 'retry', 'moved']) {
            await open(stage);
            await shot(stage);
            if (stage === 'manual') {
              await page.getByText(t('전체 선택', 'Select all')).click();
              await press('1명 확인', 'Confirm 1 student');
            }
            if (stage === 'moved') {
              await press('명단 다시 고르기', 'Pick the list again');
              assert.equal(await page.evaluate(() => calls.at(-1).op), 'disconnect');
            }
            if (stage === 'nine') {
              assert.equal(await page.getByRole('button', { name: /Branch/ }).count(), 8);
              await press('잘 모르겠습니다', 'I’m not sure');
              assert.equal(await page.evaluate(() => calls.at(-1).op), 'unsure');
            }
            if (stage === 'missing') {
              await press('이제 다니지 않습니다', 'Not anymore');
              await shot('undo');
              await press('되돌리기', 'Undo');
              assert.equal(await page.evaluate(() => calls.at(-1).id), 1);
            }
            if (stage === 'match') {
              await press('명단에서 고르기', 'Choose from the list');
              await page.locator('select').selectOption('m1');
              await press('네, 맞습니다', 'Yes, that’s it');
              assert.deepEqual(await page.evaluate(() => calls.at(-1).links), [{ userId: 9, mark: 'm1' }]);
            }
            if (stage === 'waiting') {
              await press('저희 학생이 아닙니다', 'Not ours');
              assert.equal(await page.evaluate(() => calls.length), 0);
              await press('네, 저희 학생이 아닙니다', 'Confirm not ours');
              await page.waitForFunction(() => document.activeElement.tagName === 'H2');
            }
          }
        }
      await page.close();
    }));
  } finally {
    await browser.close();
  }
});
