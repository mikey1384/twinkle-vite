import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const { chromium } = require('/Users/mikey/.npm-packages/lib/node_modules/playwright');
const repo = fileURLToPath(new URL('..', import.meta.url));
// HAGWON_SHOTS saves a picture of each state
const shots = process.env.HAGWON_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const fixture = `
import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import ChildHagwon from './src/containers/ParentDashboard/ChildHagwon';
import ParentHagwonCard from './src/containers/Chat/Message/MessageBody/ApprovalRequest/ParentHagwonCard';
import HagwonEndingCard from './src/containers/Chat/Message/MessageBody/ApprovalRequest/HagwonEndingCard';
import HagwonBranch from './src/containers/Profile/Body/Home/HagwonBranch';
import HagwonQuestion from './src/containers/Signin/SignUpForm/HagwonQuestion';
import HagwonStudents from './src/containers/Management/HagwonStudents';
import {library} from '@fortawesome/fontawesome-svg-core';
import * as solid from '@fortawesome/pro-solid-svg-icons';
library.add(...Object.entries(solid).filter(([k,v])=>k.startsWith('fa')&&v?.iconName).map(([,v])=>v));
const q=new URLSearchParams(location.hash.slice(1)), view=q.get('view'), lang=q.get('lang')||'en';
const until=1799971200;
window.own={branches:[{branchKey:'haeundae',name:'Haeundae'},{branchKey:'mapo',name:'Mapo'}],answered:true,confirmed:null,waiting:null,studentName:null,saysLeft:false,notFound:null,suggested:null,passphrase:false,...JSON.parse(q.get('own')||'{}')};
window.page_={branches:[{branchKey:'haeundae',name:'Haeundae',checkers:[],students:[{userId:1,username:'mina',claimedAt:1798700000,enrolledAt:1798700000,freeUntil:until,studentName:'김미나',firstName:null,birthYear:null,parents:['minas_mom'],movingFrom:null,sameAs:[]},{userId:2,username:'joon',claimedAt:1798700000,enrolledAt:null,branchOnly:true,studentName:'이준',firstName:null,birthYear:null,parents:[],movingFrom:null,sameAs:[]}]}],undoable:[]};
const card={parent:'minas_mom',child:'mina',branch:'Haeundae',enrolledAt:null,otherParents:[],state:'waiting',passphrase:true,...JSON.parse(q.get('card')||'{}')};
const s=(userId,username,branch,state)=>({userId,username,branch,until,state});
function Ending(){const [ending]=useState({open:true,students:q.get('one')?[s(1,'mina','Haeundae','ending')]:[s(1,'mina','Haeundae','ending'),s(2,'joon','Mapo','ending'),s(3,'a_very_long_student_username','Mokdong','confirmed')]});
  return <HagwonEndingCard ending={ending} requestId={3} onAnswered={(x)=>{window.answered=x}} onChanged={()=>{}}/>}
const wide={padding:16,maxWidth:520};
function View(){
  if(view==='card')return <div style={wide}><ParentHagwonCard hagwon={card} requestId={3} status={q.get('status')||'pending'} onAnswered={(x)=>{window.answered=x}} onChanged={()=>{}}/></div>;
  if(view==='ending')return <div style={wide}><Ending/></div>;
  if(view==='profile')return <div style={{padding:8}}><HagwonBranch/></div>;
  if(view==='staff')return <HagwonStudents/>;
  if(view==='signup')return <div style={{padding:16}}><HagwonQuestion isStudent={!!q.get('student')} saidYes branch="haeundae" onYes={()=>{}} onBranch={()=>{}} onAnswer={(...a)=>{window.signup=a}}/></div>;
  return <div className="pd-page" lang={lang} style={{padding:16}}><section className="pd-card pd-addchild"><ul className="pd-waiting"><li><b>mina</b><ChildHagwon lang={lang} linkId={7}/></li></ul></section></div>;
}
createRoot(document.getElementById('root')).render(<View/>);
`;

test('a branch asks the Twinkle question, and a yes for now shows its end', { timeout: 60000 }, async () => {
  const { outputFiles } = await build({
    stdin: { contents: fixture, resolveDir: repo, loader: 'tsx' }, bundle: true, write: false, outdir: 'out',
    format: 'iife', platform: 'browser', logLevel: 'error', jsx: 'automatic',
    loader: { '.webp': 'dataurl', '.png': 'dataurl', '.svg': 'dataurl', '.jpg': 'dataurl', '.woff2': 'dataurl', '.woff': 'dataurl', '.ttf': 'dataurl', '.gif': 'dataurl', '.mp3': 'empty' },
    external: ['/fonts/*', '/img/*'], alias: { '~': path.join(repo, 'src') },
    define: { 'import.meta.env': '{}', 'process.env.NODE_ENV': '"production"', global: 'window' },
    plugins: [{ name: 'services', setup(b) {
      b.onResolve({ filter: /^~\/contexts$/ }, () => ({ path: 'contexts', namespace: 'stub' }));
      b.onResolve({ filter: /^(react-sanitized-html|~\/constants\/sockets\/api|~\/components\/Texts\/(RichText|UsernameText)|~\/components\/ProfilePic|.*pdf\.worker.*)$/ }, () => ({ path: 'none', namespace: 'none' }));
      b.onLoad({ filter: /.*/, namespace: 'none' }, () => ({ contents: 'export const socket={on(){},off(){},emit(){}},socketKeepalive={};export default ()=>null;' }));
      b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: `
        window.calls=[];
        const call=(name,answer)=>async(...x)=>{window.calls.push([name,...x]);return answer(...x)};
        const check=(p)=>{if(p&&p!=='right')throw Object.assign(new Error('That isn’t the answer. Try again, or leave it empty.'),{code:'bad_passphrase'})};
        const helpers=new Proxy({
          loadChildHagwon:async()=>window.own,loadHagwonBranch:async()=>window.own,loadHagwonBranches:async()=>({branches:window.own.branches}),loadHagwonStudents:async()=>window.page_,
          saveChildHagwon:call('save',(x)=>{check(x.passphrase);return {...window.own,answered:true,waiting:x.branchKey,studentName:x.studentName,passphrase:!!x.passphrase}}),
          saveHagwonBranch:call('profile',(b,n,d,p)=>{check(p);return {...window.own,waiting:b,studentName:n,passphrase:!!p}}),
          verifyPassphrase:call('verify',(p)=>p==='right'),
          answerParentHagwon:call('card',()=>'settled'),answerHagwonEnding:call('ending',()=>'approved')
        },{get:(t,k)=>t[k]||(()=>new Promise(()=>{}))});
        const state={requestHelpers:helpers,user:{state:{}},actions:{},theme:new Proxy({},{get:()=>({color:'logoBlue'})}),myState:{userId:5},state:{}};
        export const useAppContext=(s)=>s(state),useKeyContext=(s)=>s(state),useViewContext=(s)=>s(state),useChatContext=(s)=>s(state),useContentContext=(s)=>s(state),useHomeContext=(s)=>s(state),useNotiContext=(s)=>s(state),useProfileContext=(s)=>s(state),useBuildContext=(s)=>s(state),useMissionContext=(s)=>s(state),useInputContext=(s)=>s(state),useExploreContext=(s)=>s(state),useManagementContext=(s)=>s(state);` }));
    } }]
  });
  const js = outputFiles.find((f) => f.path.endsWith('.js')).text;
  const tokens = readFileSync(path.join(repo, 'src/styles/v6FusionTokens.css'), 'utf8').replace(/@import[^;]+;/g, '');
  const site = readFileSync(path.join(repo, 'src/styles.css'), 'utf8').replace(/@import[^;]+;/g, '');
  const css = tokens + site + readFileSync(path.join(repo, 'src/containers/ParentDashboard/parentDashboard.css'), 'utf8') + (outputFiles.find((f) => f.path.endsWith('.css'))?.text || '');
  const html = `<!DOCTYPE html><meta charset="utf-8"><style>${css}</style><body><div id="root"></div><script src="/app.js"></script>`;
  const browser = await chromium.launch();
  const open = async (query, width = 390) => {
    const page = await browser.newPage({ viewport: { width, height: 700 } });
    page.setDefaultTimeout(4000);
    page.errors = [];
    page.on('pageerror', (e) => page.errors.push(e.message));
    await page.route('**/*', (route) => {
      const url = route.request().url();
      if (url === 'http://hagwon.test/app.js') return route.fulfill({ contentType: 'text/javascript; charset=utf-8', body: js });
      return url.startsWith('http://hagwon.test/') ? route.fulfill({ contentType: 'text/html', body: html }) : route.abort();
    });
    await page.goto(`http://hagwon.test/#${new URLSearchParams(query)}`);
    page.shot = (name) => shots && page.screenshot({ path: path.join(shots, `${name}.png`), fullPage: true });
    page.press = (name) => page.getByRole('button', { name, exact: true }).click();
    page.last = () => page.evaluate(() => window.calls.at(-1));
    page.fits = async () => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
    return page;
  };
  const until = 1799971200;
  try {
    for (const lang of ['ko', 'en']) {
      const p = await open({ lang, own: JSON.stringify({ answered: false }) });
      await p.locator('#pd-hagwon-7').selectOption('haeundae');
      await p.locator('#pd-hagwon-7-name').fill('김미나');
      await p.locator('#pd-hagwon-7-question').fill('nope');
      await p.press(lang === 'ko' ? '저장하기' : 'Save');
      await p.getByRole('alert').getByText(lang === 'ko' ? '맞지 않는 답입니다' : 'That isn’t the answer').waitFor();
      await p.shot(`parent-${lang}`);
      await p.fits();
      await p.locator('#pd-hagwon-7-question').fill('');
      await p.press(lang === 'ko' ? '저장하기' : 'Save');
      await p.getByText(lang === 'ko' ? '해운대점 · 지점에 확인하고 있습니다' : 'We’re checking with the branch').waitFor();
      assert.equal((await p.last())[1].passphrase, '');
      assert.deepEqual(p.errors, []);
    }
    const now = await open({ lang: 'ko', own: JSON.stringify({ confirmed: 'haeundae', forNow: true, freeUntil: until }) });
    await now.getByText('해운대점 · 1월 15일까지 무료로 이용합니다').waitFor();
    await now.shot('parent-for-now');
    const over = await open({ lang: 'ko', own: JSON.stringify({ waiting: 'haeundae', studentName: '김미나', freeEnded: true }) });
    await over.getByText('무료 이용이 종료되었습니다').waitFor();
    await over.shot('parent-ended');
    // answered already: not asked again
    const known = await open({ own: JSON.stringify({ answered: false, passphrase: true }) });
    await known.locator('#pd-hagwon-7').selectOption('haeundae');
    await known.locator('#pd-hagwon-7-name').waitFor();
    assert.equal(await known.locator('#pd-hagwon-7-question').count(), 0);

    const yes = await open({ view: 'card' });
    await yes.getByText('answered the Twinkle question right').waitFor();
    await yes.shot('card-right');
    await yes.press('Yes for 14 days');
    assert.deepEqual(await yes.last(), ['card', { itemId: 3, yes: true }]);
    const no = await open({ view: 'card', card: JSON.stringify({ passphrase: false }) });
    await no.getByText('Free access waits for Haeundae').waitFor();
    assert.equal(await no.getByRole('button', { name: /Yes/ }).count(), 0);
    await no.shot('card-no-answer');
    const given = await open({ view: 'card', status: 'settled', card: JSON.stringify({ state: 'confirmed', forNow: true, freeUntil: until }) });
    await given.getByText('Free access ends January 15').waitFor();
    await given.shot('card-given');

    const list = await open({ view: 'ending' });
    await list.press('14 more days for all 2');
    assert.deepEqual(await list.last(), ['ending', { itemId: 3, yes: true }]);
    await list.getByRole('button', { name: '14 more days', exact: true }).first().click();
    assert.deepEqual(await list.last(), ['ending', { itemId: 3, yes: true, userIds: [1] }]);
    await list.shot('ending');
    await list.fits();
    const one = await open({ view: 'ending', one: '1' });
    await one.press('Let it end');
    assert.deepEqual(await one.last(), ['ending', { itemId: 3, yes: false }]);

    const profile = await open({ view: 'profile' });
    await profile.press('Change');
    await profile.locator('#hagwon-branch').selectOption('haeundae');
    await profile.locator('#hagwon-name').fill('김미나');
    await profile.locator('#hagwon-question').fill('nope');
    await profile.press('Save');
    await profile.getByRole('alert').waitFor();
    await profile.shot('profile');
    await profile.fits();
    await profile.locator('#hagwon-question').fill('right');
    await profile.press('Save');
    await profile.getByText("Haeundae. We're checking with the branch.").waitFor();

    const signup = await open({ view: 'signup' });
    await signup.getByLabel('Your Korean name').fill('김미나');
    await signup.locator('#hagwon-question').fill('nope');
    await signup.press('Continue');
    await signup.getByRole('alert').waitFor();
    assert.equal(await signup.evaluate(() => window.signup), undefined);
    await signup.shot('signup');
    await signup.fits();
    await signup.locator('#hagwon-question').fill('right');
    await signup.press('Continue');
    await signup.waitForFunction(() => window.signup);
    assert.deepEqual(await signup.evaluate(() => window.signup), ['haeundae', '김미나', '', 'right']);
    const student = await open({ view: 'signup', student: '1' });
    await student.getByLabel('Your Korean name').waitFor();
    assert.equal(await student.locator('#hagwon-question').count(), 0);

    const staff = await open({ view: 'staff' });
    await staff.press('한국어');
    await staff.getByText('확인해 주시지 않으면 1월 15일에 무료 이용이 종료됩니다').waitFor();
    await staff.shot('staff');
    await staff.fits();
    for (const p of [now, over, known, yes, no, given, list, one, profile, signup, student, staff]) assert.deepEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});
