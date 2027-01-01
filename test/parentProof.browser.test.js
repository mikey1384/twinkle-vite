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
// PARENT_PROOF_SHOTS saves a picture of each state
const shots = process.env.PARENT_PROOF_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const fixture = `
import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import ChildTools from './src/containers/ParentDashboard/ChildTools';
import ParentProofCard from './src/containers/Chat/Message/MessageBody/ApprovalRequest/ParentProofCard';
import {PARENT_COPY} from './src/containers/ParentDashboard/copy';
import {library} from '@fortawesome/fontawesome-svg-core';
import * as solid from '@fortawesome/pro-solid-svg-icons';
library.add(...Object.entries(solid).filter(([k,v])=>k.startsWith('fa')&&v?.iconName).map(([,v])=>v));
const q=new URLSearchParams(location.hash.slice(1));
const lang=q.get('lang')||'en', proof=q.get('proof')||undefined;
function Page(){
  const [link,setLink]=useState({id:7,state:'active',child:{userId:9,username:'mina'},used:true,canSetPassword:true,canInviteParent:true,proof});
  const [kept,setKept]=useState({});
  window.setLink=setLink;
  return <div className="pd-page" lang={lang} style={{padding:16}}><section className="pd-card pd-addchild"><ul className="pd-waiting"><li><b>mina</b>
    <ChildTools t={PARENT_COPY[lang]} lang={lang} link={link} kept={kept} cardError={q.get('failed')||''} onKeep={setKept} onLinks={(l)=>setLink(l[0])}/></li></ul></section></div>;
}
const card={child:'mina',parent:'minas_mom',open:!q.get('refused'),refused:!!q.get('refused'),saidNoBefore:!!q.get('before'),approved:false,childAge:9,connectedAt:1798700000,via:'email',sameDevice:true,email:'parent@example.test'};
createRoot(document.getElementById('root')).render(q.get('card')?<div style={{padding:16,maxWidth:520}}><ParentProofCard proof={card} requestId={3} onAnswered={(s)=>{window.answered=s}} onChanged={()=>{}}/></div>:<Page/>);
`;

test('the three powers wait for a card or our check, and nothing else does', async () => {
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
        const call=(name,answer)=>async(x)=>{window.calls.push([name,x]);if(window.fail)throw Object.assign(new Error('no'),{code:'x'});return answer(x)};
        const helpers=new Proxy({
          askForParentProof:call('ask',()=>({links:[{id:7,state:'active',child:{userId:9,username:'mina'},used:true,canSetPassword:true,canInviteParent:true,proof:'asked'}]})),
          startMadeChildCheck:call('card',()=>({url:'#paid'})),
          makeOtherParentCode:call('invite',()=>({code:'ABCD-2345'})),
          setChildPassword:call('password',()=>({ok:true})),
          answerParentProof:call('answer',(x)=>x.yes?'approved':'rejected'),
          loadChildClosing:call('closing',()=>({username:'mina',xp:1,coins:2,apps:3,teenDecides:false,closing:null}))
        },{get:(t,k)=>t[k]||(()=>new Promise(()=>{}))});
        const state={requestHelpers:helpers,user:{state:{}},actions:{},theme:new Proxy({},{get:()=>({color:'logoBlue'})}),myState:{userId:5},state:{}};
        export const useAppContext=(s)=>s(state),useKeyContext=(s)=>s(state),useViewContext=(s)=>s(state),useChatContext=(s)=>s(state),useContentContext=(s)=>s(state),useHomeContext=(s)=>s(state),useNotiContext=(s)=>s(state),useProfileContext=(s)=>s(state),useBuildContext=(s)=>s(state),useMissionContext=(s)=>s(state),useInputContext=(s)=>s(state),useExploreContext=(s)=>s(state),useManagementContext=(s)=>s(state);` }));
    } }]
  });
  const js = outputFiles.find((f) => f.path.endsWith('.js')).text;
  const tokens = readFileSync(path.join(repo, 'src/styles/v6FusionTokens.css'), 'utf8').replace(/@import[^;]+;/g, '');
  const css = tokens + readFileSync(path.join(repo, 'src/containers/ParentDashboard/parentDashboard.css'), 'utf8') + (outputFiles.find((f) => f.path.endsWith('.css'))?.text || '');
  const html = `<!DOCTYPE html><meta charset="utf-8"><style>${css}</style><body><div id="root"></div><script src="/app.js"></script>`;
  const browser = await chromium.launch();
  const open = async (hash, width = 390) => {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    page.setDefaultTimeout(4000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route('**/*', (route) => {
      const url = route.request().url();
      if (url === 'http://parent.test/app.js') return route.fulfill({ contentType: 'text/javascript; charset=utf-8', body: js });
      return url.startsWith('http://parent.test/') ? route.fulfill({ contentType: 'text/html', body: html }) : route.abort();
    });
    await page.goto(`http://parent.test/#${hash}`);
    return { page, errors, row: (name) => page.getByRole('button', { name, exact: true }), shot: (name) => shots && page.screenshot({ path: path.join(shots, `${name}.png`), fullPage: true }) };
  };
  try {
    const names = ['Set a new password', 'Invite the other parent', 'Delete account'];
    const need = await open('proof=needed');
    for (const name of names) {
      await need.row(name).click();
      await need.page.getByText('Please confirm it’s you, just once').waitFor();
      assert.equal(await need.page.locator('input').count(), 0, name);
      if (name === names[0]) await need.shot('needed');
      await need.row(name).click();
    }
    // nothing was asked of the server just by looking
    assert.deepEqual(await need.page.evaluate(() => window.calls), []);
    // helping a child rest never waits
    for (const name of ['Time on Twinkle', 'Chat setting', 'Pause']) {
      await need.row(name).click();
      assert.equal(await need.page.getByText('Please confirm it’s you, just once').count(), 0, name);
      await need.row(name).click();
    }
    await need.page.evaluate(() => { window.calls = []; });
    await need.row(names[0]).click();
    await need.page.evaluate(() => { window.fail = true; });
    await need.row('Ask without a card').click();
    await need.page.getByRole('alert').waitFor();
    await need.page.evaluate(() => { window.fail = false; });
    await need.row('Ask without a card').click();
    await need.page.getByText('We got your request.').waitFor();
    assert.equal(await need.row('Ask without a card').count(), 0);
    await need.shot('asked');
    await need.row('Confirm with a card').click();
    assert.deepEqual((await need.page.evaluate(() => window.calls)).at(-1), ['card', { childUserId: 9, language: 'en' }]);
    assert.ok(await need.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

    const ok = await open('proof=ok');
    await ok.row(names[0]).click();
    assert.equal(await ok.page.locator('input').count(), 1);
    await ok.shot('open');
    await ok.row(names[1]).click();
    await ok.page.getByText('ABCD-2345').waitFor();
    await ok.row(names[2]).click();
    await ok.page.getByText('Delete mina’s account?').waitFor();

    const ko = await open('proof=needed&lang=ko');
    await ko.row('새 비밀번호 정하기').click();
    await ko.page.getByText('카드 없이 확인 요청하기').waitFor();
    await ko.shot('needed-ko');
    await ko.row('카드 없이 확인 요청하기').click();
    await ko.page.getByText('확인 요청을 받았습니다.').waitFor();
    await ko.shot('asked-ko');
    const no = await open('proof=no');
    await no.row(names[0]).click();
    await no.page.getByText('We couldn’t confirm this from your request alone.').waitFor();
    assert.equal(await no.row('Ask without a card').count(), 0);

    // back from a card that was refused: the reason shows without opening anything
    const failed = await open('proof=needed&failed=prepaid');
    assert.match(await failed.page.getByRole('alert').innerText(), /prepaid/i);
    // his no can still become a yes, and he sees an earlier no
    const refused = await open('card=1&refused=1&before=1', 560);
    await refused.page.getByText('You said no to an earlier request from them.').waitFor();
    assert.equal(await refused.page.getByRole('button').count(), 1);
    const card = await open('card=1', 560);
    await card.page.getByText('Is minas_mom really mina’s parent?').waitFor();
    await card.shot('card');
    await card.page.getByRole('button', { name: 'Confirm parent' }).click();
    await card.page.waitForFunction(() => window.answered === 'approved');
    for (const one of [need, ok, ko, no, failed, refused, card]) assert.deepEqual(one.errors, []);
  } finally {
    await browser.close();
  }
});
