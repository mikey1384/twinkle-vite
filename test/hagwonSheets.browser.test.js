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
const branch={branchKey:'demo',name:'Demo',students:[{username:'example',userId:9,studentName:'김하늘',claimedAt:1,parents:[],sameAs:[]}],checkers:[],sheet};
const page={branches:[branch],undoable:[],canMessage:true,google:{email:'desk@example.invalid',address:'reader@example.invalid',apiKey:'fake',clientId:'fake',project:'123'}};
window.calls=[];
window.requests={leaveHagwonBranch:async()=>({branches:[],undoable:[{branchKey:'demo',name:'Demo'}],canMessage:true}),loadHagwonStudents:async()=>page,manageHagwonSheet:async a=>{
 calls.push(a);
 if(a.link&&!window.shared){window.shared=true;return {problem:'notShared'}}
 if(a.op==='preview')return {preview:{count:84,already:12,waiting:1,nameColumn:1,detailColumn:3,detailKind:'birth',headers:['','학생명','','생년'],tabs:[0],gid:0}};
 if(a.op==='people')return {people:loose.map((o,i)=>({...o,guess:i===0?'m1':undefined})),lines:[{mark:'m2',label:'박나래 · 2013'},{mark:'m1',label:'김하늘 · 2014'}]};
 const gone=calls.filter(c=>c.op==='left').map(c=>c.userId).concat(calls.filter(c=>c.op==='link').flatMap(c=>c.links.map(l=>l.userId)));
 branch.sheet={unmatched:loose.filter(o=>!gone.includes(o.userId)),connected:true,lastReadAt:Date.now()/1000,count:84,missing:a.op==='stay'?[]:[{userId:2,username:'example2'}],different:[],problem:a.op==='read'?'columns':null};
 branch.students=[];
 return {...page,admitted:window.nobody?0:1,remaining:0};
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
    for (const width of [320, 390, 820, 1280]) {
      const page = await browser.newPage({ viewport: { width, height: 850 } });
      page.setDefaultTimeout(3000);
      await page.route('**/*', (route) => route.abort());
      page.on('pageerror', (e) => console.error(e.message));
      const open = async () => {
        await page.goto('about:blank');
        await page.setContent(
          `<style>${readFileSync(path.join(repo, 'src/styles/twinkleUiTokens.css'), 'utf8')}${readFileSync(path.join(repo, 'src/styles.css'), 'utf8')}</style><div id="app"></div>`
        );
        await page.addScriptTag({ content: script });
      };
      const click = (name) => page.getByRole('button', { name, exact: true }).click();
      const shot = async (stage) => {
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), stage + width);
        await page.screenshot({ path: path.join(dir, stage + '-' + width + '.png'), fullPage: true, animations: 'disabled' });
      };
      await open();
      await page.getByText('Stop checking students by hand').waitFor();
      await page.waitForFunction(() =>
        [...document.querySelectorAll('button')].some((b) => b.innerText.includes('Take this') && !b.disabled)
      );
      await shot('card');
      await page.evaluate(() => (window.closePopup = true));
      await click('Take this off my hands');
      assert.equal(await page.locator('[role=alert]').count(), 0);
      await page.evaluate(() => {
        window.closePopup = false;
        window.refuse = true;
      });
      await click('Take this off my hands');
      await page.getByLabel('Google Sheets link').waitFor();
      await shot('fallback');
      await click('Connect');
      await page.getByText(/In your sheet/).waitFor();
      await shot('share');
      await page.getByText('Does this look right?').waitFor({timeout:8000});
      await click('Cancel');
      await open();
      await click('Take this off my hands');
      await page.getByText('Does this look right?').waitFor();
      assert.equal(await page.evaluate(() => window.scope), 'https://www.googleapis.com/auth/drive.file');
      // revoking would undo their Google sign-in to Twinkle too
      assert.ok(!(await page.evaluate(() => window.revoked)));
      assert.deepEqual(await page.evaluate(() => window.calls), [{ branchKey: 'demo', op: 'preview', fileId: 'fake_id' }]);
      assert.equal(await page.evaluate(() => window.permission.body.role), 'reader');
      await click('Change columns');
      await shot('preview');
      await click('Looks right');
      await page.getByText(/students? just got in/).waitFor();
      await shot('done');
      await click('Match them');
      await page.getByLabel('example3').waitFor();
      assert.equal(await page.getByLabel('example3').inputValue(), 'm1');
      // a line is one student's only
      assert.ok(await page.getByLabel('example4').locator('option[value=m1]').evaluate((o) => o.disabled));
      await page.getByLabel('example4').selectOption('m2');
      await shot('match');
      await click('example5 doesn’t come anymore');
      await page.getByLabel('example5').waitFor({ state: 'hidden' });
      await click('Yes, match 2 students');
      await page.getByText(/no longer on your list/).waitFor();
      assert.deepEqual(await page.evaluate(() => window.calls.at(-1).links), [{ userId: 3, mark: 'm1' }, { userId: 4, mark: 'm2' }]);
      assert.equal(await page.getByText('Match the students you already confirmed').count(), 0);
      await click('Read again');
      await page.getByText(/Restore them/).waitFor();
      await shot('problem');
      await click('No, still here');
      await page.getByText('Did they leave?').waitFor({ state: 'hidden' });
      await click("I don't do this");
      await shot('notme');
      await click("I don't know");
      await click('Done');
      await page.getByText('Undo').waitFor();
      const box = page.getByRole('textbox', { name: 'Message Mikey' });
      await box.fill('A test question');
      await click('Send');
      await page.getByText(/Couldn’t send/).waitFor();
      assert.equal(await box.inputValue(), 'A test question');
      await click('Send');
      await page.getByText(/Mikey will reply/).waitFor();
      await shot('message');
      await click('Write another');
      assert.equal(await box.inputValue(), '');
      await page.close();
    }
  } finally {
    await browser.close();
  }
});
