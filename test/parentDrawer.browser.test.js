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
const shots = process.env.PARENT_DRAWER_SHOTS;
const css = 'src/containers/ParentDashboard/parentDashboard.css';
// PARENT_DRAWER_REF draws the page as it was at that commit, for a "before"
const sheet = process.env.PARENT_DRAWER_REF
  ? execFileSync('git', ['show', `${process.env.PARENT_DRAWER_REF}:${css}`], { cwd: repo, encoding: 'utf8' })
  : readFileSync(path.join(repo, css), 'utf8');
const fixture = `
import React from 'react';
import {createRoot} from 'react-dom/client';
import FeedbackDrawer from './src/containers/ParentDashboard/FeedbackDrawer';
import * as copy from './src/containers/ParentDashboard/copy';
const t=Object.values(copy).find(v=>v?.ko?.feedbackTitle).ko;
const noop=()=>{};
createRoot(document.getElementById('root')).render(<div className="pd-page" lang="ko" style={{minHeight:'100vh'}}>
  <FeedbackDrawer t={t} lang="ko" open onNewReplies={noop} onSessionEnded={noop} onClose={()=>{window.drawerClosed=true}}/>
  <div className="pd-toast is-show">ok</div>
</div>);
`;

test('the site bar never covers the parent page’s side panel', async (t) => {
  const { outputFiles } = await build({
    stdin: { contents: fixture, resolveDir: repo, loader: 'tsx' }, bundle: true, write: false,
    format: 'iife', platform: 'browser', alias: { '~': path.join(repo, 'src') },
    define: { 'import.meta.env': '{}', 'process.env.NODE_ENV': '"development"' },
    plugins: [{ name: 'services', setup(b) {
      b.onResolve({ filter: /^~\/contexts$/ }, () => ({ path: 'contexts', namespace: 'stub' }));
      b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: `
        const helpers={loadParentFeedback:async()=>({items:[],newReplies:0}),sendParentFeedback:async()=>({items:[],newReplies:0}),markParentFeedbackSeen:async()=>({})};
        export const useAppContext=select=>select({requestHelpers:helpers});` }));
    } }]
  });
  const tokens = readFileSync(path.join(repo, 'src/styles/v6FusionTokens.css'), 'utf8').replace(/@import[^;]+;/g, '');
  const browser = await chromium.launch();
  try {
    for (const [name, width, height, bar] of [
      ['desktop', 1300, 800, 'top'],
      ['tablet', 740, 1000, 'bottom'],
      ['phone', 390, 760, 'bottom'],
      ['phone on its side', 740, 360, 'bottom'],
      ['no site bar', 1300, 800, null]
    ]) {
      await t.test(name, async () => {
        const page = await browser.newPage({ viewport: { width, height } });
        const size = bar === 'bottom' ? 70 : 45;
        await page.setContent(`<style>${tokens}</style><style>${sheet}</style><style>:root{
          --app-shell-top-offset:${bar === 'top' ? size : 0}px;--app-shell-bottom-offset:${bar === 'bottom' ? size : 0}px}
          #bar{position:fixed;left:0;right:0;${bar}:0;height:${size}px;z-index:99999;background:#fff;border:1px solid #ccc}</style>
          <div id="root"></div>${bar ? '<nav id="bar"></nav>' : ''}`);
        await page.addScriptTag({ content: outputFiles[0].text });
        await page.waitForTimeout(700);
        if (shots) await page.screenshot({ path: path.join(shots, `${name.replaceAll(' ', '-')}.png`) });
        const free = { top: bar === 'top' ? size : 0, bottom: height - (bar === 'bottom' ? size : 0) };
        for (const part of ['.pd-drawer', '.pd-toast']) {
          const box = await page.locator(part).boundingBox();
          assert.ok(box.y >= free.top && box.y + box.height <= free.bottom + 0.5, `${part} is under the bar: ${JSON.stringify(box)}`);
        }
        // the last button can be reached and the close button really gets the press
        await page.locator('.pd-feedback-send').scrollIntoViewIfNeeded();
        const send = await page.locator('.pd-feedback-send').boundingBox();
        assert.ok(send.y + send.height <= free.bottom, 'the send button is under the bar');
        await page.locator('.pd-drawer-x').click({ timeout: 3000 });
        assert.equal(await page.evaluate(() => window.drawerClosed), true);
        await page.close();
      });
    }
  } finally {
    await browser.close();
  }
});
