import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const { chromium } = require('/Users/mikey/.npm-packages/lib/node_modules/playwright');

const fixture = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import { library } from '@fortawesome/fontawesome-svg-core';
import Shell from './src/components/ArtifactWorkspace/ArtifactWorkspaceShell';
${['ClockRotateLeft', 'Redo', 'Expand', 'Times', 'Eye', 'Code', 'CodeBranch', 'BookOpen', 'Film', 'Images', 'Comment', 'Play'].map(name =>
  `import { fa${name} } from '@fortawesome/pro-solid-svg-icons/fa${name}';
   library.add(fa${name});`
).join('\n')}
const chat = window.surface === 'chat';
const movie = window.surface === 'movie';
window.presses = 0;
const tabs = movie ? [['Shots','film'],['Takes','images']] :
  [['Preview','eye'],['Code','code'],['Changes','code-branch'],['Manual','book-open']].slice(0, chat ? 3 : 4);
createRoot(document.getElementById('root')).render(
  <Shell mode={chat ? 'inline-expandable' : 'page'} expanded enableFullscreen
    title="Sky Drift Arena and the Lost Islands"
    badge={movie ? null : chat ? 'Current draft' : 'v123'}
    tabs={tabs.map(([label,icon]) => ({id:label.toLowerCase(),label,icon}))}
    activeTabId={tabs[0][0].toLowerCase()} onTabChange={()=>{}}
    versionNav={{onHistory:()=>window.presses++}}
    onReload={movie ? undefined : ()=>{}}
    headerActions={!movie && <><button>▶ Play</button>{chat && <button>Open Full Studio →</button>}</>}
    conversationSlot={<div>Team Chat</div>} stageSlot={<div/>}/>
);
`;

test('History stays readable and clickable in the workspace bar', async () => {
  const repo = path.resolve(import.meta.dirname, '..');
  const bundle = await build({
    stdin: { contents: fixture, resolveDir: repo, loader: 'jsx' },
    alias: { '~': path.join(repo, 'src') },
    bundle: true,
    write: false,
    define: { 'process.env.NODE_ENV': '"production"' }
  });
  const shots = process.env.SHOTS;
  if (shots) mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch();
  try {
    for (const width of [320, 390, 820, 1280]) {
      for (const surface of ['studio', 'chat', 'movie']) {
        const page = await browser.newPage({ viewport: { width, height: 800 } });
        await page.setContent(`<style>
          html{font-size:10px}body{margin:0}#root{height:100vh}
          .aw-header-actions button{padding:6px 12px;font-weight:bold}
        </style><div id="root"></div>`);
        await page.addScriptTag({
          content: `window.surface="${surface}";\n${bundle.outputFiles[0].text}`
        });
        const history = page.getByRole('button', { name: 'Version history' });
        await history.waitFor({ timeout: 3000 });
        const context = `${surface} at ${width}px`;
        assert.equal(await history.innerText(), 'History', context);
        assert.equal(await history.locator('svg').count(), 1, context);
        const problems = await page.evaluate(() => {
          const bar = document.querySelector('.bar');
          const issues = [];
          if (document.documentElement.scrollWidth > innerWidth ||
              bar.scrollWidth > bar.clientWidth) issues.push('overflow');
          for (const el of bar.children) {
            const rect = el.getBoundingClientRect();
            if (rect.left < 0 || rect.right > innerWidth) issues.push(el.className);
          }
          for (const label of bar.querySelectorAll('.aw-tab-btn span')) {
            if (label.scrollWidth > label.clientWidth) issues.push(label.textContent);
          }
          if (bar.querySelector('strong').clientWidth < 40) issues.push('title');
          const button = bar.querySelector('.aw-history-btn');
          const label = button.querySelector('span');
          if (button.offsetHeight < 44 || !label.offsetWidth ||
              label.scrollWidth > label.clientWidth) issues.push('History');
          return issues;
        });
        assert.deepEqual(problems, [], context);
        if (shots && surface === 'studio') {
          await page.screenshot({ path: path.join(shots, `after-${width}.png`) });
        }
        await history.click({ timeout: 3000 });
        assert.equal(await page.evaluate(() => window.presses), 1, context);
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
});
